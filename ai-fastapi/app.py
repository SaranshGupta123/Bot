#!/usr/bin/env python3
"""
AI Web-Search & Image-Generation FastAPI Service
- Fetches live data from the internet (DuckDuckGo + Wikipedia + URL reader) and answers via Gemini / OpenAI
- Generates images like Gemini & ChatGPT (Gemini native image models + OpenAI fallback)
"""
import base64
import html as html_lib
import os
import re
import time
import urllib.parse
import uuid
from typing import Optional

import httpx
import warnings
from bs4 import BeautifulSoup, XMLParsedAsHTMLWarning
warnings.filterwarnings("ignore", category=XMLParsedAsHTMLWarning)
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

APP_DIR = os.path.dirname(os.path.abspath(__file__))
GENERATED_DIR = os.path.join(APP_DIR, "generated")
os.makedirs(GENERATED_DIR, exist_ok=True)


def load_env(path: str) -> dict:
    env = {}
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
    return env


BOT_ENV = load_env("/root/Bot/.env")


def get_key(name: str) -> str:
    return os.environ.get(name) or BOT_ENV.get(name, "")


app = FastAPI(
    title="AI Web-Fetch & Image Generator API",
    version="1.0.0",
    description="Fetches live internet data for your AI bot and generates images using Gemini & OpenAI.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/generated", StaticFiles(directory=GENERATED_DIR), name="generated")


class WebChatRequest(BaseModel):
    query: str
    url: Optional[str] = None
    max_sources: int = 5


class ImageGenRequest(BaseModel):
    prompt: str
    style: Optional[str] = None
    provider: Optional[str] = "auto"  # auto | gemini | openai
    size: Optional[str] = "1024x1024"


async def fetch_web_sources(query: str, target_url: Optional[str] = None, max_sources: int = 5) -> list[dict]:
    sources: list[dict] = []
    headers = {"User-Agent": "AIFastAPIBot/1.0 (https://battamizdill.com)"}
    async with httpx.AsyncClient(timeout=12.0, follow_redirects=True, headers=headers) as client:
        if target_url:
            try:
                r = await client.get(target_url)
                if r.status_code == 200:
                    soup = BeautifulSoup(r.text, "html.parser")
                    for tag in soup(["script", "style", "noscript"]):
                        tag.decompose()
                    text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True))[:3000]
                    title = soup.title.string.strip() if soup.title and soup.title.string else target_url
                    sources.append({"title": title, "url": target_url, "snippet": text})
            except Exception:
                pass

        # Wikipedia live API search
        try:
            wiki_url = "https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=3&srsearch=" + urllib.parse.quote(query)
            r = await client.get(wiki_url)
            if r.status_code == 200:
                for item in r.json().get("query", {}).get("search", []):
                    clean_snip = html_lib.unescape(re.sub(r"<[^>]+>", "", item.get("snippet", "")))
                    sources.append({
                        "title": item.get("title", "Wikipedia"),
                        "url": f"https://en.wikipedia.org/wiki/{urllib.parse.quote(item.get('title', '').replace(' ', '_'))}",
                        "snippet": clean_snip,
                    })
        except Exception:
            pass

        # Google News RSS for live current events / latest releases
        try:
            rss_url = f"https://news.google.com/rss/search?q={urllib.parse.quote(query)}&hl=en-US&gl=US&ceid=US:en"
            r = await client.get(rss_url)
            if r.status_code == 200:
                soup = BeautifulSoup(r.text, "html.parser")
                for item in soup.find_all("item")[:max_sources]:
                    t_tag = item.find("title")
                    l_tag = item.find("link")
                    p_tag = item.find("pubdate")
                    if t_tag:
                        sources.append({
                            "title": t_tag.get_text(" ", strip=True),
                            "url": l_tag.get_text(" ", strip=True) if l_tag else rss_url,
                            "snippet": f"Published: {p_tag.get_text(' ', strip=True)}" if p_tag else "Live news item",
                        })
        except Exception:
            pass

        # DuckDuckGo HTML fallback
        if len(sources) < 2:
            try:
                ddg_url = "https://html.duckduckgo.com/html/?q=" + urllib.parse.quote(query)
                r = await client.get(ddg_url)
                if r.status_code == 200:
                    soup = BeautifulSoup(r.text, "html.parser")
                    for res in soup.select(".result")[:max_sources]:
                        a = res.select_one(".result__a")
                        snip = res.select_one(".result__snippet")
                        if a:
                            href = a.get("href", "")
                            if "uddg=" in href:
                                parsed = urllib.parse.parse_qs(urllib.parse.urlparse(href).query)
                                href = parsed.get("uddg", [href])[0]
                            sources.append({
                                "title": a.get_text(" ", strip=True),
                                "url": href,
                                "snippet": snip.get_text(" ", strip=True) if snip else "",
                            })
            except Exception:
                pass
    return sources[:max_sources]


async def ask_ai_with_context(query: str, sources: list[dict]) -> tuple[str, str]:
    context_lines = []
    for idx, s in enumerate(sources, 1):
        context_lines.append(f"[{idx}] {s['title']} ({s['url']})\n{s['snippet']}")
    context = "\n\n".join(context_lines) if context_lines else "No live web results fetched."

    prompt = (
        "Answer the user's question accurately using the live internet sources below. "
        "Cite source numbers like [1], [2] where helpful and keep it clear and concise.\n\n"
        f"LIVE WEB SOURCES:\n{context}\n\nUSER QUESTION: {query}"
    )

    gem_key = get_key("GEMINI_API_KEY")
    if gem_key:
        async with httpx.AsyncClient(timeout=25.0) as client:
            for model in ("gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-3.5-flash-lite"):
                try:
                    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={gem_key}"
                    r = await client.post(url, json={
                        "contents": [{"parts": [{"text": prompt}]}],
                        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 1200},
                    })
                    if r.status_code == 200:
                        parts = r.json()["candidates"][0]["content"]["parts"]
                        txt = "\n".join(p["text"] for p in parts if "text" in p and not p.get("thought")).strip()
                        if txt:
                            return txt, model
                except Exception:
                    continue

    oai_key = get_key("OPENAI_API_KEY")
    if oai_key:
        async with httpx.AsyncClient(timeout=25.0) as client:
            r = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {oai_key}", "Content-Type": "application/json"},
                json={
                    "model": "gpt-4o-mini",
                    "temperature": 0.2,
                    "max_tokens": 1200,
                    "messages": [{"role": "user", "content": prompt}],
                },
            )
            if r.status_code == 200:
                return r.json()["choices"][0]["message"]["content"].strip(), "gpt-4o-mini"

    raise HTTPException(status_code=503, detail="No AI provider available (Gemini/OpenAI quota or key issue).")


async def generate_image_bytes(prompt: str, provider: str = "auto", size: str = "1024x1024") -> tuple[bytes, str, str]:
    gem_key = get_key("GEMINI_API_KEY")
    oai_key = get_key("OPENAI_API_KEY")
    errors = []

    if provider in ("auto", "gemini") and gem_key:
        async with httpx.AsyncClient(timeout=45.0) as client:
            for model in ("gemini-3.1-flash-image", "gemini-2.5-flash-image", "gemini-3-pro-image"):
                try:
                    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={gem_key}"
                    payload = {
                        "contents": [{"parts": [{"text": prompt}]}],
                        "generationConfig": {"responseModalities": ["TEXT", "IMAGE"]},
                    }
                    r = await client.post(url, json=payload)
                    if r.status_code == 200:
                        parts = r.json().get("candidates", [{}])[0].get("content", {}).get("parts", [])
                        for p in parts:
                            inline = p.get("inlineData") or p.get("inline_data")
                            if inline and inline.get("data"):
                                mime = inline.get("mimeType") or inline.get("mime_type") or "image/png"
                                ext = "jpg" if "jpeg" in mime or "jpg" in mime else "png"
                                return base64.b64decode(inline["data"]), ext, model
                        errors.append(f"{model}: no image returned")
                    else:
                        errors.append(f"{model}: HTTP {r.status_code}")
                except Exception as e:
                    errors.append(f"{model}: {e}")

    if provider in ("auto", "openai") and oai_key:
        async with httpx.AsyncClient(timeout=45.0) as client:
            for model in ("gpt-image-1", "dall-e-3"):
                try:
                    r = await client.post(
                        "https://api.openai.com/v1/images/generations",
                        headers={"Authorization": f"Bearer {oai_key}", "Content-Type": "application/json"},
                        json={"model": model, "prompt": prompt, "size": size, "n": 1},
                    )
                    if r.status_code == 200:
                        item = r.json()["data"][0]
                        if item.get("b64_json"):
                            return base64.b64decode(item["b64_json"]), "png", model
                        if item.get("url"):
                            img_r = await client.get(item["url"])
                            if img_r.status_code == 200:
                                return img_r.content, "png", model
                    else:
                        errors.append(f"{model}: HTTP {r.status_code}")
                except Exception as e:
                    errors.append(f"{model}: {e}")

    if provider in ("auto", "pollinations"):
        try:
            w, h = (size.split("x") + ["1024"])[:2]
            pol_url = f"https://image.pollinations.ai/prompt/{urllib.parse.quote(prompt)}?width={int(w)}&height={int(h)}&nologo=true"
            async with httpx.AsyncClient(timeout=45.0, follow_redirects=True) as client:
                r = await client.get(pol_url)
                if r.status_code == 200 and r.headers.get("content-type", "").startswith("image/"):
                    ext = "jpg" if "jpeg" in r.headers.get("content-type", "") else "png"
                    return r.content, ext, "pollinations-flux"
                errors.append(f"pollinations: HTTP {r.status_code}")
        except Exception as e:
            errors.append(f"pollinations: {e}")

    raise HTTPException(status_code=502, detail="Image generation failed: " + " | ".join(errors))


@app.get("/health")
async def health():
    return {
        "ok": True,
        "gemini_configured": bool(get_key("GEMINI_API_KEY")),
        "openai_configured": bool(get_key("OPENAI_API_KEY")),
        "endpoints": ["/web-chat", "/generate-image", "/docs"],
    }


@app.post("/web-chat")
async def web_chat_post(req: WebChatRequest):
    t0 = time.time()
    sources = await fetch_web_sources(req.query, req.url, req.max_sources)
    answer, model = await ask_ai_with_context(req.query, sources)
    return {
        "ok": True,
        "model": model,
        "elapsed_sec": round(time.time() - t0, 2),
        "query": req.query,
        "answer": answer,
        "sources": sources,
    }


@app.get("/web-chat")
async def web_chat_get(q: str = Query(..., description="Question to search & answer"), url: Optional[str] = None):
    return await web_chat_post(WebChatRequest(query=q, url=url))


@app.post("/generate-image")
async def generate_image_post(req: ImageGenRequest):
    t0 = time.time()
    full_prompt = f"{req.prompt}, style: {req.style}" if req.style else req.prompt
    img_bytes, ext, model = await generate_image_bytes(full_prompt, req.provider or "auto", req.size or "1024x1024")
    filename = f"img_{int(time.time())}_{uuid.uuid4().hex[:8]}.{ext}"
    out_path = os.path.join(GENERATED_DIR, filename)
    with open(out_path, "wb") as f:
        f.write(img_bytes)
    return {
        "ok": True,
        "model": model,
        "elapsed_sec": round(time.time() - t0, 2),
        "prompt": full_prompt,
        "file": out_path,
        "image_url": f"/generated/{filename}",
        "image_base64": base64.b64encode(img_bytes).decode("ascii"),
    }


@app.get("/generate-image")
async def generate_image_get(prompt: str = Query(...), style: Optional[str] = None, raw: bool = False):
    res = await generate_image_post(ImageGenRequest(prompt=prompt, style=style))
    if raw:
        return FileResponse(res["file"], media_type="image/png")
    return res

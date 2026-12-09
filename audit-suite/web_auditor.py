"""
Live Dynamic + Security Website Auditor (Real Headless Chrome via Playwright + HTTP Audit)
Runs REAL JavaScript/React/SPA rendering across 4 screen resolutions (375px, 768px, 1366px, 1920px),
captures screenshots, catches real JS console errors, failed network requests, broken rendered images,
horizontal overflow, clipped/tiny UI elements, LIVE login form validation & hygiene, cookies,
security headers, HTTPS/TLS, and passive exposure checks.
"""

import os
import re
import time
from pathlib import Path
from urllib.parse import urljoin, urlparse
import requests
from bs4 import BeautifulSoup

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

VIEWPORTS = [
    {"name": "Mobile (iPhone)", "width": 375, "height": 812},
    {"name": "Tablet (iPad)", "width": 768, "height": 1024},
    {"name": "Laptop (HD)", "width": 1366, "height": 768},
    {"name": "Desktop (Full HD)", "width": 1920, "height": 1080},
]

SECURITY_HEADERS = [
    (
        "Content-Security-Policy", "High",
        "Prevents XSS, script injection, and unauthorized resource loading.",
        "Add a strict Content-Security-Policy header restricting script-src, object-src 'none', and frame-ancestors.",
    ),
    (
        "Strict-Transport-Security", "High",
        "Forces browsers to use HTTPS and protects login sessions from SSL-strip downgrade attacks.",
        "Set Strict-Transport-Security: max-age=31536000; includeSubDomains; preload on HTTPS responses.",
    ),
    (
        "X-Frame-Options", "Medium",
        "Protects login pages and dashboards from clickjacking inside malicious iframes.",
        "Set X-Frame-Options: DENY (or SAMEORIGIN) alongside CSP frame-ancestors.",
    ),
    (
        "X-Content-Type-Options", "Medium",
        "Stops browsers from MIME-sniffing files into executable scripts.",
        "Set X-Content-Type-Options: nosniff.",
    ),
    (
        "Referrer-Policy", "Low",
        "Prevents leaking sensitive query params or auth URLs to third-party domains.",
        "Set Referrer-Policy: strict-origin-when-cross-origin.",
    ),
    (
        "Permissions-Policy", "Low",
        "Restricts unnecessary browser APIs (camera, mic, geolocation) from embedded scripts.",
        "Set Permissions-Policy: camera=(), microphone=(), geolocation=().",
    ),
]


def _find_local_browser():
    candidates = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
    ]
    for p in candidates:
        if os.path.exists(p):
            return p
    return None


def _run_live_chrome_audit(url, screenshot_dir, findings, passed, stats):
    """
    Uses real headless Chrome (via Playwright) to execute JavaScript/React/SPAs,
    test 4 real viewport resolutions, capture screenshots, catch live JS console &
    network errors, inspect rendered login forms, and run safe empty-submit validation QA.
    """
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        return None

    exe_path = _find_local_browser()
    viewport_results = []
    seen_console = set()
    seen_net = set()
    rendered_html_desktop = ""

    Path(screenshot_dir).mkdir(parents=True, exist_ok=True)
    host_slug = re.sub(r"[^a-zA-Z0-9_-]", "_", urlparse(url).netloc or "site")

    try:
        with sync_playwright() as p:
            launch_opts = {"headless": True, "args": ["--disable-gpu", "--no-sandbox"]}
            if exe_path:
                launch_opts["executable_path"] = exe_path
            browser = p.chromium.launch(**launch_opts)

            for idx_vp, vp in enumerate(VIEWPORTS):
                context = browser.new_context(
                    viewport={"width": vp["width"], "height": vp["height"]},
                    user_agent=UA,
                    ignore_https_errors=False,
                )
                page = context.new_page()
                console_errs = []
                page_errs = []
                failed_reqs = []
                http_err_reqs = []

                page.on("console", lambda m: console_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda err: page_errs.append(str(err)))
                page.on("requestfailed", lambda req: failed_reqs.append(f"{req.method} {req.url} ({req.failure})"))
                page.on(
                    "response",
                    lambda res: http_err_reqs.append(f"HTTP {res.status} {res.url}")
                    if res.status >= 400 and not res.url.endswith("favicon.ico")
                    else None,
                )

                t0 = time.perf_counter()
                try:
                    page.goto(url, wait_until="networkidle", timeout=25000)
                except Exception:
                    page.goto(url, wait_until="domcontentloaded", timeout=25000)
                page.wait_for_timeout(600)
                load_ms = round((time.perf_counter() - t0) * 1000)

                # Save live screenshot
                shot_name = f"{host_slug}_{vp['width']}x{vp['height']}.png"
                shot_path = Path(screenshot_dir) / shot_name
                try:
                    page.screenshot(path=str(shot_path), full_page=False)
                except Exception:
                    shot_name = ""

                # Real live DOM metrics after JS/React hydration
                metrics = page.evaluate("""() => {
                    const doc = document.documentElement;
                    const overflowPx = Math.max(0, Math.round(doc.scrollWidth - doc.clientWidth));
                    const imgs = Array.from(document.images);
                    const brokenImgs = imgs.filter(i => i.complete && i.naturalWidth === 0).map(i => i.src || i.alt || '<img>');
                    const missingAlt = imgs.filter(i => !i.hasAttribute('alt')).length;

                    // Detect overflowing elements pushing past viewport
                    const wideEls = [];
                    for (const el of document.querySelectorAll('body *')) {
                        const r = el.getBoundingClientRect();
                        if (r.width > 0 && r.height > 0 && r.right > doc.clientWidth + 4) {
                            const tag = el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/)[0] : '');
                            if (!wideEls.includes(tag) && wideEls.length < 5) wideEls.push(`${tag} (+${Math.round(r.right - doc.clientWidth)}px)`);
                        }
                    }

                    // Detect tiny text (< 11px) and tiny mobile tap targets (< 36px)
                    let tinyTextCount = 0;
                    for (const el of document.querySelectorAll('p, span, a, li, label, input, button')) {
                        if (el.offsetParent === null) continue;
                        const fs = parseFloat(getComputedStyle(el).fontSize || '14');
                        if (fs > 0 && fs < 11 && (el.innerText || '').trim().length > 0) tinyTextCount++;
                    }
                    let tinyButtons = 0;
                    for (const el of document.querySelectorAll('button, input[type="submit"], a[role="button"]')) {
                        if (el.offsetParent === null) continue;
                        const r = el.getBoundingClientRect();
                        if (r.width > 0 && r.height > 0 && (r.height < 36 || r.width < 36)) tinyButtons++;
                    }

                    // Inspect storage for sensitive tokens
                    const lsKeys = Object.keys(localStorage || {});
                    const ssKeys = Object.keys(sessionStorage || {});

                    // Count visible forms, password inputs & links
                    const pwInputs = document.querySelectorAll('input[type="password"]').length;
                    const formCount = document.querySelectorAll('form').length;
                    const linkCount = document.querySelectorAll('a[href]').length;

                    return {
                        title: document.title || '',
                        scrollWidth: doc.scrollWidth,
                        clientWidth: doc.clientWidth,
                        overflowPx,
                        wideEls,
                        totalImgs: imgs.length,
                        brokenImgs,
                        missingAlt,
                        tinyTextCount,
                        tinyButtons,
                        lsKeys,
                        ssKeys,
                        pwInputs,
                        formCount,
                        linkCount,
                    };
                }""")

                status = "PASS"
                notes = []
                if metrics["overflowPx"] > 2:
                    status = "FAIL"
                    notes.append(f"Overflow +{metrics['overflowPx']}px ({', '.join(metrics['wideEls'][:2])})")
                    findings.append({
                        "severity": "High",
                        "category": "Resolution & UI",
                        "area": f"Live Viewport {vp['width']}x{vp['height']}",
                        "location": url,
                        "line": vp["name"],
                        "title": f"Real horizontal overflow (+{metrics['overflowPx']}px) on {vp['name']} ({vp['width']}x{vp['height']})",
                        "details": f"Rendered scrollWidth={metrics['scrollWidth']}px vs viewport={metrics['clientWidth']}px. Offending elements: {', '.join(metrics['wideEls']) or 'layout container'}.",
                        "impact": "Users on this resolution get sideways scrolling and cut-off UI controls.",
                        "fix": "Set max-width: 100%, responsive flex/grid wrapping, and fix the overflowing element widths.",
                    })

                if metrics["brokenImgs"]:
                    status = "FAIL"
                    notes.append(f"{len(metrics['brokenImgs'])} broken img(s)")
                    if idx_vp == 3:
                        findings.append({
                            "severity": "Medium",
                            "category": "Resolution & UI",
                            "area": "Live Rendered Media",
                            "location": url,
                            "line": f"{len(metrics['brokenImgs'])} image(s)",
                            "title": f"{len(metrics['brokenImgs'])} broken rendered image(s) (naturalWidth = 0)",
                            "details": "Broken sources: " + ", ".join(metrics["brokenImgs"][:4]),
                            "impact": "Missing visuals appear as broken icons to real users.",
                            "fix": "Fix image paths/CDN URLs and ensure assets return HTTP 200.",
                        })

                if vp["width"] <= 480 and metrics["tinyButtons"] > 0:
                    status = "WARN" if status == "PASS" else status
                    notes.append(f"{metrics['tinyButtons']} small tap target(s) (<36px)")
                    findings.append({
                        "severity": "Low",
                        "category": "Resolution & UI",
                        "area": "Mobile Touch Targets",
                        "location": url,
                        "line": vp["name"],
                        "title": f"{metrics['tinyButtons']} clickable button(s) smaller than 36px on mobile",
                        "details": f"Detected {metrics['tinyButtons']} visible buttons/submit inputs under 36px height/width at {vp['width']}x{vp['height']}.",
                        "impact": "Small buttons are hard to tap accurately on phones (WCAG / Google Mobile Usability).",
                        "fix": "Increase button min-height/padding to at least 40-44px on mobile breakpoints.",
                    })

                if metrics["tinyTextCount"] > 3 and vp["width"] <= 480:
                    notes.append(f"{metrics['tinyTextCount']} tiny text nodes (<11px)")

                all_js_errs = console_errs + page_errs
                if all_js_errs:
                    status = "WARN" if status == "PASS" else status
                    notes.append(f"{len(all_js_errs)} JS error(s)")
                    for err_txt in all_js_errs[:3]:
                        key = err_txt[:100]
                        if key not in seen_console:
                            seen_console.add(key)
                            findings.append({
                                "severity": "High" if page_errs else "Medium",
                                "category": "Code Quality",
                                "area": "Live Browser Console",
                                "location": url,
                                "line": vp["name"],
                                "title": "Runtime JavaScript error in live browser",
                                "details": err_txt[:260],
                                "impact": "Uncaught JS errors can break UI buttons, login flows, or page rendering.",
                                "fix": "Inspect the stack trace in Chrome DevTools and fix the runtime exception.",
                            })

                for net_err in (http_err_reqs + failed_reqs)[:5]:
                    if net_err not in seen_net:
                        seen_net.add(net_err)
                        findings.append({
                            "severity": "Medium",
                            "category": "Code Quality",
                            "area": "Live Network Requests",
                            "location": url,
                            "line": vp["name"],
                            "title": "Failed network resource or API request during live render",
                            "details": net_err[:260],
                            "impact": "Missing assets or failing API calls degrade features and console cleanliness.",
                            "fix": "Fix the failing endpoint/resource URL or server error response.",
                        })

                if status == "PASS":
                    passed.append((
                        "Resolution & UI",
                        f"Live Chrome {vp['width']}x{vp['height']}",
                        url,
                        f"{vp['name']} rendered cleanly in {load_ms}ms (0px overflow, {len(all_js_errs)} JS errors, 0 broken images)",
                    ))

                viewport_results.append({
                    "viewport": vp["name"],
                    "resolution": f"{vp['width']} x {vp['height']}",
                    "mode": f"Live Chrome ({shot_name or 'headless'})",
                    "load_ms": load_ms,
                    "overflow_px": metrics["overflowPx"],
                    "console_errors": len(all_js_errs),
                    "broken_images": len(metrics["brokenImgs"]),
                    "status": status,
                    "notes": "; ".join(notes) if notes else f"Clean live render • Screenshot: {shot_name}",
                })

                # On Desktop Full HD pass, run LIVE rendered DOM + Login Flow QA!
                if idx_vp == 3:
                    rendered_html_desktop = page.content()
                    stats["images_found"] = metrics["totalImgs"]
                    stats["rendered_links"] = metrics["linkCount"]

                    # Inspect client-side browser cookies via Playwright context
                    for ck in context.cookies():
                        cname = ck.get("name", "")
                        if any(k in cname.lower() for k in ("sess", "auth", "token", "jwt", "sid", "user")):
                            missing_f = []
                            if url.startswith("https://") and not ck.get("secure"):
                                missing_f.append("Secure")
                            if not ck.get("httpOnly"):
                                missing_f.append("HttpOnly")
                            if (ck.get("sameSite") or "None").lower() == "none":
                                missing_f.append("SameSite=Lax/Strict")
                            if missing_f:
                                findings.append({
                                    "severity": "High",
                                    "category": "Login & Auth",
                                    "area": "Live Browser Cookies",
                                    "location": url,
                                    "line": f"Cookie: {cname}",
                                    "title": f"Session cookie '{cname}' missing {', '.join(missing_f)}",
                                    "details": f"Live cookie flags: secure={ck.get('secure')}, httpOnly={ck.get('httpOnly')}, sameSite={ck.get('sameSite')}",
                                    "impact": "Auth cookies without Secure/HttpOnly/SameSite risk theft or CSRF.",
                                    "fix": "Set Secure, HttpOnly, and SameSite=Lax/Strict on session cookies.",
                                })

                    # Check sensitive keys stored in localStorage
                    risky_ls = [k for k in metrics["lsKeys"] if any(s in k.lower() for s in ("token", "jwt", "auth", "pass", "secret"))]
                    if risky_ls:
                        findings.append({
                            "severity": "Medium",
                            "category": "Login & Auth",
                            "area": "Browser Storage",
                            "location": url,
                            "line": "localStorage",
                            "title": f"Auth/token keys present in localStorage ({', '.join(risky_ls[:4])})",
                            "details": f"Detected localStorage keys: {risky_ls}",
                            "impact": "Accessible to any script on the page if an XSS issue exists.",
                            "fix": "Prefer HttpOnly server cookies for long-lived session tokens.",
                        })

                    # Live Login Form Discovery & Defensive Empty-Submit Validation Check
                    _run_live_login_qa(page, url, findings, passed, stats)

                context.close()
            browser.close()
    except Exception as exc:
        findings.append({
            "severity": "Info",
            "category": "Resolution & UI",
            "area": "Headless Browser",
            "location": url,
            "line": "Chrome",
            "title": "Live Chrome pass encountered an error; fell back to static HTTP checks",
            "details": str(exc)[:240],
            "impact": "Dynamic JS rendering metrics were partially skipped.",
            "fix": "Ensure Chrome/Edge is available and not blocked by firewall/sandbox.",
        })
        return None

    return {"viewport_matrix": viewport_results, "rendered_html": rendered_html_desktop}


def _run_live_login_qa(page, page_url, findings, passed, stats):
    """
    Safely inspects LIVE JS-rendered login forms (React/Vue/Angular/HTML) and tests
    defensive UX & security controls (empty submit validation, labels, masking, autocomplete,
    no plaintext password in URL). Never attempts brute-force or offensive payloads.
    """
    # If homepage has no password input, check if there is a visible Login/Sign In link to follow
    pw_loc = page.locator("input[type='password']")
    target_url = page_url
    if pw_loc.count() == 0:
        login_link = page.locator("a:has-text('Login'), a:has-text('Log in'), a:has-text('Sign in'), a[href*='login'], a[href*='signin']").first
        if login_link.count() > 0:
            href = login_link.get_attribute("href")
            if href and not href.startswith("javascript:"):
                abs_login = urljoin(page_url, href)
                if urlparse(abs_login).netloc == urlparse(page_url).netloc:
                    try:
                        page.goto(abs_login, wait_until="networkidle", timeout=15000)
                        page.wait_for_timeout(400)
                        target_url = page.url
                        pw_loc = page.locator("input[type='password']")
                    except Exception:
                        pass

    if pw_loc.count() == 0:
        return

    stats["login_forms_found"] = max(stats.get("login_forms_found", 0), 1)
    passed.append(("Login & Auth", "Live Login Form Discovery", target_url, f"Detected live JS-rendered login form ({pw_loc.count()} password field(s))"))

    # Inspect live login inputs in DOM
    login_info = page.evaluate("""() => {
        const pw = document.querySelector('input[type="password"]');
        if (!pw) return null;
        const form = pw.closest('form');
        const userIn = (form || document).querySelector('input[type="email"], input[type="text"], input[name*="user" i], input[id*="user" i]');
        const submitBtn = (form || document).querySelector('button[type="submit"], input[type="submit"], button');
        const hasLabel = (el) => {
            if (!el) return true;
            if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return true;
            if (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) return true;
            if (el.closest('label')) return true;
            return false;
        };
        const hiddenCsrf = form ? Array.from(form.querySelectorAll('input[type="hidden"]')).some(h => /csrf|xsrf|token|nonce/i.test(h.name || '')) : false;
        const formMethod = form ? (form.getAttribute('method') || 'GET').toUpperCase() : 'JS-HANDLER';
        const formAction = form ? (form.getAttribute('action') || '') : '';
        return {
            hasFormTag: Boolean(form),
            formMethod,
            formAction,
            hiddenCsrf,
            pwAutocomplete: pw.getAttribute('autocomplete') || '',
            pwHasLabel: hasLabel(pw),
            userHasLabel: hasLabel(userIn),
            userAutocomplete: userIn ? (userIn.getAttribute('autocomplete') || '') : '',
            hasSubmit: Boolean(submitBtn),
            submitText: submitBtn ? (submitBtn.innerText || submitBtn.value || 'Submit').trim() : '',
            bodyBefore: document.body.innerText.trim(),
        };
    }""")

    if not login_info:
        return

    if login_info["hasFormTag"] and login_info["formAction"].startswith("http://") and "localhost" not in login_info["formAction"]:
        findings.append({
            "severity": "Critical", "category": "Login & Auth", "area": "Live Login Transport",
            "location": target_url, "line": "Login Form",
            "title": "Live login form submits over insecure HTTP",
            "details": f"Form action: {login_info['formAction']}",
            "impact": "Credentials can be intercepted in plaintext.",
            "fix": "Submit login requests strictly over HTTPS.",
        })
    else:
        passed.append(("Login & Auth", "Live Login Transport", target_url, "Login form is hosted/submitted over HTTPS"))

    if login_info["pwAutocomplete"].lower() not in ("current-password", "new-password"):
        findings.append({
            "severity": "Low", "category": "Login & Auth", "area": "Login Password Manager UX",
            "location": target_url, "line": "input[type='password']",
            "title": "Live password input missing autocomplete='current-password'",
            "details": f"Current autocomplete value: '{login_info['pwAutocomplete'] or 'none'}'.",
            "impact": "Password managers and browser autofill may fail to recognize the login field reliably.",
            "fix": 'Add autocomplete="current-password" on login password fields.',
        })
    else:
        passed.append(("Login & Auth", "Password Autofill", target_url, f"autocomplete='{login_info['pwAutocomplete']}' configured properly"))

    if not login_info["pwHasLabel"] or not login_info["userHasLabel"]:
        findings.append({
            "severity": "Low", "category": "Login & Auth", "area": "Login Accessibility",
            "location": target_url, "line": "Login Inputs",
            "title": "Live login input(s) missing accessible <label> or aria-label",
            "details": f"username_labeled={login_info['userHasLabel']}, password_labeled={login_info['pwHasLabel']} (placeholder-only inputs fail WCAG).",
            "impact": "Screen readers cannot reliably announce login input fields.",
            "fix": "Add explicit <label for=\"...\"> or aria-label attributes to username and password inputs.",
        })
    else:
        passed.append(("Login & Auth", "Login Accessibility", target_url, "Username & password inputs have accessible labels"))

    # Safe Defensive Dynamic QA: Click Submit with empty credentials to verify validation feedback!
    if login_info["hasSubmit"]:
        live_errs = []
        page.on("pageerror", lambda e: live_errs.append(str(e)))
        try:
            submit_el = page.locator("form button[type='submit'], form input[type='submit'], button:has-text('Login'), button:has-text('Sign in'), input[type='submit']").first
            url_before = page.url
            submit_el.click(timeout=4000)
            page.wait_for_timeout(500)
            body_after = page.evaluate("() => document.body.innerText.trim()")
            validation_shown = (body_after != login_info["bodyBefore"]) or page.evaluate(
                "() => Array.from(document.querySelectorAll('input')).some(i => i.validationMessage && i.validationMessage.length > 0)"
            )
            if live_errs:
                findings.append({
                    "severity": "High", "category": "Login & Auth", "area": "Live Login Validation",
                    "location": target_url, "line": "Empty Submit Test",
                    "title": "Uncaught JS exception when submitting empty login form",
                    "details": live_errs[0][:240],
                    "impact": "Users clicking Login with blank inputs crash the client UI.",
                    "fix": "Validate empty fields gracefully before invoking login handlers.",
                })
            elif validation_shown:
                passed.append(("Login & Auth", "Live Empty-Submit Validation", target_url, "Clicking Login with empty fields properly shows user validation feedback"))
            else:
                findings.append({
                    "severity": "Medium", "category": "Login & Auth", "area": "Live Login Validation",
                    "location": target_url, "line": "Empty Submit Test",
                    "title": "Empty login submit produced no visible validation message",
                    "details": f"Clicked '{login_info['submitText']}' with blank fields; page text and native HTML5 validation did not change.",
                    "impact": "Users receive no clear error feedback when submitting empty login credentials.",
                    "fix": "Add HTML5 `required` attributes and clear inline validation messages.",
                })
            if "password=" in page.url.lower() and page.url != url_before:
                findings.append({
                    "severity": "Critical", "category": "Login & Auth", "area": "Credential Exposure",
                    "location": page.url, "line": "URL Query",
                    "title": "Password parameter leaked into URL query string on submit",
                    "details": "Form submission appended password parameter into the browser URL.",
                    "impact": "Exposes user passwords in browser history, proxies, and server logs.",
                    "fix": "Use method='POST' or JavaScript fetch() POST body — never submit passwords via GET.",
                })
        except Exception:
            pass


def audit_website(target_url, timeout=15, screenshot_dir=None):
    url = target_url.strip()
    if not url.startswith(("http://", "https://")):
        url = "https://" + url

    findings = []
    passed = []
    viewport_matrix = []
    stats = {
        "url": url,
        "status_code": None,
        "ttfb_ms": None,
        "page_kb": 0,
        "links_checked": 0,
        "broken_links": 0,
        "images_found": 0,
        "login_forms_found": 0,
        "css_breakpoints": [],
        "live_browser_used": False,
    }

    session = requests.Session()
    session.headers.update({"User-Agent": UA})

    # 1) HTTP Fetch + Headers + TLS + TTFB
    t0 = time.perf_counter()
    try:
        resp = session.get(url, timeout=timeout, allow_redirects=True)
    except Exception as e:
        findings.append({
            "severity": "Critical", "category": "Security", "area": "Availability / Connectivity",
            "location": url, "line": "-",
            "title": "Website unreachable or TLS connection failed",
            "details": str(e)[:280],
            "impact": "Users cannot load the site or TLS certificate is invalid.",
            "fix": "Verify DNS, hosting uptime, firewall rules, and SSL/TLS certificate chain.",
        })
        return {"findings": findings, "passed": passed, "viewport_matrix": viewport_matrix, "stats": stats}

    ttfb_ms = round((time.perf_counter() - t0) * 1000)
    final_url = resp.url
    stats["url"] = final_url
    stats["status_code"] = resp.status_code
    stats["ttfb_ms"] = ttfb_ms
    stats["page_kb"] = round(len(resp.content) / 1024, 1)

    if resp.status_code >= 400:
        findings.append({
            "severity": "Critical", "category": "Code Quality", "area": "HTTP Status",
            "location": final_url, "line": str(resp.status_code),
            "title": f"Target URL returned HTTP error {resp.status_code}",
            "details": f"GET {final_url} returned status {resp.status_code}.",
            "impact": "Website homepage or target route is failing to load.",
            "fix": "Inspect web server/application logs and restore a 200 OK response.",
        })
    else:
        passed.append(("Performance", "Availability", final_url, f"Responded HTTP {resp.status_code} in {ttfb_ms}ms ({stats['page_kb']} KB)"))

    if ttfb_ms > 2500:
        findings.append({
            "severity": "Medium", "category": "Performance", "area": "Response Time",
            "location": final_url, "line": f"{ttfb_ms}ms",
            "title": f"Slow initial server response ({ttfb_ms}ms)",
            "details": f"Initial HTML fetch took {ttfb_ms}ms (recommended < 800ms).",
            "impact": "High latency hurts mobile experience and Core Web Vitals.",
            "fix": "Enable CDN caching, compression, and optimize backend response time.",
        })

    parsed = urlparse(final_url)
    is_local = parsed.hostname in ("localhost", "127.0.0.1", "0.0.0.0")
    if parsed.scheme != "https" and not is_local:
        findings.append({
            "severity": "Critical", "category": "Security", "area": "Transport Security (HTTPS)",
            "location": final_url, "line": "scheme",
            "title": "Website is not served over HTTPS",
            "details": f"Final URL scheme is '{parsed.scheme}://'.",
            "impact": "Traffic including login credentials and cookies can be intercepted.",
            "fix": "Enable HTTPS/TLS and 301-redirect all HTTP traffic to HTTPS.",
        })
    elif parsed.scheme == "https":
        passed.append(("Security", "Transport Security", final_url, "Site is served over HTTPS with valid TLS"))

    # 2) HTTP Security Headers
    headers_lower = {k.lower(): v for k, v in resp.headers.items()}
    for hdr, sev, impact, fix in SECURITY_HEADERS:
        val = headers_lower.get(hdr.lower())
        if not val:
            findings.append({
                "severity": sev, "category": "Security", "area": "HTTP Security Headers",
                "location": final_url, "line": hdr,
                "title": f"Missing security header: {hdr}",
                "details": f"Response from {final_url} does not include '{hdr}'.",
                "impact": impact, "fix": fix,
            })
        else:
            passed.append(("Security", f"Header: {hdr}", final_url, f"Present: {val[:110]}"))
            if hdr == "Content-Security-Policy" and ("'unsafe-eval'" in val or "'unsafe-inline'" in val):
                findings.append({
                    "severity": "Medium", "category": "Security", "area": "CSP Hardening",
                    "location": final_url, "line": "Content-Security-Policy",
                    "title": "CSP permits unsafe-inline or unsafe-eval",
                    "details": f"CSP value: {val[:180]}",
                    "impact": "Weakens XSS protection.",
                    "fix": "Replace unsafe-inline/unsafe-eval with strict nonces or hashes.",
                })

    for leak_hdr in ("x-powered-by", "server"):
        v = headers_lower.get(leak_hdr)
        if v and re.search(r"\d+\.\d+", v):
            findings.append({
                "severity": "Low", "category": "Security", "area": "Information Disclosure",
                "location": final_url, "line": leak_hdr,
                "title": f"Server version exposed in '{leak_hdr}' header",
                "details": f"{leak_hdr}: {v}",
                "impact": "Reveals backend versions to automated scanners.",
                "fix": "Disable version banners (server_tokens off / app.disable('x-powered-by')).",
            })

    # 3) Passive Sensitive Exposure Check (read-only)
    origin = f"{parsed.scheme}://{parsed.netloc}"
    for sens_path, label in [("/.env", "Environment file"), ("/.git/HEAD", "Git metadata")]:
        try:
            r = session.get(origin + sens_path, timeout=5, allow_redirects=False)
            body_preview = r.text[:200] if r.status_code == 200 else ""
            if r.status_code == 200 and (
                (sens_path == "/.env" and "=" in body_preview and "<html" not in body_preview.lower())
                or (sens_path == "/.git/HEAD" and "ref:" in body_preview)
            ):
                findings.append({
                    "severity": "Critical", "category": "Security", "area": "Exposed Sensitive Files",
                    "location": origin + sens_path, "line": "HTTP 200",
                    "title": f"Publicly exposed {label} ({sens_path})",
                    "details": f"GET {origin + sens_path} returned live sensitive file content.",
                    "impact": "Immediate leak of secrets or source repository.",
                    "fix": f"Block public web access to {sens_path} and rotate all exposed keys.",
                })
            else:
                passed.append(("Security", f"Exposure Check {sens_path}", origin, f"{label} is not publicly exposed"))
        except Exception:
            pass

    # 4) LIVE HEADLESS CHROME DYNAMIC AUDIT (4 Resolutions + Live JS + Live Login + Screenshots!)
    shot_dir = screenshot_dir or str(Path(__file__).parent / "reports" / "screenshots")
    live_res = _run_live_chrome_audit(final_url, shot_dir, findings, passed, stats)
    html_to_parse = resp.text
    if live_res is not None:
        stats["live_browser_used"] = True
        viewport_matrix = live_res["viewport_matrix"]
        if live_res.get("rendered_html"):
            html_to_parse = live_res["rendered_html"]

    # 5) Parse LIVE Rendered HTML (not empty SPA shell!) for Viewport, Mixed Content, SEO & Links
    soup = BeautifulSoup(html_to_parse, "html.parser")

    vp_meta = soup.find("meta", attrs={"name": re.compile(r"^viewport$", re.I)})
    has_viewport = bool(vp_meta and vp_meta.get("content"))
    if not has_viewport:
        findings.append({
            "severity": "High", "category": "Resolution & UI", "area": "Mobile Viewport",
            "location": final_url, "line": "<head>",
            "title": "Missing responsive <meta name='viewport'> tag",
            "details": "Page HTML does not declare a viewport meta tag.",
            "impact": "Mobile browsers render the page zoomed out at desktop width.",
            "fix": 'Add <meta name="viewport" content="width=device-width, initial-scale=1.0">.',
        })
    else:
        vp_content = vp_meta.get("content", "")
        passed.append(("Resolution & UI", "Viewport Meta", final_url, f"Viewport configured: {vp_content}"))
        if re.search(r"user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b", vp_content, re.I):
            findings.append({
                "severity": "Medium", "category": "Resolution & UI", "area": "Mobile Zoom Accessibility",
                "location": final_url, "line": "<meta name='viewport'>",
                "title": "Pinch-to-zoom is disabled in viewport meta",
                "details": f"Viewport content: '{vp_content}'",
                "impact": "Blocks mobile users from zooming text (WCAG failure).",
                "fix": "Remove user-scalable=no and maximum-scale=1.",
            })

    # Fallback viewport matrix ONLY if live browser was unavailable
    if not viewport_matrix:
        for vp in VIEWPORTS:
            viewport_matrix.append({
                "viewport": vp["name"],
                "resolution": f"{vp['width']} x {vp['height']}",
                "mode": "HTTP + DOM Fallback",
                "load_ms": ttfb_ms,
                "overflow_px": "N/A",
                "console_errors": "N/A",
                "broken_images": 0,
                "status": "PASS" if has_viewport else "WARN",
                "notes": "Install playwright for live headless Chrome rendering",
            })

    # Mixed content check on HTTPS pages
    if parsed.scheme == "https":
        mixed = []
        for tag, attr in [("img", "src"), ("script", "src"), ("link", "href"), ("iframe", "src")]:
            for el in soup.find_all(tag):
                val = (el.get(attr) or "").strip()
                if val.startswith("http://") and "localhost" not in val:
                    mixed.append(f"<{tag} {attr}='{val[:80]}'>")
        if mixed:
            findings.append({
                "severity": "High", "category": "Security", "area": "Mixed Content",
                "location": final_url, "line": f"{len(mixed)} asset(s)",
                "title": f"Mixed content: {len(mixed)} HTTP asset(s) on HTTPS page",
                "details": " | ".join(mixed[:4]),
                "impact": "Browsers block active mixed content or mark the site Not Secure.",
                "fix": "Serve all assets over HTTPS.",
            })
        else:
            passed.append(("Security", "Mixed Content", final_url, "Zero insecure http:// assets on HTTPS page"))

    # SEO metadata checks on rendered DOM
    if not soup.title or not soup.title.get_text(strip=True):
        findings.append({
            "severity": "Low", "category": "Resolution & UI", "area": "SEO & Metadata",
            "location": final_url, "line": "<title>",
            "title": "Missing or empty <title> tag",
            "details": "Rendered page has no <title>.",
            "impact": "Poor browser tab labeling and search indexing.",
            "fix": "Add a descriptive <title> in <head>.",
        })
    if not soup.find("meta", attrs={"name": re.compile(r"^description$", re.I)}):
        findings.append({
            "severity": "Low", "category": "Resolution & UI", "area": "SEO & Metadata",
            "location": final_url, "line": "<meta description>",
            "title": "Missing <meta name='description'> tag",
            "details": "No meta description found in <head>.",
            "impact": "Weak search snippets and link previews.",
            "fix": 'Add <meta name="description" content="..."> (120-160 chars).',
        })

    # Live Rendered Link Integrity Check (up to 15 unique links)
    checked_urls = set()
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if not href or href.startswith(("#", "mailto:", "tel:", "javascript:")):
            continue
        abs_link = urljoin(final_url, href)
        if abs_link in checked_urls:
            continue
        checked_urls.add(abs_link)
        if len(checked_urls) > 15:
            break
        stats["links_checked"] += 1
        try:
            lr = session.head(abs_link, timeout=5, allow_redirects=True)
            if lr.status_code == 405:
                lr = session.get(abs_link, timeout=5, allow_redirects=True)
            if lr.status_code >= 400 and lr.status_code != 403:
                stats["broken_links"] += 1
                findings.append({
                    "severity": "Medium", "category": "Resolution & UI", "area": "Broken Links",
                    "location": abs_link, "line": f"HTTP {lr.status_code}",
                    "title": f"Broken link returned HTTP {lr.status_code}",
                    "details": f"Linked from {final_url} -> {abs_link}",
                    "impact": "Dead links hurt user trust and SEO.",
                    "fix": "Fix or remove the broken hyperlink.",
                })
        except Exception:
            pass

    if stats["links_checked"] > 0 and stats["broken_links"] == 0:
        passed.append(("Resolution & UI", "Link Integrity", final_url, f"All {stats['links_checked']} live links resolved cleanly"))

    return {
        "findings": findings,
        "passed": passed,
        "viewport_matrix": viewport_matrix,
        "stats": stats,
    }

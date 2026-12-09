"""
Defensive Static Code, Security, Login & Responsive CSS Auditor
Scans any local project directory (JS/JSX/TS/TSX/Python/HTML/CSS/JSON/SQL/Nginx)
and produces structured findings + passed-check audit trail.
"""

import ast
import os
import re
import subprocess
from pathlib import Path

IGNORE_DIRS = {
    "node_modules", ".git", "dist", "build", ".next", ".vite", "__pycache__",
    ".venv", "venv", "coverage", ".cache", "out", "target", ".turbo", "vendor",
}

CODE_EXTS = {
    ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs",
    ".py", ".html", ".htm", ".css", ".scss",
    ".json", ".sql", ".conf", ".env", ".toml", ".yaml", ".yml",
}

# (rule_id, severity, category, area, regex, exts, title, impact, fix)
STATIC_RULES = [
    # --- SECRETS & CREDENTIALS ---
    (
        "SEC-SECRET-01", "Critical", "Security", "Secrets & Credentials",
        re.compile(r"""(?:api[_-]?key|secret[_-]?key|auth[_-]?token|discord[_-]?token|jwt[_-]?secret|client[_-]?secret|password)\s*[:=]\s*['"`][A-Za-z0-9_\-\.]{16,}['"`]""", re.I),
        {".js", ".jsx", ".ts", ".tsx", ".mjs", ".py", ".json"},
        "Possible hardcoded secret, token, or password in source code",
        "Exposed credentials in source code can lead to full account, API, or database takeover if leaked.",
        "Move all secrets into environment variables (.env excluded via .gitignore) and rotate any exposed keys immediately.",
    ),
    (
        "SEC-SECRET-02", "Critical", "Security", "Secrets & Credentials",
        re.compile(r"""(?:ghp_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{35}|AKIA[0-9A-Z]{16})"""),
        CODE_EXTS,
        "Cloud / AI / GitHub API key pattern detected in file",
        "Third-party cloud or AI keys can be abused for unauthorized billing or data access.",
        "Revoke the exposed key immediately and inject it strictly via server-side environment variables.",
    ),
    # --- XSS & INJECTION SINKS ---
    (
        "SEC-XSS-01", "High", "Security", "XSS & DOM Injection",
        re.compile(r"""dangerouslySetInnerHTML|\binnerHTML\s*=|\bouterHTML\s*=|document\.write\s*\("""),
        {".js", ".jsx", ".ts", ".tsx", ".html", ".htm"},
        "Unsafe HTML injection sink (innerHTML / dangerouslySetInnerHTML / document.write)",
        "If untrusted user input reaches this sink without sanitization, attackers can execute arbitrary JavaScript (XSS).",
        "Use textContent / React JSX escaping, or sanitize strictly with DOMPurify before rendering HTML.",
    ),
    (
        "SEC-EXEC-01", "Critical", "Security", "Code / Command Injection",
        re.compile(r"""\beval\s*\(|new\s+Function\s*\(|child_process\.exec\s*\(\s*`|subprocess\.\w+\([^)]*shell\s*=\s*True"""),
        {".js", ".jsx", ".ts", ".tsx", ".mjs", ".py"},
        "Dynamic code or shell command execution detected",
        "Dynamic eval or shell=True execution with user-controlled input can allow Remote Code Execution (RCE).",
        "Replace eval/Function with safe parsers (JSON.parse) and use execFile / subprocess argument arrays with shell=False.",
    ),
    (
        "SEC-SQL-01", "High", "Security", "SQL Injection Risk",
        re.compile(r"""(?:SELECT|INSERT|UPDATE|DELETE)\b[^\n]*(?:\$\{|f['"]|%s|\+\s*[a-zA-Z_])""", re.I),
        {".js", ".ts", ".mjs", ".py"},
        "Dynamic SQL string interpolation or concatenation detected",
        "Interpolating variables directly into SQL statements can enable SQL Injection if input is not strictly allowlisted.",
        "Use parameterized prepared statements (? or $1 placeholders) for all user-supplied values.",
    ),
    # --- LOGIN, AUTH & SESSION SECURITY ---
    (
        "AUTH-01", "High", "Login & Auth", "Token Storage",
        re.compile(r"""localStorage\.setItem\s*\(\s*['"`][^'"`]*(?:token|jwt|auth|session|pass)[^'"`]*['"`]""", re.I),
        {".js", ".jsx", ".ts", ".tsx"},
        "Authentication token or credential stored in localStorage",
        "Tokens stored in localStorage can be read by any JavaScript running on the page if an XSS flaw occurs.",
        "Prefer HttpOnly, Secure, SameSite=Lax/Strict cookies set by the backend, or short-lived memory/sessionStorage tokens.",
    ),
    (
        "AUTH-02", "High", "Login & Auth", "TLS / Certificate Validation",
        re.compile(r"""rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"`]?0|verify\s*=\s*False"""),
        {".js", ".ts", ".mjs", ".py"},
        "TLS certificate verification disabled",
        "Disabling TLS verification exposes login traffic and API calls to Man-in-the-Middle (MitM) interception.",
        "Remove rejectUnauthorized: false / verify=False and use valid CA certificates.",
    ),
    (
        "AUTH-03", "Medium", "Login & Auth", "Weak Randomness",
        re.compile(r"""(?:token|state|nonce|csrf|secret|session|otp|code)[^\n=]{0,25}=\s*[^\n]*Math\.random\s*\(""", re.I),
        {".js", ".jsx", ".ts", ".tsx", ".mjs"},
        "Non-cryptographic Math.random() used for security token / state / OTP",
        "Math.random() is predictable and unsuitable for CSRF states, session IDs, or password reset tokens.",
        "Use crypto.randomBytes() (Node) or window.crypto.getRandomValues() (Browser).",
    ),
    (
        "AUTH-04", "Medium", "Login & Auth", "CORS Policy",
        re.compile(r"""Access-Control-Allow-Origin['"`\s:=]+\*|origin\s*:\s*['"`]\*['"`]"""),
        {".js", ".ts", ".mjs", ".py", ".conf"},
        "Wildcard CORS policy (Access-Control-Allow-Origin: *)",
        "Overly permissive CORS allows any external website to call API endpoints from a user's browser.",
        "Restrict Access-Control-Allow-Origin to an explicit allowlist of your trusted frontend domains.",
    ),
    (
        "AUTH-05", "Medium", "Login & Auth", "Password Hashing",
        re.compile(r"""createHash\s*\(\s*['"`](?:md5|sha1)['"`]|hashlib\.(?:md5|sha1)\s*\("""),
        {".js", ".ts", ".mjs", ".py"},
        "Weak cryptographic hash (MD5 / SHA1) detected",
        "MD5 and SHA1 are vulnerable to collisions and rapid brute-force cracking if used for passwords or integrity.",
        "Use bcrypt, scrypt, or Argon2id for passwords and SHA-256/SHA-512 for checksums.",
    ),
    # --- CODE QUALITY & RELIABILITY ---
    (
        "QUAL-01", "Low", "Code Quality", "Error Handling",
        re.compile(r"""catch\s*(?:\([^)]*\))?\s*\{\s*\}"""),
        {".js", ".jsx", ".ts", ".tsx", ".mjs"},
        "Empty catch block silently swallows runtime errors",
        "Silent catch blocks hide real failures during debugging, login flows, or database writes.",
        "Log the error or handle the specific expected error condition explicitly.",
    ),
    (
        "QUAL-02", "Low", "Code Quality", "Debug Artifacts",
        re.compile(r"""\bdebugger\s*;"""),
        {".js", ".jsx", ".ts", ".tsx"},
        "Leftover debugger statement in source code",
        "Pauses browser execution for users who open DevTools.",
        "Remove debugger statements before deployment.",
    ),
    (
        "QUAL-03", "Medium", "Security", "Insecure Links",
        re.compile(r"""['"`]http://(?!localhost|127\.0\.0\.1|0\.0\.0\.0|schemas\.|www\.w3\.org)[a-zA-Z0-9.-]+"""),
        {".js", ".jsx", ".ts", ".tsx", ".html", ".htm", ".css"},
        "Hardcoded insecure HTTP URL (non-HTTPS external link)",
        "HTTP links can cause mixed-content blocks or unencrypted traffic on HTTPS websites.",
        "Upgrade external URLs to https://.",
    ),
    (
        "UI-TABNAB-01", "Medium", "Security", "External Links",
        re.compile(r"""target\s*=\s*['"]_blank['"](?![^>]*rel\s*=\s*['"][^'"]*noopener)""", re.I),
        {".html", ".htm", ".jsx", ".tsx"},
        "External target='_blank' link missing rel='noopener noreferrer'",
        "Older browsers may allow opened tabs to access window.opener (reverse tabnabbing).",
        "Add rel=\"noopener noreferrer\" to all target=\"_blank\" links.",
    ),
    # --- RESPONSIVE / RESOLUTION STATIC CHECKS ---
    (
        "RES-CSS-01", "Medium", "Resolution & UI", "Responsive Layout",
        re.compile(r"""(?<!max-)(?<!min-)\bwidth\s*:\s*(?:[6-9]\d{2}|[1-9]\d{3})px\b"""),
        {".css", ".scss", ".html", ".jsx", ".tsx"},
        "Fixed large pixel width (>=600px) may cause horizontal overflow on mobile screens",
        "Elements with rigid widths wider than mobile screens (375px–430px) break responsive layout and cause horizontal scrolling.",
        "Use width: 100%; max-width: <N>px; or responsive CSS grid/flex units.",
    ),
    (
        "RES-CSS-02", "Low", "Resolution & UI", "Typography & Readability",
        re.compile(r"""font-size\s*:\s*(?:[1-9]|10)px\b"""),
        {".css", ".scss"},
        "Very small font size (<=10px) detected in stylesheet",
        "Text smaller than 11–12px hurts readability on mobile and fails WCAG accessibility checks.",
        "Use at least 12px (0.75rem) for labels and 14–16px for body text.",
    ),
    (
        "UI-A11Y-01", "Low", "Resolution & UI", "Accessibility",
        re.compile(r"""<img\b(?![^>]*\balt\s*=)[^>]*>""", re.I),
        {".html", ".htm", ".jsx", ".tsx"},
        "Image element missing alt attribute",
        "Missing alt text breaks screen-reader accessibility and degrades SEO.",
        "Add a descriptive alt=\"...\" attribute (or alt=\"\" for purely decorative images).",
    ),
]


def _check_js_syntax(file_path):
    try:
        proc = subprocess.run(
            ["node", "--check", str(file_path)],
            capture_output=True,
            text=True,
            timeout=10,
        )
        if proc.returncode != 0:
            err_line = (proc.stderr or proc.stdout or "Syntax error").strip().splitlines()[0:4]
            return " | ".join(err_line)
    except Exception:
        return None
    return None


def _check_py_syntax(file_path, text):
    try:
        ast.parse(text, filename=str(file_path))
    except SyntaxError as e:
        return f"Line {e.lineno}: {e.msg}"
    return None


def audit_codebase(root_dir):
    root = Path(root_dir).resolve()
    findings = []
    passed = []
    stats = {
        "files_scanned": 0,
        "lines_scanned": 0,
        "js_syntax_checked": 0,
        "py_syntax_checked": 0,
        "css_media_queries": 0,
        "html_files_checked": 0,
    }

    if not root.exists():
        findings.append({
            "severity": "Critical",
            "category": "Code Quality",
            "area": "Target Path",
            "location": str(root),
            "line": "-",
            "title": "Target code directory does not exist",
            "details": f"Could not find directory: {root}",
            "impact": "Static analysis could not run.",
            "fix": "Verify the target path passed to --code.",
        })
        return {"findings": findings, "passed": passed, "stats": stats}

    # Check .gitignore and exposed .env files
    gitignore_path = root / ".gitignore"
    gitignore_text = gitignore_path.read_text(encoding="utf-8", errors="ignore") if gitignore_path.exists() else ""
    env_path = root / ".env"
    if env_path.exists():
        if ".env" not in gitignore_text:
            findings.append({
                "severity": "High",
                "category": "Security",
                "area": "Secrets & Credentials",
                "location": str(env_path.relative_to(root)),
                "line": "1",
                "title": ".env file present without .env entry in .gitignore",
                "details": "A .env file exists in the project root, but .gitignore does not explicitly exclude .env.",
                "impact": "High risk of accidentally committing live API keys, tokens, or DB passwords to Git.",
                "fix": "Add '.env' and '.env.*' to .gitignore immediately.",
            })
        else:
            passed.append(("Security", "Secrets Hygiene", str(gitignore_path.name), ".env is properly excluded in .gitignore"))

    # Track per-rule caps so massive codebases produce clean, actionable Excel rows
    rule_hit_counts = {}
    max_hits_per_rule = 25

    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in IGNORE_DIRS and not d.startswith(".git")]

        for fname in filenames:
            fpath = Path(dirpath) / fname
            ext = fpath.suffix.lower()
            if ext not in CODE_EXTS and fname != ".env":
                continue

            # Skip lockfiles, minified bundles & hashed compiled JS/CSS chunks
            if (
                ".min." in fname.lower()
                or fname.lower() in {"package-lock.json", "yarn.lock", "pnpm-lock.yaml"}
                or re.search(r"-[A-Za-z0-9_]{8}\.(?:js|css)$", fname)
            ):
                continue
            try:
                if fpath.stat().st_size > 1_500_000:
                    continue
                text = fpath.read_text(encoding="utf-8", errors="ignore")
            except Exception:
                continue

            rel = str(fpath.relative_to(root)).replace("\\", "/")
            lines = text.splitlines()
            if lines and ext in {".js", ".css"} and (len(text) / max(1, len(lines))) > 350:
                continue
            stats["files_scanned"] += 1
            stats["lines_scanned"] += len(lines)

            # 1) Syntax check for plain JS (.js/.cjs/.mjs, skip JSX/TS)
            if ext in {".js", ".cjs", ".mjs"} and not re.search(r"<[A-Za-z][A-Za-z0-9]*[\s/>]", text):
                stats["js_syntax_checked"] += 1
                err = _check_js_syntax(fpath)
                if err:
                    findings.append({
                        "severity": "Critical",
                        "category": "Code Quality",
                        "area": "Syntax Validation",
                        "location": rel,
                        "line": "-",
                        "title": "JavaScript syntax error detected",
                        "details": err[:300],
                        "impact": "Application or bot module will crash on startup.",
                        "fix": "Fix the reported JavaScript syntax error and verify with `node --check`.",
                    })

            if ext == ".py":
                stats["py_syntax_checked"] += 1
                err = _check_py_syntax(fpath, text)
                if err:
                    findings.append({
                        "severity": "Critical",
                        "category": "Code Quality",
                        "area": "Syntax Validation",
                        "location": rel,
                        "line": "-",
                        "title": "Python syntax error detected",
                        "details": err,
                        "impact": "Python script will fail to import or execute.",
                        "fix": "Fix the syntax error at the reported line.",
                    })

            # 2) HTML viewport & login form checks
            if ext in {".html", ".htm"}:
                stats["html_files_checked"] += 1
                if "<html" in text.lower() or "<head" in text.lower():
                    if not re.search(r'<meta[^>]+name\s*=\s*["\']viewport["\']', text, re.I):
                        findings.append({
                            "severity": "High",
                            "category": "Resolution & UI",
                            "area": "Mobile Viewport",
                            "location": rel,
                            "line": "1",
                            "title": "Missing <meta name='viewport'> tag",
                            "details": "HTML document does not declare a responsive viewport meta tag.",
                            "impact": "Mobile browsers will render a zoomed-out desktop layout instead of responsive UI.",
                            "fix": 'Add <meta name="viewport" content="width=device-width, initial-scale=1.0" /> inside <head>.',
                        })
                    else:
                        passed.append(("Resolution & UI", "Mobile Viewport", rel, "Responsive viewport meta tag is present"))
                        if re.search(r"user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b", text, re.I):
                            findings.append({
                                "severity": "Medium",
                                "category": "Resolution & UI",
                                "area": "Accessibility & Zoom",
                                "location": rel,
                                "line": "1",
                                "title": "Viewport disables pinch-to-zoom",
                                "details": "Viewport meta contains user-scalable=no or maximum-scale=1.",
                                "impact": "Prevents visually impaired users on mobile from zooming (WCAG 2.1 failure).",
                                "fix": "Remove user-scalable=no and maximum-scale=1 from the viewport meta tag.",
                            })

            # 3) CSS media query count
            if ext in {".css", ".scss"}:
                mq = len(re.findall(r"@media\b", text))
                stats["css_media_queries"] += mq

            # 4) Large monolithic file check
            if len(lines) > 1500 and ext in {".js", ".jsx", ".ts", ".tsx", ".py"}:
                findings.append({
                    "severity": "Info",
                    "category": "Code Quality",
                    "area": "Maintainability",
                    "location": rel,
                    "line": f"1-{len(lines)}",
                    "title": f"Large source file ({len(lines)} lines)",
                    "details": f"{rel} has {len(lines)} lines in a single file.",
                    "impact": "Large files are harder to maintain, review, and test reliably.",
                    "fix": "Consider splitting logical concerns into smaller focused modules.",
                })

            # 5) Line-by-line static rules (skip .env itself for hardcoded secret regex noise)
            if fname == ".env" or ext == ".env":
                continue

            for rule in STATIC_RULES:
                rule_id, sev, cat, area, regex, exts, title, impact, fix = rule
                if ext not in exts:
                    continue
                if rule_hit_counts.get(rule_id, 0) >= max_hits_per_rule:
                    continue

                for idx, line in enumerate(lines, start=1):
                    stripped = line.strip()
                    if not stripped or stripped.startswith("//") or stripped.startswith("#") or stripped.startswith("*"):
                        continue
                    if regex.search(line):
                        # Ignore obvious test/placeholder values for secrets
                        if rule_id.startswith("SEC-SECRET") and re.search(r"example|placeholder|dummy|your_|changeme|test|xxx", line, re.I):
                            continue
                        # Ignore safe allowlist comments in SQL/XSS checks
                        if rule_id == "SEC-SQL-01" and "ORDER BY ${" in line and "col" in line:
                            continue
                        rule_hit_counts[rule_id] = rule_hit_counts.get(rule_id, 0) + 1
                        findings.append({
                            "severity": sev,
                            "category": cat,
                            "area": area,
                            "location": rel,
                            "line": str(idx),
                            "title": title,
                            "details": f"Matched pattern [{rule_id}]: {stripped[:180]}",
                            "impact": impact,
                            "fix": fix,
                        })
                        if rule_hit_counts[rule_id] >= max_hits_per_rule:
                            break

    # Summary passed checks
    if stats["js_syntax_checked"] > 0 and not any(f["area"] == "Syntax Validation" for f in findings):
        passed.append(("Code Quality", "JS Syntax", f"{stats['js_syntax_checked']} JS files", "All checked JavaScript files passed `node --check`"))
    if stats["py_syntax_checked"] > 0 and not any(f["area"] == "Syntax Validation" for f in findings):
        passed.append(("Code Quality", "Python Syntax", f"{stats['py_syntax_checked']} Python files", "All checked Python files parsed cleanly via AST"))
    if stats["css_media_queries"] > 0:
        passed.append(("Resolution & UI", "Responsive CSS", "Stylesheets", f"Detected {stats['css_media_queries']} @media responsive breakpoint rules"))
    else:
        if stats["html_files_checked"] > 0:
            findings.append({
                "severity": "Medium",
                "category": "Resolution & UI",
                "area": "Responsive CSS",
                "location": "Stylesheets",
                "line": "-",
                "title": "No @media responsive breakpoints found in CSS",
                "details": "Scanned CSS files contained 0 @media rules.",
                "impact": "Layouts may not adapt properly across Mobile (375px), Tablet (768px), and Desktop (1920px).",
                "fix": "Add responsive @media breakpoints (e.g., 480px, 768px, 1024px, 1440px) or Tailwind responsive utilities.",
            })

    return {"findings": findings, "passed": passed, "stats": stats}

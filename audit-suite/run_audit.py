r"""
Universal Code & Live Website Auditor (Auto-detects URLs vs Local Code Folders!)
Usage examples:
  python run_audit.py https://www.saucedemo.com
  python run_audit.py "D:\path\to\project"
  python run_audit.py --code "D:\path\to\project" --url "https://example.com"
  python run_audit.py   (interactive mode — paste ANY link or folder!)
"""

import argparse
import re
from datetime import datetime
from pathlib import Path
from code_auditor import audit_codebase
from web_auditor import audit_website
from excel_report import build_excel_report


def looks_like_url(val):
    if not val:
        return False
    s = val.strip().strip('"').strip("'")
    if s.lower().startswith(("http://", "https://", "www.")):
        return True
    # Bare domain like saucedemo.com or myapp.netlify.app (no drive letter or backslash)
    if "\\" not in s and not re.match(r"^[a-zA-Z]:", s) and re.match(r"^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(/.*)?$", s):
        return True
    return False


def main():
    parser = argparse.ArgumentParser(
        description="Thorough Live Website & Source Code Auditor -> Multi-Sheet Excel (.xlsx) Report"
    )
    parser.add_argument("target", nargs="?", help="Website URL OR local code folder path (auto-detected!)")
    parser.add_argument("--code", help="Local project folder path to audit statically")
    parser.add_argument("--url", help="Live website URL to audit in real Chrome (security, login, resolution)")
    parser.add_argument("--out", help="Output Excel .xlsx file path")
    args = parser.parse_args()

    # Smart auto-routing if user passed positional argument OR accidentally pasted URL into --code
    if args.target:
        if looks_like_url(args.target):
            args.url = args.url or args.target
        else:
            args.code = args.code or args.target

    if args.code and looks_like_url(args.code):
        if not args.url:
            args.url = args.code
        args.code = None

    # Clean single interactive prompt if no args passed
    if not args.code and not args.url:
        print("=== Universal Live Website & Code Audit Suite ===")
        raw1 = input("Paste a Website URL OR Local Code Folder Path: ").strip().strip('"').strip("'")
        if not raw1:
            print("Nothing provided. Exiting.")
            return
        if looks_like_url(raw1):
            args.url = raw1
            extra = input("Optional — also scan a local code folder? (path or Enter to skip): ").strip().strip('"').strip("'")
            if extra and not looks_like_url(extra):
                args.code = extra
        else:
            args.code = raw1
            extra = input("Optional — also scan a live website URL? (URL or Enter to skip): ").strip().strip('"').strip("'")
            if extra and looks_like_url(extra):
                args.url = extra

    all_findings = []
    all_passed = []
    viewport_matrix = []
    merged_stats = {}
    targets = []

    if args.code:
        print(f"\n[CODE AUDIT] Scanning source code: {args.code}")
        res_c = audit_codebase(args.code)
        all_findings.extend(res_c["findings"])
        all_passed.extend(res_c["passed"])
        merged_stats.update(res_c["stats"])
        targets.append(f"Code: {Path(args.code).resolve()}")
        print(
            f"             Scanned {res_c['stats']['files_scanned']} files "
            f"({res_c['stats']['lines_scanned']} lines) -> {len(res_c['findings'])} finding(s)"
        )

    if args.url:
        print(f"\n[LIVE WEB AUDIT] Opening in Real Headless Chrome + HTTP Security Scan: {args.url}")
        res_w = audit_website(args.url)
        all_findings.extend(res_w["findings"])
        all_passed.extend(res_w["passed"])
        viewport_matrix = res_w["viewport_matrix"]
        merged_stats.update(res_w["stats"])
        targets.append(f"URL: {res_w['stats']['url']}")
        mode_lbl = "LIVE CHROME (4 Resolutions + Dynamic Login QA)" if res_w["stats"].get("live_browser_used") else "HTTP + DOM Fallback"
        print(
            f"                 Mode: {mode_lbl}\n"
            f"                 HTTP {res_w['stats']['status_code']} ({res_w['stats']['ttfb_ms']}ms) "
            f"-> {len(res_w['findings'])} finding(s), {len(res_w['passed'])} passed check(s)"
        )

    default_name = f"Audit_Report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    out_path = args.out or str(Path(__file__).parent / "reports" / default_name)
    summary = build_excel_report(
        out_path=out_path,
        target_info="  +  ".join(targets),
        findings=all_findings,
        passed=all_passed,
        viewport_matrix=viewport_matrix,
        stats=merged_stats,
    )

    print("\n================ AUDIT COMPLETE ================")
    print(f"Excel Report : {summary['out_path']}")
    print(f"Audit Score  : {summary['score']}/100 (Grade {summary['grade']})")
    print(f"Total Issues : {summary['total_issues']}  |  Passed Checks: {summary['passed_count']}")
    print(f"Breakdown    : {summary['by_severity']}")
    print("================================================")


if __name__ == "__main__":
    main()

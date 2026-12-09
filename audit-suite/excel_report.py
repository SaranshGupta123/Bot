"""
Executive Multi-Sheet Excel Report Builder (.xlsx) for Audit Suite
Produces 6 color-coded, auto-filtered, presentation-ready worksheets.
"""

from datetime import datetime
from pathlib import Path
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

SEV_ORDER = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3, "Info": 4}

SEV_STYLES = {
    "Critical": ("FEE2E2", "B91C1C"),
    "High":     ("FFEDD5", "C2410C"),
    "Medium":   ("FEF3C7", "B45309"),
    "Low":      ("DBEAFE", "1D4ED8"),
    "Info":     ("F1F5F9", "334155"),
}

STATUS_STYLES = {
    "PASS": ("DCFCE7", "15803D"),
    "WARN": ("FEF3C7", "B45309"),
    "FAIL": ("FEE2E2", "B91C1C"),
}

THIN_BORDER = Border(
    left=Side(style="thin", color="CBD5E1"),
    right=Side(style="thin", color="CBD5E1"),
    top=Side(style="thin", color="CBD5E1"),
    bottom=Side(style="thin", color="CBD5E1"),
)

HDR_FILL = PatternFill("solid", fgColor="0F172A")
HDR_FONT = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
SUB_FILL = PatternFill("solid", fgColor="1E293B")
SUB_FONT = Font(name="Calibri", size=11, bold=True, color="38BDF8")
ZEBRA_FILL = PatternFill("solid", fgColor="F8FAFC")
BODY_FONT = Font(name="Calibri", size=10, color="0F172A")
BOLD_FONT = Font(name="Calibri", size=10, bold=True, color="0F172A")


def _compute_score(findings):
    penalties = {"Critical": 18, "High": 9, "Medium": 4, "Low": 1.5, "Info": 0}
    deduct = sum(penalties.get(f["severity"], 0) for f in findings)
    score = max(0, min(100, round(100 - deduct)))
    grade = "A+" if score >= 95 else "A" if score >= 88 else "B" if score >= 75 else "C" if score >= 60 else "D" if score >= 45 else "F"
    return score, grade


def _write_issues_sheet(ws, rows, title_banner=None):
    start_row = 1
    if title_banner:
        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=11)
        c = ws.cell(1, 1, title_banner)
        c.fill = SUB_FILL
        c.font = Font(name="Calibri", size=13, bold=True, color="FFFFFF")
        c.alignment = Alignment(horizontal="left", vertical="center", indent=1)
        ws.row_dimensions[1].height = 28
        start_row = 2

    headers = [
        "Issue ID", "Severity", "Category", "Check Area", "Location (File / URL)",
        "Line / Element", "Issue Title", "Detailed Findings", "Risk / Impact",
        "Recommended Fix", "Status",
    ]
    widths = [12, 12, 16, 22, 34, 16, 36, 46, 38, 44, 12]

    for col_i, (h, w) in enumerate(zip(headers, widths), start=1):
        cell = ws.cell(start_row, col_i, h)
        cell.fill = HDR_FILL
        cell.font = HDR_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = THIN_BORDER
        ws.column_dimensions[get_column_letter(col_i)].width = w
    ws.row_dimensions[start_row].height = 24

    for idx, f in enumerate(rows, start=1):
        r = start_row + idx
        vals = [
            f.get("id", f"AUD-{idx:03d}"),
            f["severity"],
            f["category"],
            f["area"],
            f["location"],
            f["line"],
            f["title"],
            f["details"],
            f["impact"],
            f["fix"],
            "Open",
        ]
        for col_i, val in enumerate(vals, start=1):
            cell = ws.cell(r, col_i, val)
            cell.font = BODY_FONT
            cell.border = THIN_BORDER
            cell.alignment = Alignment(
                horizontal="center" if col_i in (1, 2, 6, 11) else "left",
                vertical="top",
                wrap_text=True,
            )
            if idx % 2 == 0 and col_i != 2:
                cell.fill = ZEBRA_FILL
            if col_i == 2:
                bg, fg = SEV_STYLES.get(val, ("F1F5F9", "0F172A"))
                cell.fill = PatternFill("solid", fgColor=bg)
                cell.font = Font(name="Calibri", size=10, bold=True, color=fg)
            if col_i == 7:
                cell.font = BOLD_FONT
        ws.row_dimensions[r].height = 42

    if not rows:
        r = start_row + 1
        ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=11)
        c = ws.cell(r, 1, "No issues found in this category — all checks passed!")
        c.fill = PatternFill("solid", fgColor="DCFCE7")
        c.font = Font(name="Calibri", size=11, bold=True, color="15803D")
        c.alignment = Alignment(horizontal="center", vertical="center")
        ws.row_dimensions[r].height = 26

    ws.freeze_panes = f"A{start_row + 1}"
    last_r = max(start_row + 1, start_row + len(rows))
    ws.auto_filter.ref = f"A{start_row}:K{last_r}"


def build_excel_report(out_path, target_info, findings, passed, viewport_matrix=None, stats=None):
    wb = openpyxl.Workbook()
    viewport_matrix = viewport_matrix or []
    stats = stats or {}

    # Sort findings by severity and assign stable IDs
    sorted_findings = sorted(findings, key=lambda x: (SEV_ORDER.get(x["severity"], 9), x["category"], x["location"]))
    for i, f in enumerate(sorted_findings, start=1):
        f["id"] = f"AUD-{i:03d}"

    score, grade = _compute_score(sorted_findings)

    # =========================================================================
    # SHEET 1: EXECUTIVE SUMMARY
    # =========================================================================
    ws_sum = wb.active
    ws_sum.title = "Executive Summary"
    ws_sum.views.sheetView[0].showGridLines = True

    ws_sum.merge_cells("A1:F1")
    b = ws_sum["A1"]
    b.value = "COMPREHENSIVE CODE, WEBSITE, SECURITY, LOGIN & RESOLUTION AUDIT REPORT"
    b.fill = HDR_FILL
    b.font = Font(name="Calibri", size=15, bold=True, color="FFFFFF")
    b.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws_sum.row_dimensions[1].height = 36

    ws_sum.merge_cells("A2:F2")
    s2 = ws_sum["A2"]
    s2.value = f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}  |  Target: {target_info}"
    s2.fill = SUB_FILL
    s2.font = SUB_FONT
    s2.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws_sum.row_dimensions[2].height = 24

    # KPI Cards Row
    kpis = [
        ("AUDIT SCORE", f"{score} / 100", "DBEAFE", "1D4ED8"),
        ("GRADE", grade, "DCFCE7" if score >= 75 else "FEF3C7" if score >= 55 else "FEE2E2", "15803D" if score >= 75 else "B45309" if score >= 55 else "B91C1C"),
        ("TOTAL ISSUES", len(sorted_findings), "FEE2E2" if sorted_findings else "DCFCE7", "B91C1C" if sorted_findings else "15803D"),
        ("PASSED CHECKS", len(passed), "DCFCE7", "15803D"),
        ("FILES SCANNED", stats.get("files_scanned", 0), "F1F5F9", "0F172A"),
        ("LOGIN FORMS FOUND", stats.get("login_forms_found", 0), "F1F5F9", "0F172A"),
    ]
    ws_sum.row_dimensions[4].height = 20
    ws_sum.row_dimensions[5].height = 30
    for idx, (lbl, val, bg, fg) in enumerate(kpis, start=1):
        c1 = ws_sum.cell(4, idx, lbl)
        c1.fill = HDR_FILL
        c1.font = Font(name="Calibri", size=9, bold=True, color="CBD5E1")
        c1.alignment = Alignment(horizontal="center", vertical="center")
        c1.border = THIN_BORDER

        c2 = ws_sum.cell(5, idx, val)
        c2.fill = PatternFill("solid", fgColor=bg)
        c2.font = Font(name="Calibri", size=14, bold=True, color=fg)
        c2.alignment = Alignment(horizontal="center", vertical="center")
        c2.border = THIN_BORDER

    # Severity Breakdown Table (Live Excel COUNTIF formulas!)
    ws_sum.cell(7, 1, "SEVERITY BREAKDOWN").font = Font(name="Calibri", size=12, bold=True, color="0F172A")
    for col_i, h in enumerate(["Severity", "Issue Count", "% Share", "Priority Action"], start=1):
        cell = ws_sum.cell(8, col_i, h)
        cell.fill = HDR_FILL
        cell.font = HDR_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = THIN_BORDER

    sev_notes = {
        "Critical": "Fix immediately before launch (secrets, RCE, HTTP passwords, syntax crashes)",
        "High": "Fix before production release (missing CSP/HSTS, XSS sinks, unsafe auth, mobile overflow)",
        "Medium": "Resolve in current sprint (missing clickjacking/CSRF hints, broken links, fixed widths)",
        "Low": "Polish & WCAG / SEO / code hygiene improvements",
        "Info": "Advisory maintainability recommendations",
    }
    for i, sev in enumerate(["Critical", "High", "Medium", "Low", "Info"], start=9):
        bg, fg = SEV_STYLES[sev]
        c_sev = ws_sum.cell(i, 1, sev)
        c_sev.fill = PatternFill("solid", fgColor=bg)
        c_sev.font = Font(name="Calibri", size=10, bold=True, color=fg)
        c_sev.alignment = Alignment(horizontal="center", vertical="center")
        c_sev.border = THIN_BORDER

        c_cnt = ws_sum.cell(i, 2, f"=COUNTIF('All Issues (Master)'!B:B, A{i})")
        c_cnt.font = BOLD_FONT
        c_cnt.alignment = Alignment(horizontal="center", vertical="center")
        c_cnt.border = THIN_BORDER

        c_pct = ws_sum.cell(i, 3, f'=IF(SUM($B$9:$B$13)=0, 0, B{i}/SUM($B$9:$B$13))')
        c_pct.number_format = "0.0%"
        c_pct.font = BODY_FONT
        c_pct.alignment = Alignment(horizontal="center", vertical="center")
        c_pct.border = THIN_BORDER

        c_note = ws_sum.cell(i, 4, sev_notes[sev])
        ws_sum.merge_cells(start_row=i, start_column=4, end_row=i, end_column=6)
        c_note.font = BODY_FONT
        c_note.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
        for mc in range(4, 7):
            ws_sum.cell(i, mc).border = THIN_BORDER
        ws_sum.row_dimensions[i].height = 24

    # Category Breakdown Table
    ws_sum.cell(16, 1, "CATEGORY BREAKDOWN").font = Font(name="Calibri", size=12, bold=True, color="0F172A")
    for col_i, h in enumerate(["Category", "Issue Count", "Coverage Area"], start=1):
        cell = ws_sum.cell(17, col_i, h)
        cell.fill = HDR_FILL
        cell.font = HDR_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = THIN_BORDER
    ws_sum.merge_cells("C17:F17")

    cats = [
        ("Security", "Secrets, HTTPS, CSP/HSTS/X-Frame headers, XSS/SQLi/RCE static checks, mixed content"),
        ("Login & Auth", "Password form method/transport, CSRF, cookies, OAuth state, token storage, hashing"),
        ("Resolution & UI", "Viewport meta, 375px–1920px breakpoints, overflow, images, broken links, WCAG & SEO"),
        ("Code Quality", "JS/Python syntax validation, error handling, debug leftovers, browser console, maintainability"),
        ("Performance", "TTFB response latency, page payload size, large unoptimized images"),
    ]
    for idx, (cat, desc) in enumerate(cats, start=18):
        c1 = ws_sum.cell(idx, 1, cat)
        c1.font = BOLD_FONT
        c1.border = THIN_BORDER
        c2 = ws_sum.cell(idx, 2, f"=COUNTIF('All Issues (Master)'!C:C, A{idx})")
        c2.font = BOLD_FONT
        c2.alignment = Alignment(horizontal="center", vertical="center")
        c2.border = THIN_BORDER
        ws_sum.merge_cells(start_row=idx, start_column=3, end_row=idx, end_column=6)
        c3 = ws_sum.cell(idx, 3, desc)
        c3.font = BODY_FONT
        for mc in range(3, 7):
            ws_sum.cell(idx, mc).border = THIN_BORDER
        ws_sum.row_dimensions[idx].height = 22

    for col_i, w in enumerate([22, 16, 16, 22, 22, 22], start=1):
        ws_sum.column_dimensions[get_column_letter(col_i)].width = w

    # =========================================================================
    # SHEET 2: ALL ISSUES (MASTER)
    # =========================================================================
    ws_all = wb.create_sheet("All Issues (Master)")
    _write_issues_sheet(ws_all, sorted_findings, "MASTER ISSUE TRACKER — ALL FINDINGS (SORTED BY SEVERITY)")

    # =========================================================================
    # SHEET 3: SECURITY & LOGIN
    # =========================================================================
    ws_sec = wb.create_sheet("Security & Login")
    sec_rows = [f for f in sorted_findings if f["category"] in ("Security", "Login & Auth")]
    _write_issues_sheet(ws_sec, sec_rows, "SECURITY HEADERS, AUTHENTICATION, OAUTH & LOGIN AUDIT")

    # =========================================================================
    # SHEET 4: CODE QUALITY & STATIC
    # =========================================================================
    ws_code = wb.create_sheet("Code Quality & Static")
    code_rows = [f for f in sorted_findings if f["category"] == "Code Quality"]
    _write_issues_sheet(ws_code, code_rows, "SOURCE CODE SYNTAX, RELIABILITY & STATIC QUALITY AUDIT")

    # =========================================================================
    # SHEET 5: RESOLUTION & UI UX (With Viewport Matrix!)
    # =========================================================================
    ws_res = wb.create_sheet("Resolution & UI UX")
    ws_res.merge_cells("A1:I1")
    r_hdr = ws_res.cell(1, 1, "MULTI-RESOLUTION VIEWPORT & RESPONSIVE MATRIX (MOBILE • TABLET • LAPTOP • FULL HD)")
    r_hdr.fill = SUB_FILL
    r_hdr.font = Font(name="Calibri", size=12, bold=True, color="FFFFFF")
    r_hdr.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws_res.row_dimensions[1].height = 26

    vp_headers = ["Device Profile", "Resolution", "Audit Mode", "Load Time (ms)", "Horizontal Overflow", "Console Errors", "Broken Images", "Status", "Notes"]
    for col_i, h in enumerate(vp_headers, start=1):
        cell = ws_res.cell(2, col_i, h)
        cell.fill = HDR_FILL
        cell.font = HDR_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = THIN_BORDER
    ws_res.row_dimensions[2].height = 22

    if viewport_matrix:
        for idx, vp in enumerate(viewport_matrix, start=3):
            vals = [vp["viewport"], vp["resolution"], vp["mode"], vp["load_ms"], vp["overflow_px"], vp["console_errors"], vp["broken_images"], vp["status"], vp["notes"]]
            for col_i, v in enumerate(vals, start=1):
                c = ws_res.cell(idx, col_i, v)
                c.font = BODY_FONT
                c.border = THIN_BORDER
                c.alignment = Alignment(horizontal="center" if col_i < 9 else "left", vertical="center", wrap_text=True)
                if col_i == 8:
                    bg, fg = STATUS_STYLES.get(str(v), ("F1F5F9", "0F172A"))
                    c.fill = PatternFill("solid", fgColor=bg)
                    c.font = Font(name="Calibri", size=10, bold=True, color=fg)
            ws_res.row_dimensions[idx].height = 28
        next_r = 3 + len(viewport_matrix) + 2
    else:
        ws_res.merge_cells("A3:I3")
        c = ws_res.cell(3, 1, "No live URL supplied (code-only scan). Pass --url https://yoursite.com to populate live multi-resolution checks.")
        c.font = Font(name="Calibri", size=10, italic=True, color="475569")
        ws_res.row_dimensions[3].height = 24
        next_r = 6

    # Append Resolution & Performance Issues below the matrix
    ui_rows = [f for f in sorted_findings if f["category"] in ("Resolution & UI", "Performance")]
    ws_res.merge_cells(start_row=next_r, start_column=1, end_row=next_r, end_column=11)
    uh = ws_res.cell(next_r, 1, "RESOLUTION, RESPONSIVE LAYOUT, ACCESSIBILITY, SEO & PERFORMANCE FINDINGS")
    uh.fill = SUB_FILL
    uh.font = Font(name="Calibri", size=12, bold=True, color="FFFFFF")
    ws_res.row_dimensions[next_r].height = 24

    sub_headers = ["Issue ID", "Severity", "Category", "Check Area", "Location", "Line / Element", "Issue Title", "Detailed Findings", "Risk / Impact", "Recommended Fix", "Status"]
    sub_widths = [20, 14, 22, 22, 30, 16, 34, 42, 34, 40, 12]
    for col_i, (h, w) in enumerate(zip(sub_headers, sub_widths), start=1):
        c = ws_res.cell(next_r + 1, col_i, h)
        c.fill = HDR_FILL
        c.font = HDR_FONT
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = THIN_BORDER
        ws_res.column_dimensions[get_column_letter(col_i)].width = w

    for idx, f in enumerate(ui_rows, start=1):
        r = next_r + 1 + idx
        vals = [f["id"], f["severity"], f["category"], f["area"], f["location"], f["line"], f["title"], f["details"], f["impact"], f["fix"], "Open"]
        for col_i, val in enumerate(vals, start=1):
            cell = ws_res.cell(r, col_i, val)
            cell.font = BODY_FONT
            cell.border = THIN_BORDER
            cell.alignment = Alignment(horizontal="center" if col_i in (1, 2, 6, 11) else "left", vertical="top", wrap_text=True)
            if col_i == 2:
                bg, fg = SEV_STYLES.get(val, ("F1F5F9", "0F172A"))
                cell.fill = PatternFill("solid", fgColor=bg)
                cell.font = Font(name="Calibri", size=10, bold=True, color=fg)
        ws_res.row_dimensions[r].height = 40

    # =========================================================================
    # SHEET 6: PASSED CHECKS
    # =========================================================================
    ws_pass = wb.create_sheet("Passed Checks")
    ws_pass.merge_cells("A1:E1")
    ph = ws_pass.cell(1, 1, "PASSED SECURITY, LOGIN, CODE QUALITY & RESPONSIVE CHECKS")
    ph.fill = SUB_FILL
    ph.font = Font(name="Calibri", size=12, bold=True, color="FFFFFF")
    ws_pass.row_dimensions[1].height = 26

    for col_i, (h, w) in enumerate(zip(["Status", "Category", "Check Area", "Target", "Details"], [12, 18, 24, 34, 62]), start=1):
        c = ws_pass.cell(2, col_i, h)
        c.fill = HDR_FILL
        c.font = HDR_FONT
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = THIN_BORDER
        ws_pass.column_dimensions[get_column_letter(col_i)].width = w

    for idx, (cat, area, target, detail) in enumerate(passed, start=1):
        r = 2 + idx
        vals = ["PASS", cat, area, target, detail]
        for col_i, v in enumerate(vals, start=1):
            c = ws_pass.cell(r, col_i, v)
            c.font = BODY_FONT
            c.border = THIN_BORDER
            c.alignment = Alignment(horizontal="center" if col_i == 1 else "left", vertical="center", wrap_text=True)
            if col_i == 1:
                c.fill = PatternFill("solid", fgColor="DCFCE7")
                c.font = Font(name="Calibri", size=10, bold=True, color="15803D")
        ws_pass.row_dimensions[r].height = 22
    ws_pass.freeze_panes = "A3"

    out = Path(out_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out)
    return {
        "out_path": str(out.resolve()),
        "score": score,
        "grade": grade,
        "total_issues": len(sorted_findings),
        "passed_count": len(passed),
        "by_severity": {
            sev: sum(1 for f in sorted_findings if f["severity"] == sev)
            for sev in ("Critical", "High", "Medium", "Low", "Info")
        },
    }

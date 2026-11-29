# ⚡ AutoApply Pro — Smart Job Finder, Matcher & Auto-Applier

A complete local web dashboard + CLI tool that discovers jobs matching your **role, location, work mode (remote/hybrid/onsite), salary, skills, and experience**, then automatically fills application forms, attaches your resume PDF, and submits applications (or previews in Dry-Run mode).

## Features
- **Detailed Candidate Profile (`profile.json` + Web UI):** Personal info, links (LinkedIn/GitHub/Portfolio), resume PDF upload, target roles, excluded keywords/companies, preferred locations, min/max annual salary & currency, notice period, current/expected CTC, education, screening answers, dynamic cover letter generator, and custom Q&A keyword bank.
- **Multi-Platform Job Discovery + Smart 0–100% Scorer:**
  - Built-in live APIs: **Remotive**, **Arbeitnow**, **Jobicy**
  - Direct ATS company boards: **Greenhouse**, **Lever**, **Ashby** (add any company slugs!)
  - **Custom Site Scanner:** Paste any company careers page or job board URL to extract and score open listings.
- **Universal Playwright Auto-Filler & Auto-Applier:**
  - Handles **Greenhouse, Lever, Ashby, Workday, LinkedIn Easy Apply, Indeed, Naukri, Internshala**, and generic HTML/iframe forms.
  - Uploads your resume PDF automatically, navigates multi-step application wizards (`Next` / `Continue` / `Review` → `Submit`), takes proof screenshots (`data/screenshots/`), prevents duplicate applications (`data/applied-jobs.json`), and exports CSV.
  - **Safe Login & CAPTCHA Handling:** Uses a persistent Chrome profile (`data/browser-profile/`) so logins stay saved. If a login wall or CAPTCHA appears, it pauses cleanly and lets you finish it in the visible Chrome window, then click **Resume**.

## Quick Start
```bash
cd job-auto-apply
npm install
npm start
```
Then open **http://localhost:4040** in your browser:
1. Fill in **Tab 1 (Profile & Preferences)** and upload your Resume PDF.
2. Click **Open Chrome to Log In** if you want to apply on LinkedIn/Naukri/Indeed/Workday.
3. Run **Tab 2 (Discover & Match Jobs)** to find & score roles.
4. Use **Tab 3 (Auto-Fill & Auto-Apply)** — test first in **Dry-Run** mode, then switch to **Auto-Submit** mode to apply automatically!

## CLI Usage
```bash
node cli.js discover
node cli.js login https://www.linkedin.com/login
node cli.js apply                       # Dry-run or profile.json mode
node cli.js apply --submit              # Auto-submit matched jobs
node cli.js apply --url <URL> --submit  # Auto-submit a single job URL
```

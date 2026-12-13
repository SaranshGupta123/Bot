# ⚡ JobMemory AutoFill (Windows)

A local-first **Windows form-learning & automatic job-application autofill** system.

It continuously observes the forms you fill on your PC, stores your answers strictly locally in `%LOCALAPPDATA%\JobMemoryAutoFill\learned_memory.json`, and **automatically fills matching or semantically related fields** on future job forms without asking.

---

## ✨ Key Capabilities
- **Zero-Prompt Auto-Fill + Related Inference**:
  - Typed **Full Name** (`Saransh Gupta`) once? Future forms asking for **First Name**, **Last Name**, **Candidate Name**, or **Legal Name** auto-fill automatically.
  - Typed **Total Experience** (`4 years`)? Adapts automatically into `"4"` for numeric inputs or selects `"3-5 years"` in dropdown menus.
  - Typed **Current CTC** (`12 LPA`) / **Notice Period** (`30 days`)? Adapts automatically for `Expected Compensation`, `1200000` annual fields, `"1 Month"` selects, or `Immediate Joiner?` (`No`).
  - Learns **custom unseen job questions** (like `"Why should we hire you?"` or `"Are you comfortable with flexible hours?"`) and matches similarly worded questions on future sites.
- **Strict Privacy & Security**:
  - **100% local storage** — nothing is uploaded anywhere.
  - **Never records or fills** passwords, OTPs, credit card numbers, CVVs, PINs, or banking/login domains.
  - Ignores IDEs (`VS Code`), terminals (`CMD`/`PowerShell`), and chat apps (`Discord`, `WhatsApp`) so coding or messaging never pollutes your job memory.
- **Dual Layer Coverage**:
  1. **Chrome / Edge Extension (`chrome-edge-extension/`)**: Works on LinkedIn Easy Apply, Workday, Greenhouse, Lever, Ashby, Naukri, Indeed, Google Forms, and React/SPA forms (with 1-click **Undo** HUD).
  2. **Windows UI Automation Tray Daemon (`engine/`)**: Watches native Windows desktop dialogs & apps, syncs with the browser extension, and provides a local dashboard at `http://127.0.0.1:47892/`.

---

## 🚀 Windows Installation (2 Minutes)
1. Download/extract the `windows-job-autofill` folder on your Windows PC.
2. Double-click **`Install-And-Start.bat`** (creates `.venv`, installs `uiautomation` + tray support, adds silent auto-start, and opens `http://127.0.0.1:47892/`).
3. Load the **Chrome / Edge Extension**:
   - Open `chrome://extensions` (or `edge://extensions` in Microsoft Edge).
   - Turn **Developer mode** ON (top right).
   - Click **Load unpacked** and select the `windows-job-autofill\chrome-edge-extension` folder.

Optional: Paste your resume once inside `http://127.0.0.1:47892/` to seed your profile instantly before applying!

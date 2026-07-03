"""
PeopleSoft PS/nVision P&L Report Downloader
Navigates to Define Report Request, runs R_PL13, and saves the XLS to OneDrive.

Setup:
    pip install playwright python-dotenv
    playwright install chromium

Schedule (Windows Task Scheduler): run every 12 hours.
Credentials are stored in a .env file (never hard-coded).
"""

import os
import shutil
import time
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv
from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout

load_dotenv()

# ── Config ────────────────────────────────────────────────────────────────────
PS_URL      = "https://fms.intertek.com/psp/FINPRD/EMPLOYEE/ERP/h/?tab=DEFAULT"
USERNAME    = os.getenv("PS_USERNAME")
PASSWORD    = os.getenv("PS_PASSWORD")
SAVE_DIR    = Path(r"C:\Users\fernando.guerra\OneDrive - Intertek\Adhoc\Income Statements")
TIMEOUT     = 30_000  # ms

# ── Helpers ───────────────────────────────────────────────────────────────────

def log(msg: str):
    print(f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] {msg}")


def save_report(download, save_dir: Path) -> Path:
    save_dir.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    ext = Path(download.suggested_filename).suffix or ".xls"
    dest = save_dir / f"R_PL13_{timestamp}{ext}"
    download.save_as(dest)
    return dest


# ── Main flow ─────────────────────────────────────────────────────────────────

def run():
    if not USERNAME or not PASSWORD:
        raise EnvironmentError("PS_USERNAME and PS_PASSWORD must be set in .env")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(accept_downloads=True)
        page    = context.new_page()

        # 1. Login
        log("Opening PeopleSoft...")
        page.goto(PS_URL, timeout=TIMEOUT)

        log("Logging in...")
        page.fill("#userid", USERNAME)
        page.fill("#pwd", PASSWORD)
        page.click("#submit")
        page.wait_for_load_state("networkidle", timeout=TIMEOUT)

        # 2. Navigate via menu
        log("Navigating to PS/nVision > Define Report Request...")
        page.click("text=Main Menu")
        page.click("text=Reporting Tools")
        page.click("text=PS/nVision")
        page.click("text=Define Report Request")
        page.wait_for_load_state("networkidle", timeout=TIMEOUT)

        # 3. Search for the report
        log("Searching for R_PL13 / USA20...")
        # Clear and set Business Unit
        page.fill("input[name='NVSREPORT_VW_BUSINESS_UNIT']", "USA20")
        # Set Report ID
        page.fill("input[name='NVSREPORT_VW_REPORT_ID']", "R_PL13")
        page.click("input[value='Search'], button:has-text('Search')")
        page.wait_for_load_state("networkidle", timeout=TIMEOUT)

        # 4. Click the R_PL13 row
        log("Opening R_PL13...")
        page.click("text=R_PL13")
        page.wait_for_load_state("networkidle", timeout=TIMEOUT)

        # 5. Run the report and capture the download
        log("Running report...")
        with page.expect_download(timeout=120_000) as dl_info:
            page.click("input[value='Run'], button:has-text('Run')")

        download = dl_info.value
        dest = save_report(download, SAVE_DIR)
        log(f"Report saved to: {dest}")

        browser.close()


if __name__ == "__main__":
    run()

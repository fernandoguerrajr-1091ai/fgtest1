@echo off
REM Run this once as Administrator to register the Windows Task Scheduler job.
REM It will run ps_report_downloader.py every 12 hours starting at 6:00 AM.

set SCRIPT_DIR=%~dp0
set PYTHON=python

schtasks /create ^
  /tn "PeopleSoft_PL_Report" ^
  /tr "\"%PYTHON%\" \"%SCRIPT_DIR%ps_report_downloader.py\"" ^
  /sc hourly ^
  /mo 12 ^
  /st 06:00 ^
  /ru "%USERNAME%" ^
  /f

echo Task registered. It will run every 12 hours starting at 06:00.
pause

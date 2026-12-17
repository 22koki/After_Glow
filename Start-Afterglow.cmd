@echo off
setlocal
cd /d "%~dp0backend" || goto failed
if exist ".venv\Scripts\python.exe" goto install
where py >nul 2>&1
if errorlevel 1 (
    python -m venv .venv || goto failed
) else (
    py -3 -m venv .venv || goto failed
)
:install
".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto failed
".venv\Scripts\python.exe" manage.py migrate || goto failed
echo.
echo Open http://127.0.0.1:8000/ in your browser when the server starts.
echo Keep this window open. Press Ctrl+C to stop.
".venv\Scripts\python.exe" manage.py runserver 127.0.0.1:8000
if errorlevel 1 goto failed
exit /b 0
:failed
echo.
echo Setup could not finish. Check that Python 3.12 or 3.13 is installed and see the message above.
pause
exit /b 1

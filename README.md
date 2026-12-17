# Afterglow

Create a private sky for a graduation, a family story or an ordinary day. Each star opens a photo, voice note or letter. Switch to the timeline to see every entry in order. The interactive demo uses fictional memories.

## Start locally

Use Python 3.12 or 3.13. Django serves the site and API together during development. No Node installation, external font service or frontend build is needed.

**Windows** — Extract the project first if you downloaded a ZIP. Double-click [Start-Afterglow.cmd](Start-Afterglow.cmd) in the project folder. It creates a virtual environment inside `backend`, installs the dependencies, applies migrations and starts Django on the loopback interface. Leave the window open. Use Ctrl+C to stop.

**PowerShell** — For manual setup from the project folder, run these commands.

```powershell
cd backend
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

**macOS or Linux** — Start in the project folder.

```sh
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python manage.py migrate
.venv/bin/python manage.py runserver 127.0.0.1:8000
```

Open [Afterglow](http://127.0.0.1:8000/) or [the demo](http://127.0.0.1:8000/#/demo). The first installation needs internet access. If using a separate local frontend server, run `python -m http.server 5173 --bind 127.0.0.1 --directory frontend` from the repository root. **Never serve the whole repository** — the database and private uploads live inside `backend`.

## Try it

1. Open **Explore demo**. Select a star, use the arrow keys to move between memories, or browse the timeline. Choose Midnight, Dusty rose or Aurora. Ambient sound is off until you turn it on.
2. Create an account and a universe. Add a story, upload a photograph or record a voice note. The upload limit is 8 MB. The recorder stops at three minutes and requires microphone permission on HTTPS or localhost. File upload is available if recording is unsupported.
3. Seal a memory for a future local date and time. Owners can preview it and include it in exports. Guests can see the author, kind and countdown. Django withholds the title, story and attachment until the unlock time.
4. Open **Share** and choose a view-only or contributor invitation. Both can see approved memories. Only contributors can submit memories. Open an invitation in a separate private browser window to try the guest experience. Localhost links and QR codes only work on the computer running the app.
5. Use **Refresh** and **Pending review** to open, approve or reject a contribution. Use **Settings** to pause contributions or change the theme, description and occasion. **Export ZIP** includes JSON and attachments, including pending memories. The export limit is 64 MB of attachments.

Treat links and QR codes as private. QR codes are generated in the browser. Invitation tokens are stored in the current tab and the server keeps only their hashes. Save links before signing out or closing the tab. **Replace link** revokes the previous link for the selected role only. It cannot retract copies already downloaded.

## Checks

From `backend` with the virtual environment active, run the API tests and migration check.

```sh
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test
```

The optional browser suite uses an isolated test database, a temporary upload folder, a simulated microphone and separate desktop and mobile-sized Chromium sessions.

```sh
python -m pip install playwright
python -m playwright install chromium
python manage.py test browser_checks
```

## Deployment notes

This is a development project. Use test data until the production environment has been reviewed. Serve only `frontend/` as public static files. Route `/api/` to the Django WSGI app on the same origin, or set `window.AFTERGLOW_API_URL` to a trusted API base ending in `/api` before loading the app. Keep `backend/private_uploads` outside all public file mappings. Set the environment variables shown in [the example](backend/.env.example) in the process environment. Django reads them directly.

For a hosted deployment, disable debug mode, configure a unique secret, allowed hosts and trusted CORS origins, and set up HTTPS. Plan for persistent media and database storage, backups, account recovery, deletion policies, abuse prevention and file scanning. The current configuration uses SQLite, tab-scoped authentication tokens and basic throttling. Audio header checks do not replace malware scanning. Run `python manage.py check --deploy` with the target settings.

## Credits

The planet and star field are drawn locally with Canvas. [Newsreader](frontend/fonts/newsreader-LICENSE.txt) and [DM Sans](frontend/fonts/dm-sans-LICENSE.txt) are bundled under the SIL Open Font License. [qrcode-generator 2.0.4](frontend/vendor/qrcode-LICENSE.txt) by Kazuhiko Arase is bundled under the MIT license.

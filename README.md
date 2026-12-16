# Kerala Handball Association

The Node application serves the public website, committee workspace and API together. Use Node 22.22 or a compatible newer Node with built-in SQLite and backup support.

## Local use

Run `npm ci`, then `npm run dev`. This builds the frontend and starts the server at http://127.0.0.1:4173. For an existing build use `npm start`. Run `npm run build` after frontend edits and restart Node after server edits. Opening the HTML file directly cannot load the database.

## Committee access

1. On a new database, open http://127.0.0.1:4173/admin. Paste the one-time code from the private file `data/setup-code.txt` and choose the administrator username and password. The server deletes the code file after setup. Never publish the code or the data directory.
2. Under **Editor access**, create an individual account for each editor. Share initial passwords privately and have editors change them after login. **Revoke access** removes an editor and invalidates their sessions. Changing a password closes other sessions. Sessions expire after eight hours.
3. Under **Committee directory**, enter one role per line with vertical bars between the role and each name. Publishing replaces the directory immediately. Review names and spellings before launch.
4. **New entry** supports notices, events, documents and press releases. Set an event's start separately from its publication time. All times are in India Standard Time. Save a draft, publish now or schedule. Choose **Save as draft** on a published entry to take it offline. Open pages refresh updates every 15 seconds. The server checks release time on each public request.
5. Upload one PDF, DOCX, XLSX, PPTX, JPEG or PNG per entry, up to 12 MB. Any published entry with a file appears in Documents. Saving a replacement swaps the download. Deleting an entry removes the attachment. Copies already downloaded remain with their recipients. File signature checks do not scan for malware. Only grant editing access to trusted contributors and scan documents before publication.

## Deployment and recovery

Build with `npm ci && npm run build`. Run `npm start` as an unprivileged user behind an HTTPS reverse proxy with a persistent private volume. Use one application instance. Set `NODE_ENV=production`, `PUBLIC_ORIGIN=https://your-domain.example` without a trailing slash, `DATA_DIR` to a persistent absolute path outside public and dist, and optionally `HOST` and `PORT`. Allow 13 MB request bodies at the proxy. Preserve the Origin header and apply per-client rate limits at the edge. Never serve the repository root. Production cookies require HTTPS.

Run `npm run backup` with the same DATA_DIR. Copy the verified SQLite file from the backups folder to encrypted, off-host storage regularly. It includes accounts, publications, attachments and directory records. For recovery, stop Node, retain the old data directory, place the backup in a fresh empty private directory as kha.sqlite, set DATA_DIR to that directory and restart. Test restoration separately before relying on a backup.

## Verification

Install the test browser with `npx playwright install chromium` or set CHROME_PATH to an existing Chromium executable. Run `npm test`. It uses a disposable database and random local port. With the local site running on 4173, `node layout.mjs` captures six viewport sizes under /tmp.

The athlete visuals and green crest are concept artwork. The initial directory is based on the Kerala Olympic Association and Kerala Handball Association listings. Check the office, appointments, illustrative branding and starter notices before public launch. No live tournament feed or automatic federation sync is configured.

## Match sequence

The green athlete images are generated campaign artwork. The 3D players, arena, ball, goal and camera paths are built in `court.js`. Native scrolling and automatic playback share the timeline in `reel.js`. With reduced motion enabled, playback is opt-in. The still photo controls work separately.

Browsers with software rendering or no WebGL use the pre-rendered play in `public/replay`. To refresh those assets after changing the 3D scene, build and start the app on port 4173, run `node bake.mjs`, then `node pack.mjs`, then rebuild. This needs Playwright Chromium, or CHROME_PATH set as in the test instructions. The intermediate frames in archive/frames are ignored by Git. Use `node film-check.mjs` to inspect the key play positions.

## GitHub Pages

The private main branch contains the complete application. The public [website](https://ariohere.github.io/kerala-handball-association/) uses only the static output on gh-pages. The Pages build links to the committee directory and reads published records from a snapshot. It has no login, server, private records or automatic sync with the local database.

To refresh the website, review the public response from /api/feed and save it as published/feed.json. For each published attachment, copy the public response from /api/files/ID to published/files/ID.bin using the numerical post ID. Never export the admin endpoint, data folder, setup codes, credentials or backups. Commit reviewed content on main and run `npm run deploy:pages` with push access to this repository. The script rebuilds the static site and updates gh-pages without force-pushing.

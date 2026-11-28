# AFI local replica — public baseline

> **Inventaire actualisé au 27 novembre 2026 :** les chiffres de capture et de données initiales ci-dessous sont historiques. Le manifeste et les données GIS ont été enrichis depuis. Voir [l'inventaire actualisé](docs/audit/01-cadrage-inventaire.md), [l'audit détaillé](docs/audit/02-audit-detaille.md) et [l'architecture proposée](docs/audit/03-architecture-contenus.md). La copie reste partielle et non officielle.

**Status: PARTIAL.** This is an unofficial, read-only local development project, not an exact or complete copy. It contains a redesigned AFI website, the recovered GIS application and a capture/replay engine for the institutional website. No MEHAT or chatbot code is included.

## Getting started

Everything needed to run the project is in this repository: the site, the map data, the captured pages and the homepage video frames. Nothing is downloaded at run time and no account or API key is needed.

### 1. Install the prerequisites

| Tool | Needed for | Get it |
| --- | --- | --- |
| **Git** | Cloning the repository | <https://git-scm.com/downloads> |
| **Python 3.10 or newer** (3.12 recommended) | Running the three local servers | <https://www.python.org/downloads/> — on Windows, tick *Add python.exe to PATH* during installation |
| Node.js 18+ and Google Chrome *(optional)* | Browser tests only | <https://nodejs.org/> |
| ffmpeg *(optional)* | Regenerating the homepage video frames only | `winget install Gyan.FFmpeg` / `brew install ffmpeg` / `sudo apt install ffmpeg` |

### 2. Clone the repository

```text
git clone https://github.com/mohamedyassineabdi/AFI-.git
cd AFI-
```

The repository is about 700 MB, because it includes the captured site and its PDF documents, so the first clone takes a few minutes.

### 3. Start the servers

**Windows:** double-click `START_WINDOWS.bat`, or run it from a terminal. It installs the two Python dependencies (Requests and Beautiful Soup) if they are missing, opens three console windows, one per server, and opens the browser.

**macOS / Linux:**

```text
chmod +x start.sh
./start.sh
```

Both launchers open <http://127.0.0.1:8002/>. Keep the windows open while you use the site; press **Ctrl+C** to stop the servers.

| Address | What it is |
| --- | --- |
| <http://127.0.0.1:8002/> | **The redesigned site** (homepage with the factory video, land search with filters and map, lot pages; French, English, Arabic) |
| <http://127.0.0.1:8001/> | The recovered GIS map ("Réserver un terrain") |
| <http://127.0.0.1:8000/> | The captured institutional site (document, agency, news and contact links in the redesign open here) |

The ports are fixed because the pages link to each other: keep 8000, 8001 and 8002 free.

### Optional: isolated Python environment

To keep the dependencies out of your system Python (the launchers use `.venv` automatically when it exists):

```text
# Windows
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install --require-hashes -r requirements-hashed.txt

# macOS / Linux
python3 -m venv .venv
.venv/bin/python -m pip install --require-hashes -r requirements-hashed.txt
```

### Starting the servers by hand

From the project folder, in three terminals (`py -3.12` on Windows, `python3` elsewhere):

```text
python3 redesign/server.py --port 8002
python3 gis/server.py --port 8001
python3 mirror.py serve --port 8000
```

### Dalila chat bubble

The redesigned site shows the Dalila assistant bubble (`redesign/public/dalila-bulle.js` and `dalila-bulle.css`, no dependency). It talks to the Dalila backend (separate repository), whose address is set once in `redesign/public/index.html`:

```text
<meta name="dalila-api" content="http://127.0.0.1:8020/api/dalila">
```

`redesign/server.py` reads that origin and allows it in `connect-src`; nothing else is opened. Start the Dalila backend with `SITE_ORIGINES=http://127.0.0.1:8002` (and `DALILA_COOKIE_SECURISE=false` over plain HTTP). Without the backend, the bubble opens and shows a connection error on the first message; the rest of the site is unchanged. Visitors chat without an account (kept 30 days); promoters can create an account (e-mail and password) and find their conversations again.

### Homepage video

The homepage plays `redesign/public/animation/factory/` (150 frames for desktop and 150 for phones), extracted from the AI-generated source video `gemini_generated_video_bdadafa8.mp4` at the root of the repository. The frames are committed, so ffmpeg is not needed to run the site. To replace the video, see `docs/design/prompt-video-hero-usine.md`, then run:

```text
python3 tools/make_hero_frames.py new-video.mp4 --bounds 0 0.18 0.38 0.66 1 --mobile-focus 0.58
```

`--bounds` sets when the four stages (land, plan, construction, factory) start, as fractions of the video. If the frames folder is missing, the homepage falls back to a drawn illustration.

### Checking that everything works

```text
python3 -m unittest discover -s tests -p "test_*.py"   # catalog, server hardening, frame script
python3 test_replica.py                               # capture/replay engine and GIS server
python3 tools/check_local_health.py                    # with the servers running
node tests/test_redesign_browser.cjs                   # with the servers running; needs Chrome
```

The browser tests look for Chrome at its default Windows location; elsewhere set `AFI_CHROME` to the Chrome executable.

### Troubleshooting

- **"Address already in use" / a port is busy:** another program, or an earlier launch, is using 8000–8002. Close the old console windows (or stop the process) and start again.
- **`python` or `py` is not recognised:** reinstall Python with *Add python.exe to PATH* ticked, then open a new terminal.
- **Blank map or half-loaded page on Windows:** some antivirus web filters interfere with local HTTP on ports 8000–8005. The servers compress their responses to avoid this; if it persists, allow `127.0.0.1` in the antivirus web protection settings and reload.
- **Old content after an update:** hard-reload the page (Ctrl+F5 / Cmd+Shift+R).

## About this copy

The redesigned site is an unofficial read-only development version. Its catalog reads the local dated snapshot and is not an official live availability feed. Contact forms and submissions are not connected. Institutional document links open the local replay on port 8000. The interface translations and content require review by AFI.

The institutional portal initially shows an explicit coverage dashboard, **not an invented AFI homepage**. Its original HTML, CSS, documents and images could not be fetched from the execution environment used to prepare this archive. The original GIS frontend is included with adaptations documented in `gis/README.md`.

## Completing the public capture from an authorized connection

With permission from the website owner and subject to applicable robots rules, terms and content rights:

- Double-click `CAPTURE_WINDOWS.bat`. It runs a bounded sequential GET collector with at least 1 second between requests (default 1.5), checks robots.txt, follows links and sitemaps, captures linked assets and downloads, and records missing/blocked resources. It stops on HTTP 429. It does not submit forms or authenticate. It optionally collects the remaining GIS geometry and amenities for known zone IDs.
- Reload the local page after completion. The institutional manifest is loaded per request; restart the GIS server after GIS data collection because that server loads its snapshot at startup.
- Visit `http://127.0.0.1:8000/fr/page-daccueil/` for the French homepage **if it was captured**, and `http://127.0.0.1:8000/_coverage` for the inventory and failures count.
- `python mirror.py capture --limit 5000` increases the request-processing bound if the prior run has pending discoveries. Previously captured bodies are reused; `--refresh` explicitly re-fetches. The run is bounded and cannot guarantee discovery of orphan pages, dynamic routes or uncaptured assets. Do not use it to bypass access restrictions.
- To import a sanitized HAR of an institutional public page or flow, run `python mirror.py import-har path/to/capture.har`. Use a fresh logged-out browser profile and export with response content. Review the HAR for personal data before import. Only allowed-host public GET response bodies are imported; do not supply authenticated or private captures. Raw snapshots may still contain personal data if the original public response contains it: review and redact before sharing.
- `python collect_gis.py` collects only missing geometry and amenities for the 47 known IDs; `--refresh` is optional. It keeps only known non-personal geographic fields; it does not collect bulk map tiles, submit expressions of interest, or query undiscovered IDs.

## Project layout

```
AFI-/
  START_WINDOWS.bat         Windows launcher (three servers + browser)
  start.sh                  macOS / Linux launcher
  CAPTURE_WINDOWS.bat       authorised capture of the public institutional site
  local_http.py             shared hardening for the three servers
  mirror.py                 institutional capture and offline replay (port 8000)
  collect_gis.py            optional read-only GIS detail collector
  seeds.json                indexed public institutional page seeds
  requirements*.txt         pinned Python dependencies (with hashes)
  gemini_generated_video_bdadafa8.mp4   source video of the homepage hero
  redesign/                 redesigned site (port 8002): server, catalog API, public/ front end
  gis/                      recovered GIS frontend, local API and datasets (port 8001)
  institutional/store/      captured response bytes
  institutional/manifest.json
  tools/                    health check, dependency audit, make_hero_frames.py
  tests/                    unit and browser tests
  docs/                     audit, architecture and design documents
  test_replica.py
  COVERAGE.md
  TEST_RESULTS.txt
```

## Fidelity and safety decisions

- The local servers listen only on loopback, reject foreign `Host` headers (DNS-rebinding protection), never list directories and send a common set of security headers; see `local_http.py`. Local replay has no upstream HTTP fallback; uncaptured resources return a clearly marked 404. The crawler is a separate explicit action.
- The local copy is visibly marked unofficial, live forms are disabled, and POST requests are rejected. Third-party private services and authentication are not mirrored. External services are represented by a local unavailable page, except the captured GIS app. Some original JS-driven links may not work offline. CSP reduces external browser requests, but this is not a hardened security sandbox; use only trusted public captures and a separate browser profile.
- HTML/CSS resource URLs are rewritten for replay. JavaScript-generated resources, live WordPress AJAX, embedded videos/maps, third-party assets and some dynamic forms may require additional public captures and local implementations. No original private PHP code, database, administration interfaces, email delivery, authenticated CRM or recruitment backend is supplied.
- GIS data comes from a dated HAR snapshot, not a live official availability feed. The original `liste.php` frontend was not captured and is reconstructed. Only Enfidha 2 geometry and detailed amenities are included initially. Captured OSM tiles are retained for local demonstration; uncaptured tiles and satellite imagery are missing. No bulk tile collection is implemented. Respect map providers' terms and attribution.
- The public website's content, trademarks and assets retain their owners' rights. Do not deploy or represent this replica as an official AFI site. Obtain authorization before further collection or publication.

## Validation

`python test_replica.py` runs six local tests covering URL rewriting, CSS, HAR import/replay using a synthetic fixture, explicit missing routes, POST rejection, captured GIS routes and data consistency. All six passed in the build environment. Direct browser rendering remains unverified because Chromium blocked localhost navigation (ERR_BLOCKED_BY_ADMINISTRATOR). The live institutional collector and GIS detail collector were not tested against the real service because the build environment cannot reach it. A visual parity and full interaction audit must be completed against the originals after capture. See COVERAGE.md.

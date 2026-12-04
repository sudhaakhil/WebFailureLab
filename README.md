# WebFailure Lab

**An Interactive Web Reliability and Network Failure Simulation Platform**
B.Tech CSE Web Technology capstone project.

WebFailure Lab lets you run controlled experiments that show how a website behaves when the network is slow, when the server returns HTTP errors, when requests time out, or when the device goes offline. Every simulation is a **real HTTP request** from the browser (`fetch`) to a **real Flask endpoint** that returns the real status code. Results are stored in **SQLite**, and the dashboard and analytics are computed from those stored results.

---

## Features

| Page | What it does |
|---|---|
| Dashboard | Total / successful / failed simulations, average measured response time, success rate, recent activity, response-time chart and status distribution. All computed live from SQLite. |
| Simulation Lab | 13 scenarios (200, slow, 400, 401, 403, 404, 429, 500, 503, 504, client timeout, offline, intermittent). You can configure the delay, timeout, request count, retries and automatic retry. |
| Request Inspector | Method, URL, status, measured time, request and response headers, highlighted JSON body, timestamp, retry count, error details, and a copy button. |
| Performance Analytics | Latency per scenario (avg/min/max), success vs failure, status distribution, request timeline, scenario comparison table. |
| Recovery Lab | A naive client next to a resilient one, manual retry, exponential backoff, AbortController cancellation, and offline fallback from the cache. |
| AI Troubleshooter | Built-in rule-based explanations for every supported error (no key needed). Optional Gemini integration runs on the server. |
| History | Search, filter by status or scenario, view, delete, clear (with confirmation), CSV export, printable HTML report. |
| Learning Center | 10 concise topics for the presentation and viva. |

Also included: a dark/light theme, a responsive mobile layout, a Service Worker offline shell, and a clear separation between *simulated offline* and *actual connectivity loss*.

---

## Quick start (Windows)

Requires **Python 3.9+** ([python.org](https://www.python.org/downloads/), tick *"Add Python to PATH"* during install).

```powershell
cd WebFailureLab
pip install -r requirements.txt
python app.py
```

Open **http://127.0.0.1:5000** in Chrome, Edge or Firefox.

The SQLite database file `webfailurelab.db` is created automatically on first launch.

### Using a virtual environment (recommended)

```powershell
cd WebFailureLab
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

If PowerShell blocks activation, run once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

### VS Code

1. **File > Open Folder** and choose `WebFailureLab`.
2. Install the **Python** extension (Microsoft) if prompted.
3. `Ctrl+Shift+P` > **Python: Select Interpreter** > choose `.venv` (or your system Python).
4. Open a terminal (`` Ctrl+` ``) and run `pip install -r requirements.txt`, then `python app.py`.
5. `Ctrl+Click` the printed URL.

---

## Optional: Gemini AI

The app works fully **without** an API key; the troubleshooter then uses its built-in rules.

To enable Gemini:

```powershell
copy .env.example .env
```

Edit `.env` and set `GEMINI_API_KEY=your_key`. Restart `python app.py`.
The key is read only by the Flask server (`troubleshooter.py`) and is **never** sent to the browser. If the key is missing or the API call fails, the app automatically falls back to the built-in rules and says so on screen.

## Optional: offline charts

Charts use Chart.js from the jsDelivr CDN, and the Service Worker caches it after the first online visit. To run charts with no internet at all, download `chart.umd.min.js` (Chart.js 4.4.1) into `static/js/vendor/`. The page tries that local file first. Without Chart.js, every page still works and the numbers stay visible in the tables and cards.

---

## Running the tests

```powershell
python -m pytest -v
```

Last run: **56 passed** (see `docs/PROJECT_REPORT.md`, Testing section).

---

## Project structure

```
WebFailureLab/
├── app.py               Flask app: routes, validation, JSON responses, CSV/HTML export
├── database.py          SQLite schema, parameterized queries, stats & analytics aggregates
├── simulator.py         Scenario definitions, bounded delays, flaky recovery endpoint
├── troubleshooter.py    Rule-based knowledge base + optional Gemini call with fallback
├── requirements.txt
├── .env.example
├── templates/index.html Single-page UI shell (8 pages)
├── static/css/style.css Monochrome theme, dark/light, responsive
├── static/js/app.js     Routing, theme, API helper, dashboard, history, troubleshooter
├── static/js/simulator.js  Request engine (timeout, retry, backoff), Lab, Inspector, Recovery Lab
├── static/js/analytics.js  Chart.js charts from stored data
├── static/js/sw.js      Service Worker (served at /sw.js)
├── tests/test_app.py    56 automated backend tests
└── docs/                Report, architecture, API docs, viva questions, demo guide
```

## Safety limits

* Delay is limited to 10 s, a run to 20 requests and 5 retries, and the timeout to 0.5–15 s. These limits are enforced in both the browser and the server.
* Requests only go to this app's own `/api/` endpoints. Nothing is sent to external websites, except the optional Gemini call, which runs on the server.
* SQL is fully parameterized. Report HTML is auto-escaped. CSV export guards against spreadsheet formula injection.

## Troubleshooting

| Problem | Fix |
|---|---|
| `python` not recognised | Reinstall Python with "Add to PATH", or use `py app.py`. |
| Port 5000 busy | Close the other app, or change `port=5000` at the bottom of `app.py`. |
| Old UI after editing files | Hard refresh with `Ctrl+Shift+R`. The Service Worker is network-first, so a normal reload is usually enough. |
| Charts show "Chart library could not be loaded" | No internet on first visit. See *Optional: offline charts*. |

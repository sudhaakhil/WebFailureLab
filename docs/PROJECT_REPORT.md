# WebFailure Lab
## An Interactive Web Reliability and Network Failure Simulation Platform

**Course:** B.Tech Computer Science and Engineering, Web Technology (Compensatory Capstone Project)
**Technology:** HTML5, CSS3, Vanilla JavaScript, Fetch API, Service Workers, Chart.js, Python Flask, SQLite, optional Google Gemini API

---

## 1. Abstract

Modern web applications depend on networks and remote servers that fail in many ways: high latency, rate limiting, server errors, gateway timeouts and complete loss of connectivity. Students usually learn HTTP status codes as a list to memorise, without seeing how a real client experiences them or how a well-built client recovers. **WebFailure Lab** is an interactive platform that reproduces 13 failure scenarios in a controlled, local environment. A Flask backend returns genuine HTTP responses (200, 400, 401, 403, 404, 429, 500, 503, 504), artificial latency and random intermittent failures. A vanilla JavaScript client measures real response times with `performance.now()`, applies client-side timeouts with `AbortController`, and retries transient failures with bounded exponential backoff. All results are persisted in SQLite, and live dashboards, analytics charts and exports are computed from that data. A Recovery Lab places a naive client next to a resilient one. A Service Worker provides offline fallback. An AI Troubleshooter explains every failure through a built-in rule base, with optional server-side Gemini integration. The system is covered by 56 automated backend tests, all of which pass.

## 2. Introduction

The HTTP request-response cycle underpins every website. In production, that cycle is unreliable: mobile networks drop, servers become overloaded, APIs enforce rate limits, and proxies time out. How an application *handles* these conditions decides whether users see a helpful message and a quick recovery, or a frozen, blank screen.

Reliability engineering practices exist to handle these conditions: timeouts, retries with exponential backoff, graceful degradation, caching and offline-first design. They are rarely demonstrated in undergraduate web technology courses because reproducing failures safely is difficult. You cannot ethically send failing traffic to real websites, and real outages cannot be scheduled.

WebFailure Lab solves this by making failure a **controlled, observable, measurable experiment** that runs entirely on the student's own machine.

## 3. Problem Statement

1. Learners lack a safe environment in which to observe real HTTP failures and client behaviour.
2. Simulations are often faked in the UI, so they do not demonstrate genuine client-server communication, headers or timing.
3. The difference between a failing application with no error handling and one with proper recovery is hard to show side by side.
4. Simulated conditions (a configured delay) are often confused with measured performance (what the user experiences).

**Goal:** design and build a web application that generates real failures in a controlled local environment, measures their real impact, stores results persistently, and demonstrates and explains correct recovery techniques.

## 4. Project Objectives

* Implement Flask endpoints that return the real HTTP status codes 200, 400, 401, 403, 404, 429, 500, 503 and 504, plus slow, intermittent, client-timeout and offline scenarios.
* Let users configure delay, timeout, request count, retry attempts and automatic retry, all within safe bounds.
* Measure actual request duration with `performance.now()`, and display it apart from the simulated delay.
* Persist every result in SQLite, and compute dashboard statistics and analytics from stored data only.
* Provide a request inspector with headers, a formatted JSON body, timing, retries and error details.
* Demonstrate manual retry, automatic exponential backoff, AbortController cancellation, loading states, graceful error messages, offline fallback and recovery after temporary failure.
* Provide failure explanations that work without any API key, with optional Gemini AI kept server-side.
* Implement history search, filters, deletion, CSV export and printable reports.
* Provide educational content for viva preparation.
* Validate the system with automated tests.

## 5. Existing System

| Existing approach | Limitation |
|---|---|
| Textbook tables of status codes | Passive; there is no experience of the client-side impact. |
| Browser DevTools "Network throttling" | Simulates bandwidth only; cannot produce 429/503/504; no persistence or analytics. |
| Postman / curl | Show one response at a time; no UI recovery patterns, no retries, no offline mode, no aggregate statistics. |
| Public mock services (e.g. httpstat-style sites) | Depend on the internet and a third-party service; failure traffic goes to external servers; nothing is stored. |
| Chaos engineering tools (production) | Too complex and risky for a classroom; need cloud infrastructure. |

## 6. Proposed System

WebFailure Lab is a self-contained Flask + SQLite application with a single-page vanilla JavaScript frontend.

**Advantages over existing systems**

* **Real but controlled:** genuine HTTP status codes, headers and latency, generated only on `127.0.0.1`.
* **Measured versus simulated:** both values are recorded and labelled everywhere.
* **Persistent analytics:** every run is stored, and charts and statistics come from SQL aggregates.
* **Recovery patterns built in:** retry with backoff, cancellation, offline cache and graceful degradation, with a direct "naive vs resilient" comparison.
* **Explainable:** built-in troubleshooting for every supported error; AI is optional.
* **Zero-friction setup:** `pip install -r requirements.txt` then `python app.py`; no database server, Node.js or Docker.

## 7. System Architecture

See `ARCHITECTURE.md` for full diagrams.

```
Browser (HTML/CSS/JS) ──fetch/JSON──► Service Worker ──► Flask (app.py)
   app.js / simulator.js / analytics.js        │            ├─ simulator.py
   Chart.js charts                            Cache         ├─ troubleshooter.py ─(optional)─► Gemini
                                              Storage       └─ database.py ──► SQLite (simulations)
```

**Modules**

| Module | Responsibility |
|---|---|
| `app.py` | Flask application factory, REST routes, input validation, structured JSON responses, error handlers, CSV and HTML export |
| `simulator.py` | Scenario catalogue, bounded `clamp()`, `run_scenario()` that sleeps and returns a status/body/headers, flaky recovery endpoint |
| `database.py` | Schema creation on start-up, parameterized CRUD, statistics and analytics aggregates |
| `troubleshooter.py` | Rule-based knowledge base, example code, optional Gemini REST call with automatic fallback |
| `static/js/app.js` | Hash routing, theme, API helper, offline result queue, dashboard, history, troubleshooter UI |
| `static/js/simulator.js` | Request engine (timing, timeout, retry, backoff), Simulation Lab, Inspector, Recovery Lab |
| `static/js/analytics.js` | Chart.js rendering for the dashboard and analytics |
| `static/js/sw.js` | Service Worker: pre-cache, network-first and cache fallback, offline page |

## 8. Data Flow Diagram

**Level 0:** User ⇄ WebFailure Lab ⇄ SQLite (and optionally ⇄ Gemini).

**Level 1: simulation run**

```
[User] ─config─► (1.0 Validate input) ─► (2.0 Request engine) ─HTTP─► (3.0 Flask scenario)
                                               ▲   │ status, headers, body        │
                                 retry/backoff └───┘◄──────────────────────────────┘
                                               │ record (measured time, retries)
                                               ▼
                         (4.0 Display: log, table, inspector) ─► (5.0 Save results) ─► [D1 simulations]
                                                                                           │
                         (6.0 Statistics & analytics) ◄── SQL aggregates ◄─────────────────┘
                                   │
                                   ▼
                            [User: dashboard, charts, CSV, reports]
```

## 9. Database Design

**Table `simulations`**

| Column | Type | Constraint / meaning |
|---|---|---|
| id | INTEGER | Primary key, autoincrement |
| batch_id | TEXT | Groups requests from one run |
| scenario | TEXT | NOT NULL; validated against scenario catalogue; indexed |
| method | TEXT | NOT NULL, default GET |
| endpoint | TEXT | NOT NULL; must be a local `/api/` path |
| status_code | INTEGER | 0–599; 0 = no HTTP response; indexed |
| success | INTEGER | 0/1 |
| response_time_ms | REAL | Measured with `performance.now()` |
| configured_delay_ms | INTEGER | Simulated server delay, 0–10000 |
| timeout_ms | INTEGER | Client timeout used |
| retry_count | INTEGER | 0–5 |
| error_type | TEXT | `http_error`, `timeout`, `offline_simulated`, `offline_real`, `network_error`, `cancelled` |
| error_message | TEXT | Human-readable detail |
| request_headers | TEXT | JSON |
| response_headers | TEXT | JSON |
| response_body | TEXT | Raw body, at most 20,000 characters |
| created_at | TEXT | ISO-8601 timestamp; indexed |

**ER diagram**

```
 ┌──────────────┐ 1        N ┌────────────────────┐
 │  SCENARIO    │────────────│    SIMULATION      │
 │ (in code)    │  run as    │ id (PK)            │
 │ key (PK)     │            │ scenario (FK-like) │
 │ name, status │            │ status_code ...    │
 └──────────────┘            └────────────────────┘
```

Scenarios are fixed configuration held in `simulator.SCENARIOS`. The API enforces referential integrity by rejecting unknown scenario keys.

## 10. Software Requirements

| Category | Requirement |
|---|---|
| Operating system | Windows 10/11 (also works on Linux and macOS) |
| Language runtime | Python 3.9 or newer (tested on 3.12.10) |
| Python packages | Flask ≥ 3.0, python-dotenv ≥ 1.0, pytest ≥ 8.0 |
| Database | SQLite 3 (bundled with Python) |
| Browser | A recent Chrome, Edge or Firefox (Fetch, AbortController, Service Worker, Cache API) |
| Front-end library | Chart.js 4.4.1 (CDN, or a local copy in `static/js/vendor/`) |
| Editor | Visual Studio Code with the Python extension (recommended) |
| Optional | Google Gemini API key in `.env` |

**Hardware:** any machine able to run a modern browser; 4 GB RAM is sufficient.

## 11. Implementation Methodology

An incremental, iterative approach was followed:

1. **Requirement analysis:** listed the scenarios, the configuration options, the pages and the safety bounds.
2. **Backend first:** built the scenario engine (`simulator.py`) and the real status-code endpoints, then the SQLite layer with parameterized queries and aggregates, then validation and structured JSON responses in `app.py`.
3. **Automated tests:** wrote pytest tests for every endpoint and rule before building the UI, so the API contract was stable.
4. **Request engine:** one JavaScript function, `executeRequest`, used by every experiment. It does the following:
   * starts a `performance.now()` timer and an `AbortController` timeout;
   * classifies the outcome (`http_error`, `timeout`, `cancelled`, `network_error`, `offline_simulated`, `offline_real`);
   * retries only transient failures (429/503/504/timeout/network), at most N times, waiting `min(4000, 300·2^attempt) + jitter` ms, or longer if `Retry-After` asks for it.
5. **UI pages:** Dashboard, Lab, Inspector, Analytics, Recovery Lab, Troubleshooter, History and Learning Center, as one HTML document with hash routing.
6. **Offline support:** a Service Worker with a pre-cached shell, network-first strategies, an offline page and a cached demo dataset. Simulated offline is implemented as a JavaScript flag so that it stays distinct from real connectivity loss.
7. **Troubleshooter:** a rule base for all supported errors plus an optional Gemini call on the server with automatic fallback.
8. **Verification:** ran every scenario through the real UI in a browser, at desktop and mobile widths and in dark and light themes, fixed the issues found (see section 13), then re-ran the full test suite.

**Key algorithm: retry with exponential backoff**

```
attempt ← 0
loop
    result ← singleAttempt(url, timeout)          // measured with performance.now()
    if result.success or not autoRetry or attempt ≥ maxRetries or not transient(result):
        break
    wait ← min(4000, 300 × 2^attempt) + random(0..120)
    if Retry-After present: wait ← max(wait, min(3000, RetryAfter × 1000))
    sleep(wait)                                   // cancellable via AbortSignal
    attempt ← attempt + 1
return result with retry_count = attempt
```

## 12. Testing

### 12.1 Automated backend tests

Command: `python -m pytest -v` (file `tests/test_app.py`; each test uses a fresh temporary database).

**Actual result: 56 passed in 2.33 s** (Python 3.12.10, Flask 3, pytest 8, Windows 11).

| # | Test case | Input | Expected | Result |
|---|---|---|---|---|
| T1 | Index page | GET `/` | 200, contains title | Pass |
| T2 | Service Worker scope | GET `/sw.js` | 200, JavaScript, has fetch handler | Pass |
| T3 | Static assets | CSS and 3 JS files | 200 each | Pass |
| T4 | Health | GET `/api/health` | `healthy` | Pass |
| T5–T16 | Real status codes (12 scenarios) | GET `/api/simulate/<s>` | 200/400/401/403/404/429/500/503/504 | Pass |
| T17 | Special headers | 401, 429, 503 | `WWW-Authenticate`, `Retry-After` | Pass |
| T18 | Unknown scenario | `/api/simulate/x` | 404 JSON | Pass |
| T19 | Slow response | delay=400 | elapsed ≥ 0.39 s | Pass |
| T20 | Gateway timeout | delay=300 | waits, then 504 | Pass |
| T21 | Bounded delay | 999999, -5, "abc" | clamped to 10000 / 0 / 0 | Pass |
| T22 | Intermittent | rate 0 / 100 / 50 | all 200 / all 503 / only {200, 503} | Pass |
| T23 | Recovery after temporary failure | flaky fail=2 | 503, 503, 200 | Pass |
| T24 | Retry logic | flaky / 404 | 2 retries then 200 / 0 retries | Pass |
| T25 | Scenario list | GET `/api/scenarios` | 13 scenarios + limits | Pass |
| T26–T27 | Save and get, batch save | POST `/api/results` | 201, round-trip OK | Pass |
| T28–T32 | Validation | bad scenario, external URL, status 999, retries 50, non-numeric time | 422 | Pass |
| T33 | Non-JSON body | text/plain | 400 | Pass |
| T34 | Persistence | new app instance on same DB | data still present | Pass |
| T35 | Filters and search | 2xx/4xx/5xx/503/client/scenario/search/failed | correct counts | Pass |
| T36 | SQL injection | `' OR 1=1; DROP TABLE ...` | 200, no rows, table intact | Pass |
| T37 | Delete and clear | delete twice; clear without/with confirm | 200/404; 400/200 | Pass |
| T38 | Dashboard calculations | 4 known rows | total 4, success 2, avg 250, rate 50% | Pass |
| T39 | Empty statistics | no data | zeros, no division error | Pass |
| T40 | Analytics calculations | 3 known rows | avg 400, min 50, max 1000, per-scenario | Pass |
| T41 | CSV export | 2 rows | text/csv, header + 2 rows, formula guarded | Pass |
| T42 | HTML report | `<script>` in error | rendered, escaped, 404 for missing | Pass |
| T43 | Troubleshooter without key | 429 result | `source: rules`, all sections | Pass |
| T44–T51 | Rules for every error | 400…504 | title contains code | Pass |
| T52 | Client-side errors | timeout / offline | correct entries | Pass |
| T53 | Troubleshooter validation | `{}` / missing id | 400 / 404 | Pass |
| T54 | Gemini failure fallback | key set, call raises | `source: rules` + reason | Pass |
| T55 | API key secrecy | key in environment | not present in any response | Pass |
| T56 | Unknown API route | `/api/nothing-here` | 404 JSON | Pass |

### 12.2 Manual browser testing (performed)

All of the following were run in the browser against the live Flask server.

| Area | Test performed | Observed |
|---|---|---|
| Simulation Lab | Ran all 13 scenarios through the UI | Correct status per scenario; all saved to SQLite |
| Automatic retry | 503 with 2 retries | 3 attempts, 1000 ms waits (Retry-After honoured), retry_count = 2 |
| Client timeout | timeout 1000 ms | aborted at 1.01 s, recorded as `timeout` |
| Navigation | Clicked all 8 sidebar links | every page opened with the correct title |
| History | 5xx filter, "timeout" search, View, Troubleshoot, Delete with confirm dialog, CSV | all worked; count dropped 30 → 29 after delete |
| Recovery Lab | comparison, manual retry ×3, cancel at 1.5 s, backoff, offline fallback (online and simulated) | as described in section 13 |
| Inspector | opened a 429 record | all fields, headers and body shown; copy works |
| Troubleshooter | explained 503 without a key | built-in rules, fallback notice shown |
| Theme | toggled dark ↔ light | all pages and charts re-coloured |
| Responsive | 375 × 812 mobile viewport | off-canvas sidebar, no horizontal scroll |
| Service Worker | checked registration | page controlled by SW; catalog served from cache when simulated offline |

Not verified in this environment: actually disconnecting the machine's network adapter, and the live Gemini API call (no key was available; the fallback path is covered by test T54).

## 13. Results

Measurements below come from an actual run on the development machine (localhost):

| Scenario | Configured delay (simulated) | Measured latency | Outcome |
|---|---|---|---|
| Normal | 0 ms | ≈ 5 ms | 200 |
| Slow network | 1500 ms | 1.51 s | 200 |
| Gateway timeout | 500 ms | 506 ms | 504 |
| Client timeout (timeout 1000 ms) | 2500 ms | 1.01 s | aborted (`timeout`), retried once |
| Service unavailable, 2 retries | 0 ms | ≈ 5 ms per attempt, ≈ 2 s total | 503 after 3 attempts |
| Intermittent 50%, 8 requests, **no retry** | – | ≈ 6 ms | **2 / 8 succeeded** |
| Intermittent 50%, 8 requests, **3 retries** | – | ≈ 6 ms | **8 / 8 succeeded** (8 retries total) |

Recovery Lab observations:

* **Naive client:** `TypeError: Cannot read properties of undefined (reading 'items')`, leaving the widget broken.
* **Resilient client:** "Recovered after 2 retries (2.03 s total)", with the data shown.
* **Exponential backoff** (flaky endpoint, 3 failures): waits of 305 → 658 → 1283 ms, then success, 2.29 s total.
* **Cancellation:** an 8 s request was cancelled at 1.52 s and the UI stayed responsive.
* **Offline fallback:** with simulated offline on, the cached catalog was shown with a clear "request not sent" label.

**Findings**

1. Measured latency is always slightly above the simulated delay (≈ 5–10 ms on localhost), which confirms that the two must be reported separately.
2. Limited retries with backoff raised the success rate of a 50%-failing service from 25% to 100% in our run, at the cost of extra latency.
3. Checking `res.ok` and handling errors gracefully is the difference between a crash and a recoverable experience.

**Bugs found during verification and fixed**

* The offline scenario message wrongly said the global toggle was on. It now distinguishes the two cases.
* Chart.js failed to load without internet. A local-first loader with redraw on load was added, and the 404 handler now returns a real 404 for `/static/` paths so the fallback works.
* `Retry-After` on the recovery endpoint hid the exponential growth, so it was removed from that endpoint only.
* Viewing the same history record twice duplicated it in the Inspector list. Entries are now de-duplicated by id.
* History status badges were too wide on narrow screens. Labels were shortened and the action buttons kept on one row.

## 14. Limitations

* Everything runs on localhost, so real-world factors such as DNS, TLS, geographic distance, packet loss and bandwidth are not modelled; latency is introduced only as a server-side delay.
* The Flask development server is single-machine and not hardened for production.
* There is no user authentication; all users share one history.
* Charts need either internet access on the first visit or a local Chart.js copy.
* Gemini output quality depends on the external model and is not covered by deterministic tests.
* Each stored row holds only the final attempt; individual attempts are shown live but not stored.

## 15. Future Enhancements

* Circuit breaker pattern (open, half-open, closed) visualisation.
* Bandwidth throttling and packet-loss simulation through a local proxy.
* WebSocket, Server-Sent Events and streaming failure scenarios.
* Storing per-attempt timelines and comparing two runs side by side.
* User accounts and per-user history.
* An idempotency-key demo for safe POST retries.
* Deployment with a production WSGI server (Waitress) and HTTPS.
* PDF report generation and scheduled automated experiments.

## 16. Conclusion

WebFailure Lab turns abstract reliability concepts into experiments that are observable, measurable and repeatable. It shows real client-server communication through Flask endpoints that return genuine status codes, a JavaScript engine that measures true latency and applies timeouts, bounded retries and exponential backoff, persistent SQLite storage feeding live analytics, and practical recovery techniques including cancellation, offline caching and graceful degradation. The side-by-side naive and resilient clients, together with the measured intermittent-failure results, show clearly that error handling is an essential part of web engineering. The project meets its objectives, runs with two commands on Windows, works without any API key, and is backed by 56 passing automated tests.

## 17. References

1. Fielding, R. et al. *RFC 9110: HTTP Semantics*, IETF, 2022.
2. MDN Web Docs: Fetch API, AbortController, Service Worker API, Cache API, `performance.now()`.
3. Flask documentation, Pallets Projects.
4. SQLite documentation, sqlite.org.
5. Chart.js documentation, chartjs.org.
6. Google Cloud: "Retry strategy: exponential backoff with jitter".
7. Google Gemini API documentation, ai.google.dev.

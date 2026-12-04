# System Architecture

## 1. High-level architecture

WebFailure Lab is a three-tier client-server application. The browser is the presentation tier, Flask is the application tier, and SQLite is the data tier. A Service Worker sits between the browser and the network.

```
┌──────────────────────────── BROWSER (Client tier) ────────────────────────────┐
│                                                                               │
│  index.html  +  style.css                                                     │
│  ┌──────────────┐  ┌────────────────────┐  ┌──────────────┐                   │
│  │  app.js      │  │  simulator.js      │  │ analytics.js │                   │
│  │  routing     │  │  Request engine:   │  │ Chart.js     │                   │
│  │  theme       │  │   performance.now  │  │ charts from  │                   │
│  │  dashboard   │  │   AbortController  │  │ /api/stats & │                   │
│  │  history     │  │   retry + backoff  │  │ /api/analytics│                  │
│  │  troubleshoot│  │  Lab / Inspector / │  └──────────────┘                   │
│  └──────┬───────┘  │  Recovery Lab      │                                     │
│         │          └─────────┬──────────┘                                     │
│         │   fetch() + JSON   │                                                │
│  ┌──────▼────────────────────▼──────────┐   Cache Storage                     │
│  │        Service Worker (sw.js)        │◄──► wfl-v1-shell / wfl-data-v1      │
│  │  app shell: network-first + cache    │                                     │
│  │  /api/simulate/*: NOT intercepted    │                                     │
│  └──────────────────┬───────────────────┘                                     │
└─────────────────────┼─────────────────────────────────────────────────────────┘
                      │ HTTP (127.0.0.1:5000)
┌─────────────────────▼──────────── FLASK (Application tier) ───────────────────┐
│  app.py  ── routes, validation, structured JSON, error handlers               │
│     ├── simulator.py      scenario → real status code, bounded time.sleep()   │
│     ├── troubleshooter.py rules knowledge base ──(optional)──► Gemini REST API │
│     └── database.py       parameterized SQL, aggregates                       │
└─────────────────────┬─────────────────────────────────────────────────────────┘
                      │ sqlite3
┌─────────────────────▼──────────── SQLite (Data tier) ─────────────────────────┐
│  webfailurelab.db  →  table: simulations                                      │
└───────────────────────────────────────────────────────────────────────────────┘
```

```mermaid
flowchart LR
  U[User] --> UI[Browser UI<br/>HTML/CSS/JS]
  UI -- fetch JSON --> SW[Service Worker]
  SW -- pass-through --> F[Flask app.py]
  SW <--> C[(Cache Storage)]
  F --> S[simulator.py]
  F --> T[troubleshooter.py]
  T -. optional .-> G[Gemini API]
  F --> D[database.py]
  D --> DB[(SQLite)]
```

## 2. Data flow diagram

### Level 0 (context)

```
            configure + run            simulation requests / results
  ┌──────┐ ─────────────────► ┌──────────────────┐ ◄──────────────────►  ┌────────┐
  │ User │                    │  WebFailure Lab  │                       │ SQLite │
  └──────┘ ◄───────────────── └──────────────────┘ ── optional prompt ─► ┌────────┐
            charts, inspector,                                           │ Gemini │
            explanations, CSV                                            └────────┘
```

### Level 1 (one simulation run)

```
 1. User picks scenario + config ──► 2. Validate inputs (JS)
                                          │
 3. Request engine: t0 = performance.now()
    fetch(/api/simulate/<scenario>?delay=..) with AbortController timer
                                          │
 4. Flask: validate, clamp delay, sleep(delay), return status + headers + JSON
                                          │
 5. Engine: t1 = performance.now(); measured = t1 - t0
    transient? (429/503/504/timeout/network) and retries left → backoff → step 3
                                          │
 6. Record → live log, results table, Inspector (in memory)
                                          │
 7. POST /api/results (batch) ──► validate_result() ──► INSERT (parameterized)
       (server unreachable → queue in localStorage, sync on 'online')
                                          │
 8. Dashboard / Analytics: GET /api/stats, /api/analytics ──► SQL aggregates ──► Chart.js
```

## 3. Database schema and ER diagram

There is one entity, `SIMULATION`. Each row is one logical request: the final attempt, plus a count of the retries before it. Requests from the same run share a `batch_id`.

```
┌──────────────────────────── simulations ─────────────────────────────┐
│ PK  id                   INTEGER  AUTOINCREMENT                      │
│     batch_id             TEXT     groups requests of one run         │
│     scenario             TEXT     NOT NULL  (indexed)                │
│     method               TEXT     NOT NULL  default 'GET'            │
│     endpoint             TEXT     NOT NULL  local /api/ path only    │
│     status_code          INTEGER  0 = no HTTP response  (indexed)    │
│     success              INTEGER  0/1                                │
│     response_time_ms     REAL     MEASURED by performance.now()      │
│     configured_delay_ms  INTEGER  SIMULATED server delay             │
│     timeout_ms           INTEGER  client timeout used                │
│     retry_count          INTEGER  0..5                               │
│     error_type           TEXT     http_error | timeout | offline_... │
│     error_message        TEXT                                        │
│     request_headers      TEXT     JSON                               │
│     response_headers     TEXT     JSON                               │
│     response_body        TEXT     raw body (max 20 000 chars)        │
│     created_at           TEXT     ISO-8601 local time (indexed)      │
└──────────────────────────────────────────────────────────────────────┘
```

```mermaid
erDiagram
  SIMULATION {
    int id PK
    text batch_id
    text scenario
    text method
    text endpoint
    int status_code
    int success
    real response_time_ms
    int configured_delay_ms
    int timeout_ms
    int retry_count
    text error_type
    text error_message
    text request_headers
    text response_headers
    text response_body
    text created_at
  }
  SCENARIO ||--o{ SIMULATION : "is run as"
  SCENARIO {
    text key PK
    text name
    int status
    text kind
    bool transient
  }
```

`SCENARIO` is defined in code (`simulator.SCENARIOS`), not in a table, because it is static configuration. The relationship goes through `simulations.scenario`, which the API validates against that dictionary.

## 4. Key design decisions

| Decision | Reason |
|---|---|
| Simulations are real HTTP responses | Demonstrates genuine client-server behaviour (status line, headers, timing) instead of faked UI states. |
| Measured time is separate from simulated delay | Shows that the network and processing add overhead on top of the configured delay. Both are stored. |
| Retry only 429/503/504/timeout/network | These failures are transient. 4xx errors are deterministic and 500 may come from a non-idempotent bug. |
| Exponential backoff with jitter, honours Retry-After | The industry-standard way to avoid overloading a struggling server. |
| Simulated offline lives in JavaScript only | The real network and Service Worker keep working, so simulated and real loss stay clearly separate. |
| Service Worker does not intercept `/api/simulate` | A cached answer would hide the very failures we want to observe. |
| Gemini call runs on the server | Keeps the API key secret; the browser only ever talks to Flask. |
| SQLite + Flask, no build step | Two commands to run on any Windows machine; easy to explain in a viva. |

# API Documentation

Base URL: `http://127.0.0.1:5000`

Application endpoints return a structured JSON envelope:

```json
{ "success": true,  "data": { ... } }
{ "success": false, "error": { "message": "...", "status": 400, "details": { ... } } }
```

The simulation endpoints (`/api/simulate/*`, `/api/recovery/flaky`) are the exception. They return the scenario body directly, with the **real HTTP status code**, exactly as a production API would.

---

## Simulation

### `GET|POST /api/simulate/<scenario>`

Executes a scenario and returns the matching status code.

| Query param | Type | Default | Bounds | Meaning |
|---|---|---|---|---|
| `delay` | int (ms) | 0 | 0–10000 | Artificial server delay (`time.sleep`) |
| `failure_rate` | int (%) | 50 | 0–100 | Only for `intermittent` |

| Scenario key | Status | Extra headers |
|---|---|---|
| `normal` | 200 | |
| `slow` | 200 (after delay) | |
| `bad_request` | 400 | |
| `unauthorized` | 401 | `WWW-Authenticate: Bearer realm="webfailurelab"` |
| `forbidden` | 403 | |
| `not_found` | 404 | |
| `rate_limit` | 429 | `Retry-After: 1` |
| `server_error` | 500 | |
| `unavailable` | 503 | `Retry-After: 1` |
| `gateway_timeout` | 504 (after delay) | |
| `client_timeout` | 200 (after a delay longer than the client timeout; the browser aborts first) | |
| `offline` | 200 (the browser never sends it while offline is simulated) | |
| `intermittent` | 200 or 503 at random | `Retry-After` on 503 |

All responses include `Cache-Control: no-store`, `X-Simulated-Scenario` and `X-Simulated-Delay-Ms`.

Example `GET /api/simulate/unavailable` → **503**

```json
{
  "ok": false, "status": 503, "status_text": "Service Unavailable",
  "scenario": "unavailable", "scenario_name": "Service unavailable",
  "message": "Service Unavailable - the server is temporarily overloaded.",
  "simulated_delay_ms": 0, "server_time": "2026-11-28T12:42:27",
  "error": { "code": 503, "type": "SERVICE_UNAVAILABLE" }
}
```

Unknown scenario → `404` with the envelope and a list of available keys.

### `GET /api/scenarios`
Lists all 13 scenarios and the server limits (`max_delay_ms`, `max_requests`, `max_retries`, `min_timeout_ms`, `max_timeout_ms`).

### `GET /api/recovery/flaky?session=<id>&fail=<n>`
Returns `503` for the first `n` calls of a session (n is 0–5, default 2), then `200`. Used to demonstrate recovery after a temporary failure. It sends no `Retry-After`, so the client's pure exponential backoff is visible.

### `GET /api/demo/catalog`
A small product list. The Service Worker caches it network-first, for the offline-fallback demo.

### `GET /api/health`
`{"status":"healthy","time":"...","gemini_configured":false}`

---

## Results / history

### `POST /api/results`
Saves one result object, or an array of 1–50. Returns `201 {"data":{"ids":[...]}}`.

| Field | Rule |
|---|---|
| `scenario` | must be a known scenario key |
| `endpoint` | must start with `/api/` (local only) |
| `method` | GET/POST/PUT/DELETE/PATCH |
| `status_code` | 0–599 (0 = no HTTP response) |
| `response_time_ms` | 0–600000 |
| `configured_delay_ms` | 0–10000 |
| `retry_count` | 0–5 |
| `request_headers`, `response_headers` | objects |
| `response_body` | string (truncated to 20000) |
| `error_type`, `error_message`, `batch_id`, `success`, `timeout_ms`, `created_at` | optional |

Validation failure → `422` with `details.errors`. Body that is not JSON → `400`.

### `GET /api/results`
| Param | Example | Meaning |
|---|---|---|
| `search` | `timeout` | matches scenario, endpoint, error message, status |
| `status` | `503`, `4xx`, `5xx`, `2xx`, `client` | status filter (`client` = code 0) |
| `scenario` | `rate_limit` | exact scenario |
| `failed` | `1` | failures only |
| `limit`, `offset` | `200`, `0` | paging (limit is 1–1000) |

Response: `{"success":true,"data":[...],"total":N,"count":n}`

### `GET /api/results/<id>` → one record, or `404`
### `DELETE /api/results/<id>` → `{"deleted":id}`, or `404`
### `DELETE /api/results?confirm=true` → `{"deleted":count}` (without `confirm=true` → `400`)
### `GET /api/results/<id>/report` → printable HTML report (auto-escaped), including troubleshooting for failures

---

## Statistics

### `GET /api/stats` (Dashboard)
```json
{ "total": 30, "successful": 14, "failed": 16, "avg_response_ms": 105.3, "success_rate": 46.67,
  "status_distribution": [{"status_code": 200, "count": 14}, ...],
  "recent": [ ...10 latest records... ],
  "response_series": [ ...last 50: id, scenario, status_code, success, response_time_ms, created_at ] }
```

### `GET /api/analytics`
```json
{ "latency": {"avg_ms": 105.3, "min_ms": 0, "max_ms": 1510.2},
  "success_vs_failure": {"successful": 14, "failed": 16},
  "per_scenario": [{"scenario":"slow","count":1,"successful":1,"avg_ms":1510.2,"min_ms":...,"max_ms":...,
                    "avg_configured_delay_ms":1500,"total_retries":0}, ...],
  "status_distribution": [...], "timeline": [...last 200...], "total": 30 }
```

---

## Troubleshooter

### `GET /api/troubleshoot/status` → `{"gemini_configured": false}`

### `POST /api/troubleshoot`
Body: `{"result_id": 12, "use_ai": true}` **or** `{"status_code": 503}` **or** `{"status_code": 0, "error_type": "timeout"}`

```json
{ "title": "503 Service Unavailable", "explanation": "...",
  "causes": [...], "solutions": [...], "prevention": [...],
  "example_code": "// Resilient fetch ...", "retryable": true,
  "source": "rules", "fallback_reason": "No GEMINI_API_KEY configured; using built-in rules." }
```
`source` is `"gemini"` when the AI answered, otherwise `"rules"`.

---

## Export

### `GET /api/export/csv`
Downloads `webfailurelab_history_YYYYMMDD_HHMMSS.csv` with columns:
`id, created_at, scenario, method, endpoint, status_code, success, response_time_ms, configured_delay_ms, timeout_ms, retry_count, error_type, error_message, batch_id`

---

## Pages

| Path | Purpose |
|---|---|
| `/` | Single-page UI (routes via `#dashboard`, `#lab`, ...) |
| `/sw.js` | Service Worker served from the root so its scope covers the whole site |
| `/static/...` | CSS / JS |

"""
simulator.py - Server-side failure scenarios.

Each scenario maps to a REAL HTTP response produced by Flask.
Nothing here contacts external websites: all traffic stays on
127.0.0.1 inside the application's own controlled environment.
"""
import random
import threading
import time

MAX_DELAY_MS = 10_000       # upper bound for artificial delay
MAX_REQUESTS = 20           # max requests per simulation run
MAX_RETRIES = 5             # max retry attempts
MIN_TIMEOUT_MS = 500
MAX_TIMEOUT_MS = 15_000

# kind:
#   "server" -> Flask returns the status code itself
#   "client" -> the failure happens in the browser (timeout / offline)
SCENARIOS = {
    "normal":       {"name": "Normal connection",      "status": 200, "kind": "server", "transient": False,
                     "description": "Healthy request. Server responds immediately with HTTP 200."},
    "slow":         {"name": "Slow network",           "status": 200, "kind": "server", "transient": False,
                     "description": "Server waits for the configured delay, then responds with HTTP 200."},
    "bad_request":  {"name": "Bad request",            "status": 400, "kind": "server", "transient": False,
                     "description": "Server rejects malformed input with HTTP 400."},
    "unauthorized": {"name": "Unauthorized",           "status": 401, "kind": "server", "transient": False,
                     "description": "Missing or invalid credentials. HTTP 401 with WWW-Authenticate header."},
    "forbidden":    {"name": "Forbidden",              "status": 403, "kind": "server", "transient": False,
                     "description": "Authenticated but not permitted. HTTP 403."},
    "not_found":    {"name": "Not found",              "status": 404, "kind": "server", "transient": False,
                     "description": "Requested resource does not exist. HTTP 404."},
    "rate_limit":   {"name": "Rate limit exceeded",    "status": 429, "kind": "server", "transient": True,
                     "description": "Too many requests. HTTP 429 with Retry-After header."},
    "server_error": {"name": "Internal server error",  "status": 500, "kind": "server", "transient": False,
                     "description": "Unhandled server-side exception. HTTP 500."},
    "unavailable":  {"name": "Service unavailable",    "status": 503, "kind": "server", "transient": True,
                     "description": "Server overloaded or in maintenance. HTTP 503 with Retry-After."},
    "gateway_timeout": {"name": "Gateway timeout",     "status": 504, "kind": "server", "transient": True,
                     "description": "Upstream did not answer in time. Server waits for the delay then returns HTTP 504."},
    "client_timeout": {"name": "Client-side timeout",  "status": 0,   "kind": "client", "transient": True,
                     "description": "Server is slower than the client timeout; the browser aborts with AbortController."},
    "offline":      {"name": "Offline connectivity",   "status": 0,   "kind": "client", "transient": True,
                     "description": "Simulated offline mode: the request is never sent; cached data is used as fallback."},
    "intermittent": {"name": "Random intermittent failure", "status": None, "kind": "server", "transient": True,
                     "description": "Randomly returns HTTP 200 or HTTP 503 based on the configured failure rate."},
}

MESSAGES = {
    200: "OK - request processed successfully.",
    400: "Bad Request - the 'id' parameter must be a positive integer.",
    401: "Unauthorized - a valid bearer token is required.",
    403: "Forbidden - your role does not have access to this resource.",
    404: "Not Found - the requested resource /api/items/9999 does not exist.",
    429: "Too Many Requests - rate limit of 10 requests/minute exceeded.",
    500: "Internal Server Error - unexpected exception while processing the request.",
    503: "Service Unavailable - the server is temporarily overloaded.",
    504: "Gateway Timeout - the upstream service did not respond in time.",
}

STATUS_TEXT = {
    0: "No response", 200: "OK", 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden",
    404: "Not Found", 429: "Too Many Requests", 500: "Internal Server Error",
    503: "Service Unavailable", 504: "Gateway Timeout",
}


def clamp(value, low, high, default):
    """Parse an int and keep it inside [low, high]."""
    try:
        value = int(float(value))
    except (TypeError, ValueError):
        return default
    return max(low, min(high, value))


def run_scenario(scenario_key, delay_ms=0, failure_rate=50):
    """
    Execute a server-side scenario.
    Returns (status_code, body_dict, extra_headers_dict).
    Blocks for the configured (bounded) delay to imitate latency.
    """
    if scenario_key not in SCENARIOS:
        raise KeyError(scenario_key)
    meta = SCENARIOS[scenario_key]
    delay_ms = clamp(delay_ms, 0, MAX_DELAY_MS, 0)

    # Artificial latency (the condition being simulated).
    if delay_ms:
        time.sleep(delay_ms / 1000.0)

    if scenario_key == "intermittent":
        failure_rate = clamp(failure_rate, 0, 100, 50)
        status = 503 if random.randint(1, 100) <= failure_rate else 200
    elif meta["kind"] == "client":
        # Client-side scenarios still hit the server (e.g. timeout uses a slow
        # response); the server itself answers 200 if the client waits long enough.
        status = 200
    else:
        status = meta["status"]

    headers = {"X-Simulated-Scenario": scenario_key, "X-Simulated-Delay-Ms": str(delay_ms)}
    if status == 401:
        headers["WWW-Authenticate"] = 'Bearer realm="webfailurelab"'
    if status in (429, 503):
        headers["Retry-After"] = "1"

    body = {
        "ok": 200 <= status < 300,
        "status": status,
        "status_text": STATUS_TEXT.get(status, ""),
        "scenario": scenario_key,
        "scenario_name": meta["name"],
        "message": MESSAGES.get(status, ""),
        "simulated_delay_ms": delay_ms,
        "server_time": time.strftime("%Y-%m-%dT%H:%M:%S"),
    }
    if body["ok"]:
        body["data"] = {"items": [{"id": i, "name": f"Item {i}"} for i in range(1, 4)]}
    else:
        body["error"] = {"code": status, "type": STATUS_TEXT.get(status, "Error").upper().replace(" ", "_")}
    return status, body, headers


# ---------------- Recovery Lab: "flaky" endpoint ----------------
# Fails the first N calls for a given session id, then succeeds.
# Used to demonstrate recovery after a temporary failure.
_flaky_lock = threading.Lock()
_flaky_counts = {}
_FLAKY_MAX_SESSIONS = 500


def flaky_call(session_id, fail_times=2):
    fail_times = clamp(fail_times, 0, 5, 2)
    session_id = str(session_id)[:64]
    with _flaky_lock:
        if len(_flaky_counts) > _FLAKY_MAX_SESSIONS:
            _flaky_counts.clear()          # bounded memory usage
        count = _flaky_counts.get(session_id, 0) + 1
        _flaky_counts[session_id] = count
    if count <= fail_times:
        return 503, {"ok": False, "attempt": count, "message": f"Temporary failure {count}/{fail_times}"}
    return 200, {"ok": True, "attempt": count,
                 "message": "Recovered - service is healthy again.",
                 "data": {"items": [{"id": 1, "name": "Order #1042"}, {"id": 2, "name": "Order #1043"}]}}

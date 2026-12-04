"""
troubleshooter.py - Explains failed requests.

1. Built-in rule-based knowledge base (always available, no API key).
2. Optional Google Gemini integration. The key is read on the SERVER from
   the .env file (GEMINI_API_KEY) and is never sent to the browser.
   If the key is missing or the call fails, we fall back to the rules.
"""
import json
import os
import re
import urllib.error
import urllib.request

RULES = {
    400: {
        "title": "400 Bad Request",
        "explanation": "The server could not process the request because the client sent invalid or malformed data.",
        "causes": ["Missing or wrongly typed query/body parameters", "Malformed JSON in the request body",
                   "Wrong Content-Type header", "Client-side validation was skipped"],
        "solutions": ["Validate inputs on the client before sending", "Read the error body to see which field failed",
                      "Ensure JSON.stringify() is used and Content-Type is application/json"],
        "prevention": ["Share a schema between client and server", "Add form validation with clear messages",
                       "Never retry a 400 automatically - the same request will fail again"],
    },
    401: {
        "title": "401 Unauthorized",
        "explanation": "The request lacks valid authentication credentials for the target resource.",
        "causes": ["Missing Authorization header", "Expired or revoked token", "User logged out in another tab"],
        "solutions": ["Refresh the access token and repeat the request once", "Redirect the user to the login page",
                      "Check the WWW-Authenticate response header for the expected scheme"],
        "prevention": ["Refresh tokens shortly before expiry", "Centralise auth handling in one fetch wrapper"],
    },
    403: {
        "title": "403 Forbidden",
        "explanation": "The server understood who the user is, but the user is not allowed to perform this action.",
        "causes": ["Insufficient role or permissions", "Resource owned by another user", "IP or CORS policy restriction"],
        "solutions": ["Show a clear 'no access' message instead of a blank screen",
                      "Hide actions the user cannot perform", "Request the needed permission from an administrator"],
        "prevention": ["Apply role-based access control consistently on server and UI", "Do not retry - re-sending will not help"],
    },
    404: {
        "title": "404 Not Found",
        "explanation": "The server cannot find the requested resource.",
        "causes": ["Typo in the URL or route", "Resource was deleted", "API version or base URL changed"],
        "solutions": ["Verify the endpoint path and parameters", "Show a friendly 'not found' page with navigation",
                      "Remove stale links pointing to deleted resources"],
        "prevention": ["Keep API routes documented and versioned", "Use constants for endpoint URLs"],
    },
    429: {
        "title": "429 Too Many Requests",
        "explanation": "The client has sent too many requests in a given time window and is being rate limited.",
        "causes": ["Request loops or duplicate submissions", "Polling too frequently", "Many users sharing one API key"],
        "solutions": ["Honour the Retry-After header before retrying", "Retry with exponential backoff and jitter",
                      "Debounce user actions such as search-as-you-type"],
        "prevention": ["Cache responses", "Batch requests", "Disable buttons while a request is in flight"],
    },
    500: {
        "title": "500 Internal Server Error",
        "explanation": "The server hit an unexpected condition (usually an unhandled exception) and could not complete the request.",
        "causes": ["Bug or unhandled exception in server code", "Database query failure", "Misconfiguration after deployment"],
        "solutions": ["Check server logs for the stack trace", "Show a graceful error message with a retry option",
                      "Report the error to monitoring with a request id"],
        "prevention": ["Add try/except blocks and input validation on the server", "Write automated tests",
                       "Retry 500 only for idempotent requests and only a limited number of times"],
    },
    503: {
        "title": "503 Service Unavailable",
        "explanation": "The server is temporarily unable to handle the request, typically due to overload or maintenance.",
        "causes": ["Traffic spike overloading the server", "Planned maintenance", "Dependency (database, cache) down"],
        "solutions": ["Retry automatically with exponential backoff", "Respect the Retry-After header",
                      "Serve cached data while the service recovers"],
        "prevention": ["Auto-scaling and load balancing", "Health checks and circuit breakers", "Offline-first caching"],
    },
    504: {
        "title": "504 Gateway Timeout",
        "explanation": "A gateway or proxy did not receive a timely response from the upstream server.",
        "causes": ["Slow database query or upstream API", "Network congestion between services", "Proxy timeout set too low"],
        "solutions": ["Retry with backoff (the condition is usually temporary)", "Show a loading state and allow cancellation",
                      "Optimise the slow upstream operation"],
        "prevention": ["Set sensible timeouts at every layer", "Move long tasks to background jobs", "Add caching"],
    },
    "timeout": {
        "title": "Client-side request timeout",
        "explanation": "The browser stopped waiting because the server did not respond within the configured client timeout. The request was aborted with AbortController.",
        "causes": ["Slow network or high latency", "Server processing takes longer than the timeout", "Timeout configured too low"],
        "solutions": ["Retry with exponential backoff", "Increase the timeout for genuinely slow operations",
                      "Let the user cancel and retry manually"],
        "prevention": ["Measure real latency and choose timeouts from data", "Show progress indicators",
                       "Paginate or stream large responses"],
    },
    "offline": {
        "title": "Offline / no connectivity",
        "explanation": "The request could not be sent because the device has no network connection (real or simulated).",
        "causes": ["Wi-Fi or mobile data disconnected", "Airplane mode", "Simulated offline mode enabled in WebFailure Lab"],
        "solutions": ["Detect offline state with navigator.onLine and online/offline events",
                      "Serve cached data via a Service Worker", "Queue writes and sync when back online"],
        "prevention": ["Design offline-first with the Cache API", "Show a clear offline banner"],
    },
    "network": {
        "title": "Network error",
        "explanation": "fetch() rejected before any HTTP response was received (DNS failure, refused connection or CORS block).",
        "causes": ["Server not running", "Connection refused or reset", "CORS policy blocked the response"],
        "solutions": ["Confirm the server is running and reachable", "Retry transient network errors with backoff",
                      "Check the browser console for CORS messages"],
        "prevention": ["Health-check endpoints", "Graceful degradation with cached content"],
    },
}

EXAMPLE_CODE = """// Resilient fetch: timeout + limited retries with exponential backoff
const TRANSIENT = [429, 503, 504];

async function resilientFetch(url, { timeoutMs = 5000, retries = 3 } = {}) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) return await res.json();
      if (!TRANSIENT.includes(res.status) || attempt === retries) {
        throw new Error(`HTTP ${res.status}`);   // do not retry 4xx errors
      }
    } catch (err) {
      clearTimeout(timer);
      if (attempt === retries) throw err;       // give up after the last attempt
    }
    const backoff = Math.min(4000, 300 * 2 ** attempt) + Math.random() * 100;
    await new Promise(r => setTimeout(r, backoff));
  }
}

resilientFetch('/api/data')
  .then(render)
  .catch(err => showError('Service is unavailable. Please try again.', err));"""


def rule_key(status_code, error_type=None):
    """Pick the knowledge-base entry for a failure."""
    if status_code in RULES:
        return status_code
    if error_type:
        et = error_type.lower()
        if "timeout" in et:
            return "timeout"
        if "offline" in et:
            return "offline"
    return "network"


def rule_based(status_code, error_type=None):
    key = rule_key(status_code, error_type)
    entry = dict(RULES[key])
    entry["example_code"] = EXAMPLE_CODE
    entry["retryable"] = key in (429, 503, 504, "timeout", "offline", "network")
    return entry


def gemini_configured():
    return bool(os.environ.get("GEMINI_API_KEY", "").strip())


def _ask_gemini(result):
    """Call the Gemini REST API. Raises on any problem so the caller can fall back."""
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        raise RuntimeError("GEMINI_API_KEY not set")
    model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").strip()
    prompt = (
        "You are a web reliability engineer. A simulated HTTP request failed in a teaching lab.\n"
        f"Scenario: {result.get('scenario')}\nStatus code: {result.get('status_code')}\n"
        f"Error type: {result.get('error_type')}\nError message: {result.get('error_message')}\n"
        f"Response time: {result.get('response_time_ms')} ms, retries: {result.get('retry_count')}\n\n"
        "Reply ONLY with JSON having keys: title (string), explanation (string), causes (array of strings), "
        "solutions (array of strings), prevention (array of strings), example_code (short JavaScript string)."
    )
    payload = json.dumps({"contents": [{"parts": [{"text": prompt}]}]}).encode("utf-8")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    req = urllib.request.Request(url, data=payload, method="POST",
                                 headers={"Content-Type": "application/json", "x-goog-api-key": key})
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    text = data["candidates"][0]["content"]["parts"][0]["text"]
    match = re.search(r"\{.*\}", text, re.S)          # strip ``` fences if present
    parsed = json.loads(match.group(0) if match else text)
    for field in ("title", "explanation", "causes", "solutions", "prevention"):
        if field not in parsed:
            raise ValueError(f"Gemini response missing '{field}'")
    parsed.setdefault("example_code", EXAMPLE_CODE)
    return parsed


def troubleshoot(result, use_ai=True):
    """Return an analysis dict with a 'source' field: 'gemini' or 'rules'."""
    base = rule_based(int(result.get("status_code") or 0), result.get("error_type"))
    if use_ai and gemini_configured():
        try:
            ai = _ask_gemini(result)
            ai["retryable"] = base["retryable"]
            ai["source"] = "gemini"
            return ai
        except (urllib.error.URLError, OSError, ValueError, KeyError, IndexError, RuntimeError) as exc:
            base["source"] = "rules"
            base["fallback_reason"] = f"Gemini unavailable ({type(exc).__name__}: {exc}); using built-in rules."
            return base
    base["source"] = "rules"
    if use_ai and not gemini_configured():
        base["fallback_reason"] = "No GEMINI_API_KEY configured; using built-in rules."
    return base

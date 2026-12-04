"""
app.py - Flask entry point for WebFailure Lab.

Run:  python app.py   ->  http://127.0.0.1:5000
"""
import csv
import io
import os
from datetime import datetime

from flask import (Flask, Response, jsonify, render_template,
                   render_template_string, request, send_from_directory)

try:  # python-dotenv loads GEMINI_API_KEY from .env (optional)
    from dotenv import load_dotenv
    load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))
except ImportError:
    pass

import simulator
import troubleshooter
from database import DEFAULT_DB_PATH, Database

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def ok(data=None, status=200, **extra):
    """Structured success response."""
    body = {"success": True, "data": data}
    body.update(extra)
    return jsonify(body), status


def fail(message, status=400, details=None):
    """Structured error response."""
    body = {"success": False, "error": {"message": message, "status": status}}
    if details:
        body["error"]["details"] = details
    return jsonify(body), status


def validate_result(payload):
    """Validate one simulation result posted by the browser. Returns (clean, errors)."""
    errors = []
    if not isinstance(payload, dict):
        return None, ["Result must be a JSON object"]
    scenario = str(payload.get("scenario", "")).strip()
    if scenario not in simulator.SCENARIOS:
        errors.append(f"Unknown scenario '{scenario}'")
    endpoint = str(payload.get("endpoint", "")).strip()
    if not endpoint.startswith("/api/"):
        errors.append("endpoint must be a local /api/ path")
    method = str(payload.get("method", "GET")).upper()
    if method not in ("GET", "POST", "PUT", "DELETE", "PATCH"):
        errors.append("Invalid HTTP method")

    def num(name, low, high, cast=float):
        try:
            v = cast(payload.get(name, 0) or 0)
        except (TypeError, ValueError):
            errors.append(f"{name} must be a number")
            return 0
        if not low <= v <= high:
            errors.append(f"{name} must be between {low} and {high}")
        return v

    clean = {
        "batch_id": str(payload.get("batch_id") or "")[:64] or None,
        "scenario": scenario,
        "method": method,
        "endpoint": endpoint[:300],
        "status_code": num("status_code", 0, 599, int),
        "success": bool(payload.get("success")),
        "response_time_ms": round(num("response_time_ms", 0, 600_000), 2),
        "configured_delay_ms": num("configured_delay_ms", 0, simulator.MAX_DELAY_MS, int),
        "timeout_ms": num("timeout_ms", 0, 600_000, int),
        "retry_count": num("retry_count", 0, simulator.MAX_RETRIES, int),
        "error_type": (str(payload["error_type"])[:50] if payload.get("error_type") else None),
        "error_message": (str(payload["error_message"])[:1000] if payload.get("error_message") else None),
        "request_headers": payload.get("request_headers") if isinstance(payload.get("request_headers"), dict) else {},
        "response_headers": payload.get("response_headers") if isinstance(payload.get("response_headers"), dict) else {},
        "response_body": (str(payload["response_body"])[:20_000] if payload.get("response_body") is not None else None),
        "created_at": str(payload.get("created_at") or datetime.now().isoformat(timespec="seconds"))[:40],
    }
    return clean, errors


def create_app(db_path=None):
    app = Flask(__name__)
    app.config["JSON_SORT_KEYS"] = False
    db = Database(db_path or os.environ.get("WFL_DB_PATH", DEFAULT_DB_PATH))
    app.config["DB"] = db

    # ---------------- pages ----------------
    @app.route("/")
    def index():
        return render_template("index.html")

    @app.route("/sw.js")
    def service_worker():
        # Served from the root so its scope covers the whole app.
        resp = send_from_directory(os.path.join(BASE_DIR, "static", "js"), "sw.js")
        resp.headers["Content-Type"] = "application/javascript"
        resp.headers["Cache-Control"] = "no-cache"
        return resp

    @app.route("/api/health")
    def health():
        return ok({"status": "healthy", "time": datetime.now().isoformat(timespec="seconds"),
                   "gemini_configured": troubleshooter.gemini_configured()})

    # ---------------- simulation endpoints ----------------
    @app.route("/api/scenarios")
    def scenarios():
        return ok([{"key": k, **v} for k, v in simulator.SCENARIOS.items()],
                  limits={"max_delay_ms": simulator.MAX_DELAY_MS, "max_requests": simulator.MAX_REQUESTS,
                          "max_retries": simulator.MAX_RETRIES, "min_timeout_ms": simulator.MIN_TIMEOUT_MS,
                          "max_timeout_ms": simulator.MAX_TIMEOUT_MS})

    @app.route("/api/simulate/<scenario>", methods=["GET", "POST"])
    def simulate(scenario):
        """Executes a scenario and returns the REAL corresponding HTTP status code."""
        if scenario not in simulator.SCENARIOS:
            return fail(f"Unknown scenario '{scenario}'", 404,
                        {"available": list(simulator.SCENARIOS.keys())})
        delay = request.args.get("delay", 0)
        rate = request.args.get("failure_rate", 50)
        status, body, headers = simulator.run_scenario(scenario, delay, rate)
        resp = jsonify(body)
        resp.status_code = status
        resp.headers["Cache-Control"] = "no-store"
        for k, v in headers.items():
            resp.headers[k] = v
        return resp

    @app.route("/api/recovery/flaky")
    def recovery_flaky():
        session_id = request.args.get("session", "default")
        fail_times = request.args.get("fail", 2)
        status, body = simulator.flaky_call(session_id, fail_times)
        resp = jsonify(body)
        resp.status_code = status
        # No Retry-After here, so the Recovery Lab shows pure exponential backoff.
        resp.headers["Cache-Control"] = "no-store"
        return resp

    @app.route("/api/demo/catalog")
    def demo_catalog():
        """Small dataset the Service Worker caches for the offline-fallback demo."""
        return ok({"generated_at": datetime.now().isoformat(timespec="seconds"),
                   "products": [{"id": 1, "name": "Load Balancer", "price": 49},
                                {"id": 2, "name": "CDN Edge Node", "price": 29},
                                {"id": 3, "name": "Managed Database", "price": 99},
                                {"id": 4, "name": "Uptime Monitor", "price": 9}]})

    # ---------------- results / history ----------------
    @app.route("/api/results", methods=["POST"])
    def save_results():
        payload = request.get_json(silent=True)
        if payload is None:
            return fail("Request body must be valid JSON")
        items = payload if isinstance(payload, list) else [payload]
        if not items or len(items) > 50:
            return fail("Provide between 1 and 50 results")
        cleaned = []
        for i, item in enumerate(items):
            clean, errors = validate_result(item)
            if errors:
                return fail("Validation failed", 422, {"index": i, "errors": errors})
            cleaned.append(clean)
        ids = [db.insert_result(c) for c in cleaned]
        return ok({"ids": ids}, 201)

    @app.route("/api/results", methods=["GET"])
    def list_results():
        status = request.args.get("status") or None
        if status and status not in ("2xx", "4xx", "5xx", "client") and not status.isdigit():
            return fail("Invalid status filter")
        limit = simulator.clamp(request.args.get("limit", 200), 1, 1000, 200)
        offset = simulator.clamp(request.args.get("offset", 0), 0, 10**9, 0)
        rows, total = db.list_results(
            search=(request.args.get("search") or "").strip()[:100] or None,
            status=status,
            scenario=request.args.get("scenario") or None,
            failed_only=request.args.get("failed") in ("1", "true"),
            limit=limit, offset=offset)
        return ok(rows, total=total, count=len(rows))

    @app.route("/api/results/<int:result_id>", methods=["GET"])
    def get_result(result_id):
        row = db.get_result(result_id)
        return ok(row) if row else fail("Simulation not found", 404)

    @app.route("/api/results/<int:result_id>", methods=["DELETE"])
    def delete_result(result_id):
        return ok({"deleted": result_id}) if db.delete_result(result_id) else fail("Simulation not found", 404)

    @app.route("/api/results", methods=["DELETE"])
    def clear_results():
        if request.args.get("confirm") != "true":
            return fail("Add ?confirm=true to clear all history")
        return ok({"deleted": db.clear_results()})

    # ---------------- stats & analytics ----------------
    @app.route("/api/stats")
    def stats():
        return ok(db.stats())

    @app.route("/api/analytics")
    def analytics():
        return ok(db.analytics())

    # ---------------- troubleshooter ----------------
    @app.route("/api/troubleshoot/status")
    def troubleshoot_status():
        return ok({"gemini_configured": troubleshooter.gemini_configured()})

    @app.route("/api/troubleshoot", methods=["POST"])
    def troubleshoot():
        payload = request.get_json(silent=True) or {}
        use_ai = bool(payload.get("use_ai", True))
        if payload.get("result_id") is not None:
            try:
                row = db.get_result(int(payload["result_id"]))
            except (TypeError, ValueError):
                return fail("result_id must be an integer")
            if not row:
                return fail("Simulation not found", 404)
        elif payload.get("status_code") is not None:
            try:
                row = {"status_code": int(payload["status_code"]), "error_type": payload.get("error_type"),
                       "scenario": payload.get("scenario", "manual")}
            except (TypeError, ValueError):
                return fail("status_code must be an integer")
        else:
            return fail("Provide result_id or status_code")
        return ok(troubleshooter.troubleshoot(row, use_ai=use_ai))

    # ---------------- exports ----------------
    @app.route("/api/export/csv")
    def export_csv():
        fields = ["id", "created_at", "scenario", "method", "endpoint", "status_code", "success",
                  "response_time_ms", "configured_delay_ms", "timeout_ms", "retry_count",
                  "error_type", "error_message", "batch_id"]
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(fields)
        for r in db.all_results_ascending():
            row = []
            for f in fields:
                v = r.get(f)
                v = "" if v is None else str(v)
                if v[:1] in ("=", "+", "-", "@") and f in ("error_message",):
                    v = "'" + v          # guard against spreadsheet formula injection
                row.append(v)
            writer.writerow(row)
        filename = f"webfailurelab_history_{datetime.now():%Y%m%d_%H%M%S}.csv"
        return Response(buf.getvalue(), mimetype="text/csv",
                        headers={"Content-Disposition": f"attachment; filename={filename}"})

    @app.route("/api/results/<int:result_id>/report")
    def report(result_id):
        row = db.get_result(result_id)
        if not row:
            return fail("Simulation not found", 404)
        analysis = troubleshooter.rule_based(row["status_code"], row.get("error_type")) if not row["success"] else None
        return render_template_string(REPORT_TEMPLATE, r=row, a=analysis,
                                      generated=datetime.now().strftime("%Y-%m-%d %H:%M:%S"))

    # ---------------- error handlers ----------------
    @app.errorhandler(404)
    def not_found(_e):
        if request.path.startswith("/api/"):
            return fail("Endpoint not found", 404)
        if request.path.startswith("/static/"):
            return "Not found", 404
        return render_template("index.html"), 200

    @app.errorhandler(405)
    def method_not_allowed(_e):
        return fail("Method not allowed", 405)

    @app.errorhandler(Exception)
    def unhandled(e):
        from werkzeug.exceptions import HTTPException
        if isinstance(e, HTTPException):
            return fail(e.description, e.code)
        app.logger.exception("Unhandled error")
        return fail("Internal server error", 500)

    return app


REPORT_TEMPLATE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Simulation Report #{{ r.id }}</title>
<style>
 body{font-family:system-ui,Segoe UI,Arial,sans-serif;max-width:820px;margin:32px auto;padding:0 16px;color:#111}
 h1{font-size:22px;margin:0 0 4px} .muted{color:#666;font-size:13px}
 table{width:100%;border-collapse:collapse;margin:16px 0} td,th{border:1px solid #ddd;padding:8px;text-align:left;font-size:14px;vertical-align:top}
 th{background:#f4f4f4;width:220px} pre{background:#111;color:#eee;padding:12px;border-radius:6px;font-size:12px;white-space:pre-wrap;word-break:break-word}
 .ok{color:#15803d;font-weight:600} .bad{color:#b91c1c;font-weight:600} h2{font-size:16px;margin-top:28px;border-bottom:1px solid #ddd;padding-bottom:4px}
 button{padding:8px 14px;border:1px solid #111;background:#111;color:#fff;border-radius:6px;cursor:pointer}
 @media print{button{display:none}}
</style></head><body>
<button onclick="window.print()">Print / Save as PDF</button>
<h1>WebFailure Lab &mdash; Simulation Report #{{ r.id }}</h1>
<div class="muted">Generated {{ generated }}</div>
<h2>Summary</h2>
<table>
<tr><th>Scenario</th><td>{{ r.scenario }}</td></tr>
<tr><th>Result</th><td class="{{ 'ok' if r.success else 'bad' }}">{{ 'Success' if r.success else 'Failure' }}</td></tr>
<tr><th>HTTP status</th><td>{{ r.status_code if r.status_code else 'No response (client-side failure)' }}</td></tr>
<tr><th>Method / Endpoint</th><td>{{ r.method }} {{ r.endpoint }}</td></tr>
<tr><th>Measured response time</th><td>{{ r.response_time_ms }} ms (performance.now)</td></tr>
<tr><th>Simulated delay (configured)</th><td>{{ r.configured_delay_ms }} ms</td></tr>
<tr><th>Client timeout</th><td>{{ r.timeout_ms }} ms</td></tr>
<tr><th>Retry count</th><td>{{ r.retry_count }}</td></tr>
<tr><th>Timestamp</th><td>{{ r.created_at }}</td></tr>
{% if r.error_message %}<tr><th>Error</th><td>{{ r.error_type }} &mdash; {{ r.error_message }}</td></tr>{% endif %}
</table>
<h2>Request headers</h2><pre>{{ r.request_headers | tojson(indent=2) }}</pre>
<h2>Response headers</h2><pre>{{ r.response_headers | tojson(indent=2) }}</pre>
<h2>Response body</h2><pre>{{ r.response_body or '(empty)' }}</pre>
{% if a %}
<h2>Troubleshooting: {{ a.title }}</h2>
<p>{{ a.explanation }}</p>
<b>Possible causes</b><ul>{% for c in a.causes %}<li>{{ c }}</li>{% endfor %}</ul>
<b>Recommended solutions</b><ul>{% for s in a.solutions %}<li>{{ s }}</li>{% endfor %}</ul>
<b>Preventive measures</b><ul>{% for p in a.prevention %}<li>{{ p }}</li>{% endfor %}</ul>
{% endif %}
</body></html>"""


app = create_app()

if __name__ == "__main__":
    print("WebFailure Lab running at http://127.0.0.1:5000")
    app.run(host="127.0.0.1", port=5000, debug=False, threaded=True)

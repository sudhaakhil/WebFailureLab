"""
Automated backend tests for WebFailure Lab.
Run from the project folder:   python -m pytest -v
Each test uses a fresh temporary SQLite database.
"""
import csv
import io
import os
import sys
import time

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import simulator  # noqa: E402
import troubleshooter  # noqa: E402
from app import create_app  # noqa: E402


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    app = create_app(str(tmp_path / "test.db"))
    app.config["TESTING"] = True
    with app.test_client() as c:
        yield c


def sample(**overrides):
    rec = {
        "scenario": "normal", "method": "GET", "endpoint": "/api/simulate/normal",
        "status_code": 200, "success": True, "response_time_ms": 12.5,
        "configured_delay_ms": 0, "timeout_ms": 5000, "retry_count": 0,
        "request_headers": {"Accept": "application/json"},
        "response_headers": {"content-type": "application/json"},
        "response_body": '{"ok": true}',
    }
    rec.update(overrides)
    return rec


# ---------------- pages & static ----------------
def test_index_page(client):
    r = client.get("/")
    assert r.status_code == 200
    assert b"WebFailure Lab" in r.data


def test_service_worker_served_from_root(client):
    r = client.get("/sw.js")
    assert r.status_code == 200
    assert "javascript" in r.headers["Content-Type"]
    assert b"addEventListener('fetch'" in r.data


def test_static_assets(client):
    for path in ("/static/css/style.css", "/static/js/app.js", "/static/js/simulator.js", "/static/js/analytics.js"):
        assert client.get(path).status_code == 200, path


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.get_json()["data"]["status"] == "healthy"


# ---------------- simulation endpoints return REAL status codes ----------------
@pytest.mark.parametrize("scenario,expected", [
    ("normal", 200), ("slow", 200), ("bad_request", 400), ("unauthorized", 401),
    ("forbidden", 403), ("not_found", 404), ("rate_limit", 429), ("server_error", 500),
    ("unavailable", 503), ("gateway_timeout", 504), ("client_timeout", 200), ("offline", 200),
])
def test_simulation_status_codes(client, scenario, expected):
    r = client.get(f"/api/simulate/{scenario}")
    assert r.status_code == expected
    body = r.get_json()
    assert body["scenario"] == scenario
    assert body["status"] == expected
    assert r.headers["X-Simulated-Scenario"] == scenario
    assert r.headers["Cache-Control"] == "no-store"


def test_special_headers(client):
    assert "Bearer" in client.get("/api/simulate/unauthorized").headers["WWW-Authenticate"]
    assert client.get("/api/simulate/rate_limit").headers["Retry-After"] == "1"
    assert client.get("/api/simulate/unavailable").headers["Retry-After"] == "1"


def test_unknown_scenario_is_404_json(client):
    r = client.get("/api/simulate/does_not_exist")
    assert r.status_code == 404
    assert r.get_json()["success"] is False


def test_slow_response_delay_is_real(client):
    start = time.perf_counter()
    r = client.get("/api/simulate/slow?delay=400")
    elapsed = time.perf_counter() - start
    assert r.status_code == 200
    assert elapsed >= 0.39
    assert r.get_json()["simulated_delay_ms"] == 400


def test_gateway_timeout_waits_then_504(client):
    start = time.perf_counter()
    r = client.get("/api/simulate/gateway_timeout?delay=300")
    assert time.perf_counter() - start >= 0.29
    assert r.status_code == 504


def test_delay_is_bounded():
    assert simulator.clamp(999999, 0, simulator.MAX_DELAY_MS, 0) == simulator.MAX_DELAY_MS
    assert simulator.clamp(-5, 0, simulator.MAX_DELAY_MS, 0) == 0
    assert simulator.clamp("abc", 0, simulator.MAX_DELAY_MS, 0) == 0


def test_intermittent_failure_rates(client):
    assert all(client.get("/api/simulate/intermittent?failure_rate=0").status_code == 200 for _ in range(5))
    assert all(client.get("/api/simulate/intermittent?failure_rate=100").status_code == 503 for _ in range(5))
    codes = {client.get("/api/simulate/intermittent?failure_rate=50").status_code for _ in range(40)}
    assert codes <= {200, 503}


def test_flaky_endpoint_recovers(client):
    """Recovery after a temporary failure: fails twice, then succeeds."""
    codes = [client.get("/api/recovery/flaky?session=t1&fail=2").status_code for _ in range(3)]
    assert codes == [503, 503, 200]
    assert client.get("/api/recovery/flaky?session=t1&fail=2").get_json()["ok"] is True


def test_retry_logic_against_flaky_endpoint(client):
    """Server-side equivalent of the client retry loop: transient 503s are retried, limited attempts."""
    max_retries, attempts, status = 3, 0, None
    while True:
        status = client.get("/api/recovery/flaky?session=t2&fail=2").status_code
        if status == 200 or status not in (429, 503, 504) or attempts >= max_retries:
            break
        attempts += 1
    assert status == 200 and attempts == 2

    attempts = 0
    while True:   # 404 is not transient -> never retried
        status = client.get("/api/simulate/not_found").status_code
        if status == 200 or status not in (429, 503, 504) or attempts >= max_retries:
            break
        attempts += 1
    assert status == 404 and attempts == 0


def test_scenarios_list(client):
    data = client.get("/api/scenarios").get_json()
    keys = {s["key"] for s in data["data"]}
    assert len(keys) == 13
    assert data["limits"]["max_retries"] == simulator.MAX_RETRIES


# ---------------- persistence & history ----------------
def test_save_and_get_result(client):
    r = client.post("/api/results", json=sample())
    assert r.status_code == 201
    rid = r.get_json()["data"]["ids"][0]
    got = client.get(f"/api/results/{rid}").get_json()["data"]
    assert got["scenario"] == "normal"
    assert got["success"] is True
    assert got["request_headers"]["Accept"] == "application/json"


def test_save_batch(client):
    r = client.post("/api/results", json=[sample(), sample(status_code=503, success=False, scenario="unavailable")])
    assert r.status_code == 201
    assert len(r.get_json()["data"]["ids"]) == 2


@pytest.mark.parametrize("bad", [
    {"scenario": "bogus"},
    {"endpoint": "https://example.com/attack"},
    {"status_code": 999},
    {"retry_count": 50},
    {"response_time_ms": "fast"},
])
def test_save_validation(client, bad):
    r = client.post("/api/results", json=sample(**bad))
    assert r.status_code == 422
    assert r.get_json()["success"] is False


def test_save_requires_json(client):
    assert client.post("/api/results", data="nope", content_type="text/plain").status_code == 400


def test_persistence_across_app_instances(tmp_path):
    db_path = str(tmp_path / "persist.db")
    app1 = create_app(db_path)
    app1.test_client().post("/api/results", json=sample())
    app2 = create_app(db_path)           # simulates a server restart
    rows = app2.test_client().get("/api/results").get_json()
    assert rows["total"] == 1


def test_history_filters_and_search(client):
    client.post("/api/results", json=[
        sample(),
        sample(scenario="not_found", endpoint="/api/simulate/not_found", status_code=404, success=False, error_message="Not Found thing"),
        sample(scenario="unavailable", endpoint="/api/simulate/unavailable", status_code=503, success=False),
        sample(scenario="client_timeout", endpoint="/api/simulate/client_timeout?delay=6500", status_code=0, success=False, error_type="timeout"),
    ])
    get = lambda q: client.get("/api/results" + q).get_json()["data"]
    assert len(get("")) == 4
    assert len(get("?status=4xx")) == 1
    assert len(get("?status=5xx")) == 1
    assert len(get("?status=503")) == 1
    assert len(get("?status=client")) == 1
    assert len(get("?scenario=not_found")) == 1
    assert len(get("?search=thing")) == 1
    assert len(get("?failed=1")) == 3
    assert client.get("/api/results?status=abc").status_code == 400


def test_search_is_injection_safe(client):
    client.post("/api/results", json=sample())
    r = client.get("/api/results?search=' OR 1=1; DROP TABLE simulations; --")
    assert r.status_code == 200
    assert r.get_json()["data"] == []
    assert client.get("/api/results").get_json()["total"] == 1


def test_delete_and_clear(client):
    ids = client.post("/api/results", json=[sample(), sample()]).get_json()["data"]["ids"]
    assert client.delete(f"/api/results/{ids[0]}").status_code == 200
    assert client.delete(f"/api/results/{ids[0]}").status_code == 404
    assert client.delete("/api/results").status_code == 400            # needs confirmation
    r = client.delete("/api/results?confirm=true")
    assert r.get_json()["data"]["deleted"] == 1
    assert client.get("/api/results").get_json()["total"] == 0


# ---------------- dashboard & analytics calculations ----------------
def test_stats_calculations(client):
    client.post("/api/results", json=[
        sample(response_time_ms=100),
        sample(response_time_ms=200),
        sample(response_time_ms=300, status_code=500, success=False, scenario="server_error", endpoint="/api/simulate/server_error"),
        sample(response_time_ms=400, status_code=0, success=False, scenario="client_timeout", endpoint="/api/simulate/client_timeout"),
    ])
    s = client.get("/api/stats").get_json()["data"]
    assert s["total"] == 4
    assert s["successful"] == 2
    assert s["failed"] == 2
    assert s["avg_response_ms"] == 250.0
    assert s["success_rate"] == 50.0
    dist = {d["status_code"]: d["count"] for d in s["status_distribution"]}
    assert dist == {0: 1, 200: 2, 500: 1}
    assert len(s["recent"]) == 4


def test_stats_empty(client):
    s = client.get("/api/stats").get_json()["data"]
    assert s["total"] == 0 and s["success_rate"] == 0.0 and s["avg_response_ms"] == 0


def test_analytics_calculations(client):
    client.post("/api/results", json=[
        sample(response_time_ms=50), sample(response_time_ms=150),
        sample(response_time_ms=1000, scenario="slow", endpoint="/api/simulate/slow?delay=900", configured_delay_ms=900),
    ])
    a = client.get("/api/analytics").get_json()["data"]
    assert a["latency"] == {"avg_ms": 400.0, "min_ms": 50.0, "max_ms": 1000.0}
    per = {p["scenario"]: p for p in a["per_scenario"]}
    assert per["normal"]["avg_ms"] == 100.0 and per["normal"]["count"] == 2
    assert per["slow"]["avg_configured_delay_ms"] == 900.0
    assert a["success_vs_failure"] == {"successful": 3, "failed": 0}
    assert len(a["timeline"]) == 3


# ---------------- exports ----------------
def test_csv_export(client):
    client.post("/api/results", json=[sample(), sample(status_code=404, success=False, scenario="not_found",
                                                       endpoint="/api/simulate/not_found", error_message="=HYPERLINK(evil)")])
    r = client.get("/api/export/csv")
    assert r.status_code == 200
    assert r.mimetype == "text/csv"
    assert "attachment" in r.headers["Content-Disposition"]
    rows = list(csv.reader(io.StringIO(r.data.decode())))
    assert rows[0][:3] == ["id", "created_at", "scenario"]
    assert len(rows) == 3
    assert rows[2][12].startswith("'=")          # formula injection neutralised


def test_html_report(client):
    rid = client.post("/api/results", json=sample(status_code=503, success=False, scenario="unavailable",
                                                  endpoint="/api/simulate/unavailable",
                                                  error_message="<script>alert(1)</script>")).get_json()["data"]["ids"][0]
    r = client.get(f"/api/results/{rid}/report")
    assert r.status_code == 200
    html = r.data.decode()
    assert "Simulation Report" in html and "503 Service Unavailable" in html
    assert "<script>alert(1)</script>" not in html       # escaped
    assert client.get("/api/results/9999/report").status_code == 404


# ---------------- troubleshooter ----------------
def test_troubleshooter_without_api_key(client):
    rid = client.post("/api/results", json=sample(status_code=429, success=False, scenario="rate_limit",
                                                  endpoint="/api/simulate/rate_limit")).get_json()["data"]["ids"][0]
    r = client.post("/api/troubleshoot", json={"result_id": rid})
    a = r.get_json()["data"]
    assert r.status_code == 200
    assert a["source"] == "rules"
    assert "429" in a["title"]
    assert a["retryable"] is True
    for key in ("explanation", "causes", "solutions", "prevention", "example_code"):
        assert a[key]


@pytest.mark.parametrize("code", [400, 401, 403, 404, 429, 500, 503, 504])
def test_rules_exist_for_every_supported_error(client, code):
    a = client.post("/api/troubleshoot", json={"status_code": code}).get_json()["data"]
    assert str(code) in a["title"]


def test_troubleshooter_client_side_errors(client):
    a = client.post("/api/troubleshoot", json={"status_code": 0, "error_type": "timeout"}).get_json()["data"]
    assert "timeout" in a["title"].lower()
    a = client.post("/api/troubleshoot", json={"status_code": 0, "error_type": "offline_simulated"}).get_json()["data"]
    assert "offline" in a["title"].lower()


def test_troubleshooter_validation(client):
    assert client.post("/api/troubleshoot", json={}).status_code == 400
    assert client.post("/api/troubleshoot", json={"result_id": 12345}).status_code == 404


def test_gemini_failure_falls_back_to_rules(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "invalid-test-key")

    def boom(_result):
        raise OSError("network down")
    monkeypatch.setattr(troubleshooter, "_ask_gemini", boom)
    a = troubleshooter.troubleshoot({"status_code": 503})
    assert a["source"] == "rules"
    assert "fallback_reason" in a


def test_api_key_never_exposed(client, monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "secret-value-123")
    for path in ("/", "/api/health", "/api/troubleshoot/status", "/static/js/app.js"):
        assert b"secret-value-123" not in client.get(path).data


def test_unknown_api_route_json_404(client):
    r = client.get("/api/nothing-here")
    assert r.status_code == 404 and r.get_json()["success"] is False

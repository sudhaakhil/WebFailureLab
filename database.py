"""
database.py - SQLite persistence layer for WebFailure Lab.

All queries use parameter placeholders (?) so user input is never
concatenated into SQL (prevents SQL injection).
"""
import json
import os
import sqlite3
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DB_PATH = os.path.join(BASE_DIR, "webfailurelab.db")

SCHEMA = """
CREATE TABLE IF NOT EXISTS simulations (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    batch_id            TEXT,
    scenario            TEXT    NOT NULL,
    method              TEXT    NOT NULL DEFAULT 'GET',
    endpoint            TEXT    NOT NULL,
    status_code         INTEGER NOT NULL DEFAULT 0,
    success             INTEGER NOT NULL DEFAULT 0,
    response_time_ms    REAL    NOT NULL DEFAULT 0,
    configured_delay_ms INTEGER NOT NULL DEFAULT 0,
    timeout_ms          INTEGER NOT NULL DEFAULT 0,
    retry_count         INTEGER NOT NULL DEFAULT 0,
    error_type          TEXT,
    error_message       TEXT,
    request_headers     TEXT,
    response_headers    TEXT,
    response_body       TEXT,
    created_at          TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sim_created  ON simulations(created_at);
CREATE INDEX IF NOT EXISTS idx_sim_scenario ON simulations(scenario);
CREATE INDEX IF NOT EXISTS idx_sim_status   ON simulations(status_code);
"""

COLUMNS = [
    "batch_id", "scenario", "method", "endpoint", "status_code", "success",
    "response_time_ms", "configured_delay_ms", "timeout_ms", "retry_count",
    "error_type", "error_message", "request_headers", "response_headers",
    "response_body", "created_at",
]


class Database:
    def __init__(self, path=DEFAULT_DB_PATH):
        self.path = path
        self.init_db()

    def connect(self):
        conn = sqlite3.connect(self.path)
        conn.row_factory = sqlite3.Row
        return conn

    def init_db(self):
        """Create the table on first launch (safe to call repeatedly)."""
        with self.connect() as conn:
            conn.executescript(SCHEMA)

    # ---------- helpers ----------
    @staticmethod
    def _row_to_dict(row):
        d = dict(row)
        for key in ("request_headers", "response_headers"):
            try:
                d[key] = json.loads(d[key]) if d.get(key) else {}
            except (TypeError, ValueError):
                d[key] = {}
        d["success"] = bool(d["success"])
        return d

    # ---------- write ----------
    def insert_result(self, r):
        values = (
            r.get("batch_id"),
            r["scenario"],
            r.get("method", "GET"),
            r["endpoint"],
            int(r.get("status_code", 0)),
            1 if r.get("success") else 0,
            float(r.get("response_time_ms", 0)),
            int(r.get("configured_delay_ms", 0)),
            int(r.get("timeout_ms", 0)),
            int(r.get("retry_count", 0)),
            r.get("error_type"),
            r.get("error_message"),
            json.dumps(r.get("request_headers") or {}),
            json.dumps(r.get("response_headers") or {}),
            r.get("response_body"),
            r.get("created_at") or datetime.now().isoformat(timespec="seconds"),
        )
        placeholders = ",".join("?" for _ in COLUMNS)
        with self.connect() as conn:
            cur = conn.execute(
                f"INSERT INTO simulations ({','.join(COLUMNS)}) VALUES ({placeholders})",
                values,
            )
            return cur.lastrowid

    def delete_result(self, result_id):
        with self.connect() as conn:
            cur = conn.execute("DELETE FROM simulations WHERE id = ?", (result_id,))
            return cur.rowcount > 0

    def clear_results(self):
        with self.connect() as conn:
            cur = conn.execute("DELETE FROM simulations")
            return cur.rowcount

    # ---------- read ----------
    def get_result(self, result_id):
        with self.connect() as conn:
            row = conn.execute("SELECT * FROM simulations WHERE id = ?", (result_id,)).fetchone()
            return self._row_to_dict(row) if row else None

    def list_results(self, search=None, status=None, scenario=None,
                     failed_only=False, limit=200, offset=0):
        sql = "SELECT * FROM simulations WHERE 1=1"
        params = []
        if search:
            sql += " AND (scenario LIKE ? OR endpoint LIKE ? OR error_message LIKE ? OR CAST(status_code AS TEXT) LIKE ?)"
            like = f"%{search}%"
            params += [like, like, like, like]
        if status is not None:
            if status in ("2xx", "4xx", "5xx"):
                low = int(status[0]) * 100
                sql += " AND status_code >= ? AND status_code < ?"
                params += [low, low + 100]
            elif status == "client":
                sql += " AND status_code = 0"
            else:
                sql += " AND status_code = ?"
                params.append(int(status))
        if scenario:
            sql += " AND scenario = ?"
            params.append(scenario)
        if failed_only:
            sql += " AND success = 0"
        sql += " ORDER BY id DESC LIMIT ? OFFSET ?"
        params += [limit, offset]
        with self.connect() as conn:
            rows = conn.execute(sql, params).fetchall()
            total = conn.execute("SELECT COUNT(*) FROM simulations").fetchone()[0]
        return [self._row_to_dict(r) for r in rows], total

    def all_results_ascending(self):
        with self.connect() as conn:
            rows = conn.execute("SELECT * FROM simulations ORDER BY id ASC").fetchall()
            return [self._row_to_dict(r) for r in rows]

    # ---------- aggregates ----------
    def stats(self):
        with self.connect() as conn:
            agg = conn.execute(
                """SELECT COUNT(*) AS total,
                          COALESCE(SUM(success), 0) AS successful,
                          COALESCE(AVG(response_time_ms), 0) AS avg_ms
                   FROM simulations"""
            ).fetchone()
            by_status = conn.execute(
                "SELECT status_code, COUNT(*) AS count FROM simulations GROUP BY status_code ORDER BY status_code"
            ).fetchall()
            recent = conn.execute(
                "SELECT * FROM simulations ORDER BY id DESC LIMIT 10"
            ).fetchall()
            series = conn.execute(
                "SELECT id, scenario, status_code, success, response_time_ms, created_at "
                "FROM simulations ORDER BY id DESC LIMIT 50"
            ).fetchall()
        total = agg["total"]
        successful = agg["successful"]
        return {
            "total": total,
            "successful": successful,
            "failed": total - successful,
            "avg_response_ms": round(agg["avg_ms"], 2),
            "success_rate": round(successful / total * 100, 2) if total else 0.0,
            "status_distribution": [dict(r) for r in by_status],
            "recent": [self._row_to_dict(r) for r in recent],
            "response_series": [dict(r) for r in reversed(series)],
        }

    def analytics(self):
        with self.connect() as conn:
            latency = conn.execute(
                """SELECT COALESCE(AVG(response_time_ms),0) AS avg_ms,
                          COALESCE(MIN(response_time_ms),0) AS min_ms,
                          COALESCE(MAX(response_time_ms),0) AS max_ms,
                          COUNT(*) AS total,
                          COALESCE(SUM(success),0) AS successful
                   FROM simulations"""
            ).fetchone()
            per_scenario = conn.execute(
                """SELECT scenario,
                          COUNT(*) AS count,
                          SUM(success) AS successful,
                          ROUND(AVG(response_time_ms), 2) AS avg_ms,
                          ROUND(MIN(response_time_ms), 2) AS min_ms,
                          ROUND(MAX(response_time_ms), 2) AS max_ms,
                          ROUND(AVG(configured_delay_ms), 2) AS avg_configured_delay_ms,
                          SUM(retry_count) AS total_retries
                   FROM simulations GROUP BY scenario ORDER BY scenario"""
            ).fetchall()
            by_status = conn.execute(
                "SELECT status_code, COUNT(*) AS count FROM simulations GROUP BY status_code ORDER BY status_code"
            ).fetchall()
            timeline = conn.execute(
                "SELECT id, scenario, status_code, success, response_time_ms, created_at "
                "FROM simulations ORDER BY id DESC LIMIT 200"
            ).fetchall()
        total = latency["total"]
        return {
            "latency": {
                "avg_ms": round(latency["avg_ms"], 2),
                "min_ms": round(latency["min_ms"], 2),
                "max_ms": round(latency["max_ms"], 2),
            },
            "success_vs_failure": {
                "successful": latency["successful"],
                "failed": total - latency["successful"],
            },
            "per_scenario": [dict(r) for r in per_scenario],
            "status_distribution": [dict(r) for r in by_status],
            "timeline": [dict(r) for r in reversed(timeline)],
            "total": total,
        }

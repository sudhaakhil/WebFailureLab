/* =========================================================
   app.js - core: routing, theme, API helper, dashboard,
   history, AI troubleshooter, service worker registration.
   Other files (analytics.js, simulator.js) attach to WFL.
   ========================================================= */
'use strict';

const WFL = window.WFL = {
  state: {
    simOffline: false,       // simulated offline mode (JS-level only)
    scenarios: [],           // loaded from /api/scenarios
    session: [],             // requests made in this browser session (for Inspector)
    selectedId: null,
  },
  pages: {},                 // page name -> refresh function
};

/* ---------- small helpers ---------- */
WFL.$ = (sel, root = document) => root.querySelector(sel);
WFL.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

WFL.esc = (value) => String(value ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

WFL.fmtMs = (ms) => {
  const n = Number(ms) || 0;
  return n >= 1000 ? (n / 1000).toFixed(2) + ' s' : Math.round(n) + ' ms';
};

WFL.fmtTime = (iso) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return isNaN(d) ? iso : d.toLocaleString();
};

WFL.statusClass = (code) => {
  code = Number(code) || 0;
  if (code === 0) return 's0';
  if (code < 300) return 's2';
  if (code < 500) return 's4';
  return 's5';
};

const CLIENT_LABELS = {
  timeout: 'timeout', offline_simulated: 'offline (sim)', offline_real: 'offline',
  network_error: 'network', cancelled: 'cancelled',
};
WFL.statusBadge = (code, errorType) => {
  const c = Number(code) || 0;
  const label = c === 0 ? (CLIENT_LABELS[errorType] || errorType || 'no response') : c;
  return `<span class="status ${WFL.statusClass(c)}" title="${c === 0 ? 'No HTTP response: ' + WFL.esc(errorType || '') : ''}">${WFL.esc(label)}</span>`;
};

WFL.scenarioName = (key) => {
  const s = WFL.state.scenarios.find((x) => x.key === key);
  return s ? s.name : key;
};

WFL.sleep = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  if (signal) signal.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
});

let toastTimer;
WFL.toast = (msg) => {
  const el = WFL.$('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
};

WFL.confirm = (title, text, okLabel = 'Confirm') => new Promise((resolve) => {
  const modal = WFL.$('#modal');
  WFL.$('#modal-title').textContent = title;
  WFL.$('#modal-text').textContent = text;
  WFL.$('#modal-ok').textContent = okLabel;
  modal.hidden = false;
  WFL.$('#modal-cancel').focus();
  const done = (val) => {
    modal.hidden = true;
    WFL.$('#modal-ok').onclick = WFL.$('#modal-cancel').onclick = null;
    document.removeEventListener('keydown', onKey);
    resolve(val);
  };
  const onKey = (e) => { if (e.key === 'Escape') done(false); };
  document.addEventListener('keydown', onKey);
  WFL.$('#modal-ok').onclick = () => done(true);
  WFL.$('#modal-cancel').onclick = () => done(false);
});

WFL.copy = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    WFL.toast('Copied to clipboard');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); WFL.toast('Copied to clipboard'); } catch (_) { WFL.toast('Copy failed'); }
    ta.remove();
  }
};

/** Syntax-highlight a JSON string (input is escaped first). */
WFL.highlightJson = (text) => {
  let pretty = text;
  try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch (e) { /* not JSON */ }
  return WFL.esc(pretty).replace(
    /(&quot;(?:\\.|[^&\\]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false)\b|\bnull\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g,
    (m, str, colon, bool) => {
      if (str) return colon ? `<span class="json-key">${str}</span>${colon}` : `<span class="json-str">${str}</span>`;
      if (bool) return `<span class="json-bool">${m}</span>`;
      if (m === 'null') return `<span class="json-null">${m}</span>`;
      return `<span class="json-num">${m}</span>`;
    });
};

/**
 * Helper for the application's OWN API (stats, history...).
 * Not affected by simulated offline mode. Returns the "data" field.
 */
WFL.api = async (path, options = {}) => {
  const opts = { headers: { Accept: 'application/json' }, ...options };
  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
    opts.headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(path, opts);
  let json;
  try { json = await res.json(); } catch (e) { throw new Error(`Invalid JSON from ${path} (HTTP ${res.status})`); }
  if (!res.ok || json.success === false) {
    const msg = json?.error?.message || `HTTP ${res.status}`;
    const err = new Error(msg); err.status = res.status; err.details = json?.error?.details;
    throw err;
  }
  return json;
};

/* ---------- saving results (with offline queue) ---------- */
const PENDING_KEY = 'wfl-pending-results';
function readPending() { try { return JSON.parse(localStorage.getItem(PENDING_KEY) || '[]'); } catch (e) { return []; } }
function writePending(list) { try { localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(-200))); } catch (e) { /* storage unavailable */ } }

/** Persist results to SQLite. If the server is unreachable, queue them in localStorage. */
WFL.saveResults = async (records) => {
  const payload = records.map((r) => ({ ...r }));
  try {
    const out = await WFL.api('/api/results', { method: 'POST', body: payload });
    out.data.ids.forEach((id, i) => { records[i].id = id; });
    WFL.flushPending();
    return true;
  } catch (e) {
    if (e.status === 422) { console.warn('Validation error', e.details); WFL.toast('Result rejected: ' + e.message); return false; }
    writePending(readPending().concat(payload));
    WFL.toast('Server unreachable - results queued and will sync when back online');
    return false;
  }
};

WFL.flushPending = async () => {
  const pending = readPending();
  if (!pending.length) return;
  try {
    for (let i = 0; i < pending.length; i += 50) {
      await WFL.api('/api/results', { method: 'POST', body: pending.slice(i, i + 50) });
    }
    writePending([]);
    WFL.toast(`Synced ${pending.length} queued result(s)`);
  } catch (e) { /* still offline */ }
};

/* ---------- routing ---------- */
WFL.navigate = (page) => {
  const target = WFL.$(`#page-${page}`) ? page : 'dashboard';
  WFL.$$('.page').forEach((p) => p.classList.toggle('active', p.id === `page-${target}`));
  WFL.$$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.page === target));
  const sec = WFL.$(`#page-${target}`);
  WFL.$('#page-title').textContent = sec.dataset.title;
  WFL.$('#page-sub').textContent = sec.dataset.sub;
  document.title = `${sec.dataset.title} - WebFailure Lab`;
  WFL.current = target;
  closeSidebar();
  window.scrollTo(0, 0);
  if (WFL.pages[target]) WFL.pages[target]();
};

function closeSidebar() {
  WFL.$('#sidebar').classList.remove('open');
  WFL.$('#overlay').classList.remove('show');
}

/* ---------- theme ---------- */
function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('wfl-theme', next); } catch (e) { /* ignore */ }
  if (WFL.pages[WFL.current]) WFL.pages[WFL.current]();   // redraw charts with new colours
}

/* ---------- connectivity: real vs simulated ---------- */
function updateRealConnectivity() {
  const online = navigator.onLine;
  WFL.$('#real-dot').classList.toggle('off', !online);
  WFL.$('#real-status').textContent = online ? 'Browser online (real)' : 'Browser offline (real)';
  WFL.$('#real-offline-banner').hidden = online;
  if (online) { WFL.flushPending(); checkServer(); }
}

WFL.setSimOffline = (on) => {
  WFL.state.simOffline = !!on;
  WFL.$('#sim-offline-toggle').checked = !!on;
  WFL.$('#sim-offline-pill').hidden = !on;
  WFL.toast(on ? 'Simulated offline ON - simulation requests will not be sent' : 'Simulated offline OFF');
};

async function checkServer() {
  const pill = WFL.$('#server-pill');
  try {
    const out = await WFL.api('/api/health');
    pill.textContent = 'Server: healthy';
    pill.className = 'pill ok';
    return out.data;
  } catch (e) {
    pill.textContent = 'Server: unreachable';
    pill.className = 'pill bad';
    return null;
  }
}

/* ---------- scenarios ---------- */
const FALLBACK_SCENARIOS = [
  ['normal', 'Normal connection', 200], ['slow', 'Slow network', 200], ['bad_request', 'Bad request', 400],
  ['unauthorized', 'Unauthorized', 401], ['forbidden', 'Forbidden', 403], ['not_found', 'Not found', 404],
  ['rate_limit', 'Rate limit exceeded', 429], ['server_error', 'Internal server error', 500],
  ['unavailable', 'Service unavailable', 503], ['gateway_timeout', 'Gateway timeout', 504],
  ['client_timeout', 'Client-side timeout', 0], ['offline', 'Offline connectivity', 0],
  ['intermittent', 'Random intermittent failure', null],
].map(([key, name, status]) => ({ key, name, status, description: '', kind: status === 0 ? 'client' : 'server' }));

async function loadScenarios() {
  try {
    const out = await WFL.api('/api/scenarios');
    WFL.state.scenarios = out.data;
    WFL.state.limits = out.limits;
  } catch (e) {
    WFL.state.scenarios = FALLBACK_SCENARIOS;
  }
  const sel = WFL.$('#hist-scenario');
  sel.innerHTML = '<option value="">All scenarios</option>' +
    WFL.state.scenarios.map((s) => `<option value="${WFL.esc(s.key)}">${WFL.esc(s.name)}</option>`).join('');
}

/* =========================================================
   DASHBOARD
   ========================================================= */
WFL.pages.dashboard = async () => {
  let stats;
  try {
    stats = (await WFL.api('/api/stats')).data;
  } catch (e) {
    WFL.$('#dash-recent').innerHTML = `<tr class="empty"><td colspan="5">Could not load statistics: ${WFL.esc(e.message)}</td></tr>`;
    return;
  }
  WFL.$('#stat-total').textContent = stats.total;
  WFL.$('#stat-success').textContent = stats.successful;
  WFL.$('#stat-failed').textContent = stats.failed;
  WFL.$('#stat-avg').textContent = WFL.fmtMs(stats.avg_response_ms);
  WFL.$('#stat-rate').textContent = stats.success_rate.toFixed(1) + '%';
  WFL.$('#stat-rate-bar').style.width = stats.success_rate + '%';
  WFL.$('#dash-empty').hidden = stats.total > 0;

  WFL.$('#dash-recent').innerHTML = stats.recent.length ? stats.recent.map((r) => `
    <tr>
      <td class="num">${WFL.esc(WFL.fmtTime(r.created_at))}</td>
      <td>${WFL.esc(WFL.scenarioName(r.scenario))}</td>
      <td>${WFL.statusBadge(r.status_code, r.error_type)}</td>
      <td class="num">${WFL.fmtMs(r.response_time_ms)}</td>
      <td class="num">${r.retry_count}</td>
    </tr>`).join('') : '<tr class="empty"><td colspan="5">No activity yet.</td></tr>';

  if (WFL.charts) WFL.charts.renderDashboard(stats);
};

/* =========================================================
   HISTORY
   ========================================================= */
let histTimer;
WFL.pages.history = async () => {
  const params = new URLSearchParams();
  const search = WFL.$('#hist-search').value.trim();
  const status = WFL.$('#hist-status').value;
  const scenario = WFL.$('#hist-scenario').value;
  if (search) params.set('search', search);
  if (status) params.set('status', status);
  if (scenario) params.set('scenario', scenario);
  const tbody = WFL.$('#hist-table');
  try {
    const out = await WFL.api('/api/results?' + params.toString());
    WFL.$('#hist-count').textContent = `Showing ${out.count} of ${out.total} stored simulation(s)`;
    tbody.innerHTML = out.data.length ? out.data.map((r) => `
      <tr>
        <td class="num">${r.id}</td>
        <td class="num">${WFL.esc(WFL.fmtTime(r.created_at))}</td>
        <td>${WFL.esc(WFL.scenarioName(r.scenario))}</td>
        <td>${WFL.statusBadge(r.status_code, r.error_type)}</td>
        <td class="num">${WFL.fmtMs(r.response_time_ms)}</td>
        <td class="num">${r.configured_delay_ms} ms</td>
        <td class="num">${r.retry_count}</td>
        <td><div class="actions">
          <button class="btn btn-sm" data-act="view" data-id="${r.id}">View</button>
          <a class="btn btn-sm" href="/api/results/${r.id}/report" target="_blank" rel="noopener">Report</a>
          ${r.success ? '' : `<button class="btn btn-sm" data-act="ts" data-id="${r.id}">Troubleshoot</button>`}
          <button class="btn btn-sm btn-danger" data-act="del" data-id="${r.id}" aria-label="Delete simulation ${r.id}">Delete</button>
        </div></td>
      </tr>`).join('') : '<tr class="empty"><td colspan="8">No matching simulations.</td></tr>';
  } catch (e) {
    tbody.innerHTML = `<tr class="empty"><td colspan="8">Could not load history: ${WFL.esc(e.message)}</td></tr>`;
  }
};

async function onHistoryAction(e) {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = Number(btn.dataset.id);
  if (btn.dataset.act === 'view') {
    try {
      const rec = (await WFL.api(`/api/results/${id}`)).data;
      WFL.inspect(rec);
    } catch (err) { WFL.toast(err.message); }
  } else if (btn.dataset.act === 'ts') {
    WFL.pendingTroubleshootId = id;
    location.hash = 'troubleshooter';
  } else if (btn.dataset.act === 'del') {
    if (!(await WFL.confirm('Delete simulation', `Delete simulation #${id}? This cannot be undone.`, 'Delete'))) return;
    try {
      await WFL.api(`/api/results/${id}`, { method: 'DELETE' });
      WFL.toast(`Deleted simulation #${id}`);
      WFL.pages.history();
    } catch (err) { WFL.toast(err.message); }
  }
}

async function clearHistory() {
  const ok = await WFL.confirm('Clear all history', 'This permanently deletes every stored simulation from the SQLite database. Dashboard and analytics will reset to zero.', 'Clear history');
  if (!ok) return;
  try {
    const out = await WFL.api('/api/results?confirm=true', { method: 'DELETE' });
    WFL.toast(`Deleted ${out.data.deleted} record(s)`);
    WFL.pages.history();
  } catch (e) { WFL.toast(e.message); }
}

/* =========================================================
   AI TROUBLESHOOTER
   ========================================================= */
WFL.pages.troubleshooter = async () => {
  const sel = WFL.$('#ts-select');
  try {
    const [status, list] = await Promise.all([
      WFL.api('/api/troubleshoot/status'),
      WFL.api('/api/results?failed=1&limit=100'),
    ]);
    const pill = WFL.$('#ts-gemini-status');
    pill.textContent = status.data.gemini_configured ? 'Gemini configured (server-side key)' : 'Built-in rules (no API key)';
    pill.className = 'pill' + (status.data.gemini_configured ? ' ok' : '');
    sel.innerHTML = list.data.length
      ? list.data.map((r) => `<option value="${r.id}">#${r.id} - ${WFL.esc(WFL.scenarioName(r.scenario))} - ${r.status_code || WFL.esc(r.error_type || 'no response')} - ${WFL.esc(WFL.fmtTime(r.created_at))}</option>`).join('')
      : '<option value="">No failed simulations yet - run a failing scenario first</option>';
    if (WFL.pendingTroubleshootId) {
      sel.value = String(WFL.pendingTroubleshootId);
      WFL.pendingTroubleshootId = null;
      runTroubleshoot({ result_id: Number(sel.value) });
    }
  } catch (e) {
    sel.innerHTML = `<option value="">Could not load: ${WFL.esc(e.message)}</option>`;
  }
};

async function runTroubleshoot(body) {
  const out = WFL.$('#ts-out');
  out.innerHTML = '<div class="card"><span class="loader">Analyzing failure...</span><div class="skeleton"></div><div class="skeleton" style="width:70%"></div></div>';
  body.use_ai = WFL.$('#ts-use-ai').checked;
  try {
    const a = (await WFL.api('/api/troubleshoot', { method: 'POST', body })).data;
    const list = (items) => `<ul>${(items || []).map((i) => `<li>${WFL.esc(i)}</li>`).join('')}</ul>`;
    out.innerHTML = `
      <div class="card ts-result">
        <div class="card-head">
          <h3 style="font-size:17px">${WFL.esc(a.title)}</h3>
          <span class="pill ${a.source === 'gemini' ? 'ok' : ''}">Source: ${a.source === 'gemini' ? 'Gemini AI' : 'Built-in rules'}</span>
        </div>
        ${a.fallback_reason ? `<div class="alert alert-warn">${WFL.esc(a.fallback_reason)}</div>` : ''}
        <div><h4>Explanation</h4><p style="margin:0">${WFL.esc(a.explanation)}</p></div>
        <div class="grid-2">
          <div><h4>Possible causes</h4>${list(a.causes)}</div>
          <div><h4>Recommended solutions</h4>${list(a.solutions)}</div>
        </div>
        <div><h4>Preventive measures</h4>${list(a.prevention)}</div>
        <div><h4>Should the client retry?</h4><p style="margin:0">${a.retryable ? 'Yes - this is a transient failure. Retry a limited number of times with exponential backoff.' : 'No - the same request will fail again. Fix the request or show an error.'}</p></div>
        <div>
          <div class="card-head" style="margin-bottom:0"><h4>Example error-handling code</h4><button class="btn btn-sm" id="ts-copy">Copy code</button></div>
          <pre class="code">${WFL.esc(a.example_code || '')}</pre>
        </div>
      </div>`;
    WFL.$('#ts-copy').onclick = () => WFL.copy(a.example_code || '');
  } catch (e) {
    out.innerHTML = `<div class="card"><div class="alert alert-err">Troubleshooter request failed: ${WFL.esc(e.message)}</div></div>`;
  }
}

/* =========================================================
   INIT
   ========================================================= */
document.addEventListener('DOMContentLoaded', async () => {
  // navigation
  window.addEventListener('hashchange', () => WFL.navigate(location.hash.slice(1)));
  WFL.$('#menu-btn').onclick = () => { WFL.$('#sidebar').classList.add('open'); WFL.$('#overlay').classList.add('show'); };
  WFL.$('#overlay').onclick = closeSidebar;
  WFL.$('#theme-btn').onclick = toggleTheme;

  // connectivity
  window.addEventListener('online', updateRealConnectivity);
  window.addEventListener('offline', updateRealConnectivity);
  WFL.$('#sim-offline-toggle').addEventListener('change', (e) => WFL.setSimOffline(e.target.checked));
  updateRealConnectivity();

  // history controls
  WFL.$('#hist-search').addEventListener('input', () => { clearTimeout(histTimer); histTimer = setTimeout(WFL.pages.history, 250); });
  WFL.$('#hist-status').addEventListener('change', WFL.pages.history);
  WFL.$('#hist-scenario').addEventListener('change', WFL.pages.history);
  WFL.$('#hist-table').addEventListener('click', onHistoryAction);
  WFL.$('#hist-clear').addEventListener('click', clearHistory);

  // troubleshooter controls
  WFL.$('#ts-run').onclick = () => {
    const id = WFL.$('#ts-select').value;
    if (!id) { WFL.toast('Select a failed simulation first'); return; }
    runTroubleshoot({ result_id: Number(id) });
  };
  WFL.$('#ts-code-run').onclick = () => {
    const v = WFL.$('#ts-code').value;
    if (!v) { WFL.toast('Choose a status code'); return; }
    runTroubleshoot(/^\d+$/.test(v) ? { status_code: Number(v) } : { status_code: 0, error_type: v });
  };

  await loadScenarios();
  if (WFL.initSimulator) WFL.initSimulator();
  if (WFL.initRecovery) WFL.initRecovery();
  checkServer();
  WFL.navigate(location.hash.slice(1) || 'dashboard');

  // Service Worker: caches the app shell for offline fallback.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('Service worker registration failed', e));
  }
});

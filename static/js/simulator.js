/* =========================================================
   simulator.js - request engine, Simulation Lab,
   Request Inspector and Recovery Lab.
   ========================================================= */
'use strict';

(function () {
  const { $, $$, esc, fmtMs } = WFL;

  /* =======================================================
     REQUEST ENGINE
     One function that every experiment uses. It measures real
     duration with performance.now(), applies a client timeout
     via AbortController, and retries ONLY transient failures
     with a limited number of exponential-backoff attempts.
     ======================================================= */
  const TRANSIENT_STATUS = [429, 503, 504];
  const TRANSIENT_ERRORS = ['timeout', 'network_error'];

  function isTransient(rec) {
    return TRANSIENT_STATUS.includes(rec.status_code) || TRANSIENT_ERRORS.includes(rec.error_type);
  }

  /** Backoff: 300ms * 2^attempt (+ jitter), capped. Retry-After header wins if larger. */
  function backoffDelay(attempt, retryAfterHeader) {
    const exp = Math.min(4000, 300 * 2 ** attempt) + Math.floor(Math.random() * 120);
    const ra = Number(retryAfterHeader);
    return Number.isFinite(ra) && ra > 0 ? Math.max(exp, Math.min(3000, ra * 1000)) : exp;
  }

  async function singleAttempt({ url, method, timeoutMs, headers, forceOffline, signal }) {
    const started = performance.now();
    const base = { status_code: 0, success: false, response_headers: {}, response_body: null, error_type: null, error_message: null };

    // Simulated offline: the request is never handed to the network.
    if (WFL.state.simOffline || forceOffline) {
      return { ...base, response_time_ms: +(performance.now() - started).toFixed(2), error_type: 'offline_simulated',
        error_message: forceOffline
          ? 'Offline scenario (simulated): the request was blocked in JavaScript and never sent.'
          : 'Simulated offline mode is ON: the request was blocked in JavaScript and never sent.' };
    }

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      const res = await fetch(url, { method, headers, signal: controller.signal, cache: 'no-store' });
      const text = await res.text();               // body download is part of measured time
      const elapsed = performance.now() - started;
      const respHeaders = {};
      res.headers.forEach((v, k) => { respHeaders[k] = v; });
      let message = res.statusText;
      try { message = JSON.parse(text).message || message; } catch (e) { /* non-JSON body */ }
      return {
        ...base,
        status_code: res.status,
        success: res.ok,
        response_time_ms: +elapsed.toFixed(2),
        response_headers: respHeaders,
        response_body: text,
        error_type: res.ok ? null : 'http_error',
        error_message: res.ok ? null : `HTTP ${res.status} ${res.statusText}: ${message}`,
      };
    } catch (err) {
      const elapsed = performance.now() - started;
      let type = 'network_error';
      let msg = `${err.name}: ${err.message}`;
      if (timedOut) { type = 'timeout'; msg = `Client timeout: no response within ${timeoutMs} ms (aborted by AbortController).`; }
      else if (err.name === 'AbortError') { type = 'cancelled'; msg = 'Request cancelled by the user (AbortController.abort()).'; }
      else if (!navigator.onLine) { type = 'offline_real'; msg = 'Actual browser connectivity lost: ' + msg; }
      return { ...base, response_time_ms: +elapsed.toFixed(2), error_type: type, error_message: msg };
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onExternalAbort);
    }
  }

  /**
   * Execute a request with optional automatic retries.
   * onEvent(evt) receives {type:'attempt'|'retry', ...} for live logging.
   */
  async function executeRequest(opts) {
    const {
      scenario, url, method = 'GET', timeoutMs = 5000, retries = 0, autoRetry = false,
      configuredDelay = 0, forceOffline = false, signal, onEvent, batchId,
    } = opts;
    const requestId = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).slice(0, 18);
    const headers = { Accept: 'application/json', 'X-Request-Id': requestId, 'X-Client': 'WebFailureLab/1.0' };
    const createdAt = new Date();
    const totalStart = performance.now();
    let attempt = 0;
    let last;
    const attempts = [];

    while (true) {
      last = await singleAttempt({ url, method, timeoutMs, headers, forceOffline, signal });
      attempts.push({ attempt, status: last.status_code, ms: last.response_time_ms, error: last.error_type });
      onEvent && onEvent({ type: 'attempt', attempt, result: last });
      const canRetry = autoRetry && attempt < retries && isTransient(last) && !(signal && signal.aborted);
      if (last.success || !canRetry) break;
      const wait = backoffDelay(attempt, last.response_headers['retry-after']);
      onEvent && onEvent({ type: 'retry', attempt: attempt + 1, wait, result: last });
      try { await WFL.sleep(wait, signal); } catch (e) { last = { ...last, error_type: 'cancelled', error_message: 'Cancelled during backoff wait.' }; break; }
      attempt++;
    }

    const localDate = new Date(createdAt.getTime() - createdAt.getTimezoneOffset() * 60000);
    return {
      batch_id: batchId,
      scenario,
      method,
      endpoint: url,
      ...last,
      retry_count: attempt,
      configured_delay_ms: configuredDelay,
      timeout_ms: timeoutMs,
      request_headers: headers,
      created_at: localDate.toISOString().slice(0, 19),
      // display-only fields (not stored)
      total_time_ms: +(performance.now() - totalStart).toFixed(2),
      attempts,
    };
  }

  WFL.engine = { executeRequest, isTransient, backoffDelay };

  /* =======================================================
     SIMULATION LAB
     ======================================================= */
  let selected = 'normal';
  let runController = null;
  let lastBatch = [];

  const DEFAULTS = { delay: 0, timeout: 5000, count: 1, retries: 2, failrate: 50, autoretry: true };

  function renderScenarioGrid() {
    $('#scenario-grid').innerHTML = WFL.state.scenarios.map((s) => {
      const badge = s.status === null ? '<span class="status s2">200</span>/<span class="status s5">503</span>'
        : s.kind === 'client' ? '<span class="status s0">client</span>' : WFL.statusBadge(s.status);
      return `<button type="button" class="scenario ${s.key === selected ? 'selected' : ''}" data-key="${esc(s.key)}" aria-pressed="${s.key === selected}">
        <span class="scenario-top"><span class="scenario-name">${esc(s.name)}</span><span>${badge}</span></span>
        <span class="scenario-desc">${esc(s.description || '')}</span>
      </button>`;
    }).join('');
  }

  function selectScenario(key) {
    selected = key;
    $$('.scenario').forEach((b) => { const on = b.dataset.key === key; b.classList.toggle('selected', on); b.setAttribute('aria-pressed', on); });
    $('#field-failrate').hidden = key !== 'intermittent';
    const hint = {
      slow: 'Tip: set a delay (e.g. 2000 ms) - the server sleeps before answering.',
      gateway_timeout: 'The server waits for the configured delay, then answers 504.',
      client_timeout: 'Server delay is set automatically above the client timeout so the browser aborts.',
      offline: 'The request is blocked before sending; cached data is used as fallback.',
      intermittent: 'Each request randomly succeeds or fails. Try 10 requests with auto-retry on/off.',
    }[key] || '';
    $('#scenario-hint').textContent = hint;
    if (key === 'slow' && Number($('#cfg-delay').value) === 0) setPair('delay', 2000);
  }

  function setPair(name, value) {
    $(`#cfg-${name}`).value = value;
    const r = $(`#cfg-${name}-range`);
    if (r) r.value = value;
  }

  function bindPair(name) {
    const num = $(`#cfg-${name}`);
    const range = $(`#cfg-${name}-range`);
    range.addEventListener('input', () => { num.value = range.value; });
    num.addEventListener('input', () => { range.value = num.value; });
  }

  function readConfig() {
    const v = (id) => Number($(id).value);
    const cfg = {
      delay: v('#cfg-delay'), timeout: v('#cfg-timeout'), count: v('#cfg-count'),
      retries: v('#cfg-retries'), failrate: v('#cfg-failrate'), autoretry: $('#cfg-autoretry').checked,
    };
    const errors = [];
    const lim = WFL.state.limits || { max_delay_ms: 10000, max_requests: 20, max_retries: 5, min_timeout_ms: 500, max_timeout_ms: 15000 };
    if (!Number.isInteger(cfg.delay) || cfg.delay < 0 || cfg.delay > lim.max_delay_ms) errors.push(`Delay must be 0-${lim.max_delay_ms} ms.`);
    if (!Number.isInteger(cfg.timeout) || cfg.timeout < lim.min_timeout_ms || cfg.timeout > lim.max_timeout_ms) errors.push(`Timeout must be ${lim.min_timeout_ms}-${lim.max_timeout_ms} ms.`);
    if (!Number.isInteger(cfg.count) || cfg.count < 1 || cfg.count > lim.max_requests) errors.push(`Number of requests must be 1-${lim.max_requests}.`);
    if (!Number.isInteger(cfg.retries) || cfg.retries < 0 || cfg.retries > lim.max_retries) errors.push(`Retry attempts must be 0-${lim.max_retries}.`);
    if (!Number.isInteger(cfg.failrate) || cfg.failrate < 0 || cfg.failrate > 100) errors.push('Failure rate must be 0-100%.');
    return { cfg, errors };
  }

  /** Build the URL and effective settings for a scenario. */
  function plan(key, cfg) {
    let delay = cfg.delay;
    let timeout = cfg.timeout;
    const notes = [];
    if (key === 'client_timeout') {
      timeout = Math.min(timeout, 8000);
      delay = Math.max(delay, Math.min(timeout + 1500, 10000));
      if (timeout !== cfg.timeout) notes.push(`client timeout capped to ${timeout} ms for this scenario`);
      notes.push(`server delay set to ${delay} ms (> timeout)`);
    }
    const params = new URLSearchParams();
    if (delay) params.set('delay', delay);
    if (key === 'intermittent') params.set('failure_rate', cfg.failrate);
    const qs = params.toString();
    return { url: `/api/simulate/${key}${qs ? '?' + qs : ''}`, delay, timeout, notes, forceOffline: key === 'offline' };
  }

  const log = (html, cls = '') => {
    const el = $('#sim-log');
    el.insertAdjacentHTML('beforeend', `<div class="${cls}">${html}</div>`);
    el.scrollTop = el.scrollHeight;
  };
  const stamp = () => new Date().toLocaleTimeString();

  function logClass(rec) {
    if (rec.success) return 't-ok';
    if (rec.status_code === 0) return 't-cli';
    return rec.status_code >= 500 ? 't-err' : 't-warn';
  }

  async function cachedFallback() {
    try {
      if (!('caches' in window)) return null;
      const cache = await caches.open('wfl-data-v1');
      const res = await cache.match('/api/demo/catalog');
      if (!res) return null;
      return await res.json();
    } catch (e) { return null; }
  }

  async function runSimulation(e) {
    e.preventDefault();
    const { cfg, errors } = readConfig();
    const errBox = $('#form-error');
    if (errors.length) { errBox.innerHTML = errors.map(esc).join('<br>'); errBox.hidden = false; return; }
    errBox.hidden = true;

    const p = plan(selected, cfg);
    const batchId = 'b-' + Date.now().toString(36);
    runController = new AbortController();
    lastBatch = [];
    setRunning(true);
    $('#sim-log').innerHTML = '';
    $('#sim-results').innerHTML = '';
    log(`$ run ${esc(selected)} x${cfg.count}  delay=${p.delay}ms (simulated)  timeout=${p.timeout}ms  retries=${cfg.autoretry ? cfg.retries : 'off'}`, 't-muted');
    p.notes.forEach((n) => log(`  note: ${esc(n)}`, 't-muted'));
    const progress = $('#sim-progress');
    progress.hidden = false;
    progress.firstElementChild.style.width = '0%';

    for (let i = 0; i < cfg.count; i++) {
      if (runController.signal.aborted) break;
      log(`[${stamp()}] -> GET ${esc(p.url)}  (request ${i + 1}/${cfg.count})`, 't-muted');
      const rec = await executeRequest({
        scenario: selected, url: p.url, timeoutMs: p.timeout, retries: cfg.retries, autoRetry: cfg.autoretry,
        configuredDelay: p.delay, forceOffline: p.forceOffline, signal: runController.signal, batchId,
        onEvent: (evt) => {
          const r = evt.result;
          if (evt.type === 'attempt') {
            const label = r.status_code ? `${r.status_code}` : (r.error_type || 'error');
            log(`[${stamp()}] <- ${esc(label)}  ${fmtMs(r.response_time_ms)} measured${evt.attempt ? `  (retry ${evt.attempt})` : ''}${r.error_message ? '  ' + esc(r.error_message) : ''}`, logClass(r));
          } else {
            const why = evt.result.response_headers['retry-after'] ? 'backoff, honouring Retry-After' : 'exponential backoff';
            log(`           transient failure - retry ${evt.attempt}/${cfg.retries} in ${evt.wait} ms (${why})`, 't-warn');
          }
        },
      });

      if (selected === 'offline') {
        const cached = await cachedFallback();
        if (cached) {
          rec.error_message += ' Fallback: served cached /api/demo/catalog from Cache Storage.';
          log(`           fallback: cached catalog loaded (${cached.data.products.length} products, cached at ${esc(cached.data.generated_at)})`, 't-cli');
        } else {
          rec.error_message += ' Fallback: no cached data yet (load the catalog once in Recovery Lab).';
          log('           fallback: no cached data available yet - visit Recovery Lab > Offline fallback once while online', 't-cli');
        }
      }
      lastBatch.push(rec);
      addSession(rec);
      appendResultRow(rec, i + 1);
      updateSummary(cfg, p);
      progress.firstElementChild.style.width = ((i + 1) / cfg.count * 100) + '%';
    }

    if (runController.signal.aborted) log(`[${stamp()}] run cancelled by user`, 't-warn');
    if (lastBatch.length) {
      const saved = await WFL.saveResults(lastBatch);
      log(saved ? `$ saved ${lastBatch.length} result(s) to SQLite` : '$ results not saved to server (queued locally)', 't-muted');
      renderInspectorList();
    }
    setRunning(false);
    setTimeout(() => { progress.hidden = true; }, 600);
  }

  function setRunning(on) {
    $('#btn-run').disabled = on;
    $('#btn-run').innerHTML = on ? '<span class="spin"></span>Running...' : 'Run simulation';
    $('#btn-cancel-run').disabled = !on;
    $('#btn-reset').disabled = on;
  }

  function appendResultRow(rec, n) {
    const idx = WFL.state.session.indexOf(rec);
    $('#sim-results').insertAdjacentHTML('beforeend', `<tr>
      <td class="num">${n}</td>
      <td class="mono small truncate" title="${esc(rec.endpoint)}">${esc(rec.endpoint)}</td>
      <td>${WFL.statusBadge(rec.status_code, rec.error_type)}</td>
      <td class="num">${fmtMs(rec.response_time_ms)}</td>
      <td class="num">${rec.retry_count}</td>
      <td class="small truncate" title="${esc(rec.error_message || '')}">${esc(rec.error_message || '-')}</td>
      <td><button class="btn btn-sm" data-sidx="${idx}">Inspect</button></td>
    </tr>`);
  }

  function updateSummary(cfg, p) {
    const n = lastBatch.length;
    const ok = lastBatch.filter((r) => r.success).length;
    const avg = lastBatch.reduce((s, r) => s + r.response_time_ms, 0) / (n || 1);
    $('#sum-count').textContent = n;
    $('#sum-ok').textContent = ok;
    $('#sum-fail').textContent = n - ok;
    $('#sum-delay').textContent = fmtMs(p.delay);
    $('#sum-avg').textContent = fmtMs(avg);
    $('#sum-retries').textContent = lastBatch.reduce((s, r) => s + r.retry_count, 0);
  }

  function resetLab() {
    Object.entries(DEFAULTS).forEach(([k, v]) => { if (k === 'autoretry') $('#cfg-autoretry').checked = v; else setPair(k, v); });
    selectScenario('normal');
    lastBatch = [];
    $('#form-error').hidden = true;
    $('#sim-log').innerHTML = '<div class="t-muted">$ waiting for a simulation run...</div>';
    $('#sim-results').innerHTML = '';
    ['count', 'ok', 'fail', 'delay', 'avg', 'retries'].forEach((k) => { $(`#sum-${k}`).textContent = '-'; });
    WFL.toast('Simulation Lab reset');
  }

  /* =======================================================
     REQUEST INSPECTOR
     ======================================================= */
  function addSession(rec) {
    WFL.state.session.unshift(rec);
    if (WFL.state.session.length > 100) WFL.state.session.pop();
  }

  function renderInspectorList() {
    const list = $('#insp-list');
    if (!WFL.state.session.length) return;
    list.innerHTML = WFL.state.session.map((r, i) => `
      <button class="insp-item ${r === WFL.state.inspected ? 'active' : ''}" data-sidx="${i}">
        <span class="insp-item-top"><b class="small">${esc(WFL.scenarioName(r.scenario))}</b>${WFL.statusBadge(r.status_code, r.error_type)}</span>
        <span class="muted small mono">${esc(r.method)} ${esc(r.endpoint)}</span>
        <span class="muted small">${fmtMs(r.response_time_ms)} - ${esc(WFL.fmtTime(r.created_at))}</span>
      </button>`).join('');
  }

  function section(title, body, open = false, copyText = null) {
    const id = 'c' + Math.random().toString(36).slice(2, 8);
    return `<details class="section" ${open ? 'open' : ''}><summary>${esc(title)}</summary><div class="section-body">
      ${copyText !== null ? `<div class="btn-row end"><button class="btn btn-sm" data-copy="${id}">Copy</button></div>` : ''}
      <pre class="code" id="${id}">${body}</pre></div></details>`;
  }

  /** Show any record (session or from DB) in the inspector and switch to that page. */
  WFL.inspect = (rec, navigate = true) => {
    if (rec.id) {                       // reuse an existing entry for the same stored record
      const existing = WFL.state.session.find((r) => r.id === rec.id);
      if (existing) rec = existing;
    }
    WFL.state.inspected = rec;
    if (!WFL.state.session.includes(rec)) addSession(rec);
    renderInspectorList();
    const body = rec.response_body ?? '';
    const statusText = rec.status_code ? `${rec.status_code}` : `No HTTP response (${rec.error_type || 'error'})`;
    const attemptsHtml = (rec.attempts && rec.attempts.length > 1)
      ? section('Attempts timeline', esc(rec.attempts.map((a) => `attempt ${a.attempt}: ${a.status || a.error}  ${a.ms} ms`).join('\n')), true) : '';
    $('#insp-detail').innerHTML = `
      <div class="card-head">
        <h3 class="mono" style="font-size:15px">${esc(rec.method)} ${esc(rec.endpoint)}</h3>
        <div class="btn-row">${WFL.statusBadge(rec.status_code, rec.error_type)}
          <button class="btn btn-sm" id="insp-copy-resp">Copy response</button>
          ${rec.id ? `<a class="btn btn-sm" href="/api/results/${Number(rec.id)}/report" target="_blank" rel="noopener">Printable report</a>` : ''}
        </div>
      </div>
      <div class="kv">
        <div>Request method</div><div class="mono">${esc(rec.method)}</div>
        <div>Endpoint URL</div><div class="mono">${esc(location.origin + rec.endpoint)}</div>
        <div>HTTP status</div><div>${esc(statusText)}</div>
        <div>Response time <span class="tag-meas">measured</span></div><div class="mono">${fmtMs(rec.response_time_ms)} (final attempt, performance.now)</div>
        ${rec.total_time_ms !== undefined ? `<div>Total incl. retries</div><div class="mono">${fmtMs(rec.total_time_ms)}</div>` : ''}
        <div>Configured delay <span class="tag-sim">simulated</span></div><div class="mono">${Number(rec.configured_delay_ms) || 0} ms</div>
        <div>Client timeout</div><div class="mono">${Number(rec.timeout_ms) || 0} ms</div>
        <div>Retry count</div><div class="mono">${Number(rec.retry_count) || 0}</div>
        <div>Timestamp</div><div class="mono">${esc(WFL.fmtTime(rec.created_at))}</div>
        <div>Scenario</div><div>${esc(WFL.scenarioName(rec.scenario))}</div>
        <div>Error details</div><div>${rec.error_message ? `<span style="color:var(--err)">${esc(rec.error_type)}</span> - ${esc(rec.error_message)}` : '<span class="muted">None</span>'}</div>
      </div>
      ${attemptsHtml}
      ${section('Request headers', WFL.highlightJson(JSON.stringify(rec.request_headers || {})), false, true)}
      ${section('Response headers', WFL.highlightJson(JSON.stringify(rec.response_headers || {})), false, true)}
      ${section('Response body (JSON)', body ? WFL.highlightJson(body) : '<span class="json-null">(no body - request never received a response)</span>', true, true)}
    `;
    $('#insp-copy-resp').onclick = () => {
      let pretty = body;
      try { pretty = JSON.stringify(JSON.parse(body), null, 2); } catch (e) { /* raw */ }
      WFL.copy(pretty || '(empty)');
    };
    if (navigate && WFL.current !== 'inspector') location.hash = 'inspector';
  };

  WFL.pages.inspector = () => {
    renderInspectorList();
    if (!WFL.state.inspected && WFL.state.session.length) WFL.inspect(WFL.state.session[0], false);
  };

  /* =======================================================
     RECOVERY LAB
     ======================================================= */
  const sessionKey = () => 'rec-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  async function runComparison() {
    const fails = $('#rec-fail-times').value;
    const naiveOut = $('#rec-naive-out');
    const resOut = $('#rec-resilient-out');
    const btn = $('#rec-compare-run');
    btn.disabled = true;
    naiveOut.innerHTML = '<span class="loader">Loading orders...</span>';
    resOut.innerHTML = '<span class="loader">Loading orders...</span>';

    // Naive client: assumes everything works.
    const naive = (async () => {
      const t0 = performance.now();
      try {
        if (WFL.state.simOffline) throw new TypeError('Failed to fetch');
        const res = await fetch(`/api/recovery/flaky?session=${sessionKey()}&fail=${fails}`, { cache: 'no-store' });
        const data = await res.json();
        const items = data.data.items;          // crashes: data.data is undefined on 503
        naiveOut.innerHTML = `<ul>${items.map((i) => `<li>${esc(i.name)}</li>`).join('')}</ul>`;
      } catch (err) {
        naiveOut.innerHTML = `<div class="crash">Uncaught ${esc(err.name)}: ${esc(err.message)}</div>
          <p class="muted small">After ${fmtMs(performance.now() - t0)} the UI is left broken: no data, no explanation, no way to recover. The user sees an empty widget.</p>`;
      }
    })();

    // Resilient client: checks status, retries transient failures with backoff.
    const resilient = (async () => {
      const lines = [];
      const rec = await executeRequest({
        scenario: 'intermittent', url: `/api/recovery/flaky?session=${sessionKey()}&fail=${fails}`,
        timeoutMs: 5000, retries: 4, autoRetry: true,
        onEvent: (evt) => {
          if (evt.type === 'attempt') lines.push(`attempt ${evt.attempt + 1}: ${evt.result.status_code || evt.result.error_type} in ${fmtMs(evt.result.response_time_ms)}`);
          else lines.push(`  retrying in ${evt.wait} ms...`);
          resOut.innerHTML = `<span class="loader">Service degraded - retrying automatically</span><pre class="code small">${esc(lines.join('\n'))}</pre>`;
        },
      });
      if (rec.success) {
        const data = JSON.parse(rec.response_body);
        resOut.innerHTML = `<div class="alert alert-ok">Recovered after ${rec.retry_count} retr${rec.retry_count === 1 ? 'y' : 'ies'} (${fmtMs(rec.total_time_ms)} total)</div>
          <ul>${data.data.items.map((i) => `<li>${esc(i.name)}</li>`).join('')}</ul><pre class="code small">${esc(lines.join('\n'))}</pre>`;
      } else {
        resOut.innerHTML = `<div class="alert alert-err">We could not load your orders right now. Please try again in a moment.</div>
          <p class="muted small">${esc(rec.error_message || '')}</p><pre class="code small">${esc(lines.join('\n'))}</pre>`;
      }
    })();

    await Promise.all([naive, resilient]);
    btn.disabled = false;
  }

  /* Manual retry: first two attempts fail (503), the third succeeds. */
  let manualSession = null;
  async function manualLoad() {
    const out = $('#rec-manual-out');
    if (!manualSession) manualSession = sessionKey();
    out.innerHTML = '<span class="loader">Loading...</span>';
    const rec = await executeRequest({ scenario: 'unavailable', url: `/api/recovery/flaky?session=${manualSession}&fail=2`, timeoutMs: 5000 });
    if (rec.success) {
      const data = JSON.parse(rec.response_body);
      out.innerHTML = `<div class="alert alert-ok">${esc(data.message)} (attempt ${data.attempt})</div>
        <ul>${data.data.items.map((i) => `<li>${esc(i.name)}</li>`).join('')}</ul>
        <button class="btn btn-sm" id="rec-manual-again">Start over</button>`;
      $('#rec-manual-again').onclick = () => { manualSession = null; out.innerHTML = '<span class="muted">Reset. Click Load data.</span>'; };
    } else {
      const friendly = rec.error_type === 'offline_simulated'
        ? 'You appear to be offline. Check your connection and try again.'
        : 'The service is temporarily unavailable. This is usually brief.';
      out.innerHTML = `<div class="alert alert-err"><b>Could not load data.</b> ${esc(friendly)}</div>
        <p class="muted small mono">${esc(rec.status_code ? 'HTTP ' + rec.status_code : rec.error_type)} - ${fmtMs(rec.response_time_ms)}</p>
        <button class="btn btn-primary btn-sm" id="rec-manual-retry">Retry</button>`;
      $('#rec-manual-retry').onclick = manualLoad;
    }
  }

  /* Cancellation with AbortController. */
  let abortCtl = null;
  async function abortStart() {
    const delay = Number($('#rec-abort-delay').value);
    const out = $('#rec-abort-out');
    abortCtl = new AbortController();
    $('#rec-abort-start').disabled = true;
    $('#rec-abort-cancel').disabled = false;
    const t0 = performance.now();
    const tick = setInterval(() => {
      const pct = Math.min(100, (performance.now() - t0) / delay * 100);
      out.innerHTML = `<span class="loader">Waiting for server (${fmtMs(performance.now() - t0)} / ~${fmtMs(delay)})</span>
        <div class="progress" style="margin-top:10px"><span style="width:${pct}%"></span></div>`;
    }, 100);
    const rec = await executeRequest({ scenario: 'slow', url: `/api/simulate/slow?delay=${delay}`, timeoutMs: 15000, configuredDelay: delay, signal: abortCtl.signal });
    clearInterval(tick);
    $('#rec-abort-start').disabled = false;
    $('#rec-abort-cancel').disabled = true;
    if (rec.error_type === 'cancelled') {
      out.innerHTML = `<div class="alert alert-warn">Request cancelled after ${fmtMs(rec.response_time_ms)}. The browser closed the connection; the UI stays responsive.</div>`;
    } else if (rec.success) {
      out.innerHTML = `<div class="alert alert-ok">Completed: HTTP ${rec.status_code} in ${fmtMs(rec.response_time_ms)} (measured) for a ${fmtMs(delay)} simulated delay.</div>`;
    } else {
      out.innerHTML = `<div class="alert alert-err">${esc(rec.error_message)}</div>`;
    }
  }

  /* Automatic retry with exponential backoff (terminal view). */
  async function backoffDemo() {
    const out = $('#rec-backoff-out');
    const btn = $('#rec-backoff-run');
    btn.disabled = true;
    out.innerHTML = '';
    const add = (t, c = '') => { out.insertAdjacentHTML('beforeend', `<div class="${c}">${esc(t)}</div>`); out.scrollTop = out.scrollHeight; };
    add('$ GET /api/recovery/flaky?fail=3  (max 4 retries)', 't-muted');
    const rec = await executeRequest({
      scenario: 'intermittent', url: `/api/recovery/flaky?session=${sessionKey()}&fail=3`, timeoutMs: 5000, retries: 4, autoRetry: true,
      onEvent: (evt) => {
        const r = evt.result;
        if (evt.type === 'attempt') add(`attempt ${evt.attempt + 1}: ${r.status_code || r.error_type}  ${fmtMs(r.response_time_ms)}`, r.success ? 't-ok' : 't-err');
        else add(`  backoff ${evt.wait} ms  (300 x 2^${evt.attempt - 1} + jitter, or Retry-After)`, 't-warn');
      },
    });
    add(rec.success ? `$ recovered after ${rec.retry_count} retries, total ${fmtMs(rec.total_time_ms)}` : `$ gave up after ${rec.retry_count} retries`, rec.success ? 't-ok' : 't-err');
    btn.disabled = false;
  }

  /* Offline fallback using Cache Storage / Service Worker. */
  async function offlineLoad() {
    const out = $('#rec-offline-out');
    out.innerHTML = '<span class="loader">Loading catalog...</span>';
    const render = (payload, banner, cls) => {
      out.innerHTML = `<div class="alert ${cls}">${banner}</div>
        <ul>${payload.data.products.map((p) => `<li>${esc(p.name)} - $${Number(p.price)}/mo</li>`).join('')}</ul>
        <p class="muted small">Data generated at ${esc(payload.data.generated_at)}</p>`;
    };
    if (WFL.state.simOffline) {
      const cached = await cachedFallback();
      if (cached) render(cached, '<b>Simulated offline:</b> request not sent. Showing cached copy from Cache Storage.', 'alert-cli');
      else out.innerHTML = '<div class="alert alert-cli"><b>Simulated offline</b> and no cached copy yet. Turn simulated offline off and load once to populate the cache.</div>';
      return;
    }
    try {
      const res = await fetch('/api/demo/catalog');
      const payload = await res.json();
      if (res.headers.get('X-Served-By') === 'service-worker-cache') {
        render(payload, '<b>Actual network failure:</b> the Service Worker served the last cached copy.', 'alert-warn');
      } else {
        // Store a copy ourselves too (works even before the SW takes control).
        try { const c = await caches.open('wfl-data-v1'); await c.put('/api/demo/catalog', new Response(JSON.stringify(payload), { headers: { 'Content-Type': 'application/json' } })); } catch (e) { /* ignore */ }
        render(payload, '<b>Online:</b> fresh data from the server. A copy has been cached for offline use.', 'alert-ok');
      }
    } catch (e) {
      const cached = await cachedFallback();
      if (cached) render(cached, '<b>Network error:</b> showing cached data instead.', 'alert-warn');
      else out.innerHTML = `<div class="alert alert-err">Could not load the catalog and no cached copy exists. (${esc(e.message)})</div>`;
    }
  }

  /* =======================================================
     INIT
     ======================================================= */
  WFL.initSimulator = () => {
    renderScenarioGrid();
    selectScenario('normal');
    ['delay', 'timeout', 'failrate'].forEach(bindPair);
    $('#scenario-grid').addEventListener('click', (e) => { const b = e.target.closest('.scenario'); if (b) selectScenario(b.dataset.key); });
    $('#sim-form').addEventListener('submit', runSimulation);
    $('#btn-cancel-run').addEventListener('click', () => runController && runController.abort());
    $('#btn-reset').addEventListener('click', resetLab);
    $('#sim-results').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sidx]');
      if (b) WFL.inspect(WFL.state.session[Number(b.dataset.sidx)]);
    });
    $('#insp-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sidx]');
      if (b) WFL.inspect(WFL.state.session[Number(b.dataset.sidx)], false);
    });
    $('#insp-detail').addEventListener('click', (e) => {
      const b = e.target.closest('[data-copy]');
      if (b) WFL.copy($('#' + b.dataset.copy).textContent);
    });
  };

  WFL.initRecovery = () => {
    $('#rec-compare-run').onclick = runComparison;
    $('#rec-manual-run').onclick = () => { manualSession = null; manualLoad(); };
    $('#rec-abort-start').onclick = abortStart;
    $('#rec-abort-cancel').onclick = () => abortCtl && abortCtl.abort();
    $('#rec-backoff-run').onclick = backoffDemo;
    $('#rec-offline-load').onclick = offlineLoad;
    $('#rec-offline-toggle').onclick = () => WFL.setSimOffline(!WFL.state.simOffline);
  };
})();

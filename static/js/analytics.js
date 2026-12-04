/* =========================================================
   analytics.js - Chart.js visualisations.
   Every chart is built from data returned by /api/stats or
   /api/analytics, i.e. from real stored simulation results.
   ========================================================= */
'use strict';

(function () {
  const instances = {};

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function statusColor(code) {
    code = Number(code) || 0;
    if (code === 0) return cssVar('--cli');
    if (code < 300) return cssVar('--ok');
    if (code < 500) return cssVar('--warn');
    return cssVar('--err');
  }

  function baseOptions(extra = {}) {
    const text = cssVar('--muted');
    const grid = cssVar('--border');
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400 },
      plugins: {
        legend: { labels: { color: text, boxWidth: 10, boxHeight: 10, font: { size: 11 } } },
        tooltip: { backgroundColor: cssVar('--text'), titleColor: cssVar('--bg'), bodyColor: cssVar('--bg'), padding: 10, cornerRadius: 6 },
      },
      scales: {
        x: { ticks: { color: text, font: { size: 11 } }, grid: { color: grid, drawTicks: false }, border: { color: grid } },
        y: { ticks: { color: text, font: { size: 11 } }, grid: { color: grid, drawTicks: false }, border: { color: grid }, beginAtZero: true },
      },
      ...extra,
    };
  }

  /** Create (or recreate) a chart. Shows a message when Chart.js or data is unavailable. */
  function draw(canvasId, config, isEmpty, emptyText = 'No data yet - run some simulations.') {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const box = canvas.parentElement;
    box.querySelectorAll('.chart-empty').forEach((n) => n.remove());
    if (instances[canvasId]) { instances[canvasId].destroy(); delete instances[canvasId]; }
    if (typeof window.Chart === 'undefined') {
      box.insertAdjacentHTML('beforeend', '<div class="chart-empty">Chart library could not be loaded (offline on first visit?). Data is still shown in the tables.</div>');
      return;
    }
    if (isEmpty) {
      box.insertAdjacentHTML('beforeend', `<div class="chart-empty">${WFL.esc(emptyText)}</div>`);
      return;
    }
    instances[canvasId] = new window.Chart(canvas, config);
  }

  function statusLabel(code) { return Number(code) === 0 ? 'No response' : String(code); }

  /* ---------- dashboard ---------- */
  function renderDashboard(stats) {
    const series = stats.response_series;
    draw('chart-dash-latency', {
      type: 'line',
      data: {
        labels: series.map((r) => '#' + r.id),
        datasets: [{
          label: 'Measured response time (ms)',
          data: series.map((r) => r.response_time_ms),
          borderColor: cssVar('--text'),
          backgroundColor: 'transparent',
          borderWidth: 1.5,
          tension: 0.25,
          pointRadius: 3.5,
          pointBackgroundColor: series.map((r) => statusColor(r.status_code)),
          pointBorderColor: series.map((r) => statusColor(r.status_code)),
        }],
      },
      options: baseOptions({
        plugins: {
          ...baseOptions().plugins,
          legend: { display: false },
          tooltip: { ...baseOptions().plugins.tooltip, callbacks: { afterLabel: (ctx) => `${series[ctx.dataIndex].scenario} - HTTP ${statusLabel(series[ctx.dataIndex].status_code)}` } },
        },
      }),
    }, series.length === 0);

    const dist = stats.status_distribution;
    draw('chart-dash-status', {
      type: 'doughnut',
      data: {
        labels: dist.map((d) => statusLabel(d.status_code)),
        datasets: [{ data: dist.map((d) => d.count), backgroundColor: dist.map((d) => statusColor(d.status_code)), borderColor: cssVar('--surface'), borderWidth: 2 }],
      },
      options: { ...baseOptions(), scales: {}, cutout: '62%', plugins: { ...baseOptions().plugins, legend: { position: 'right', labels: baseOptions().plugins.legend.labels } } },
    }, dist.length === 0);
  }

  /* ---------- analytics page ---------- */
  async function renderAnalytics() {
    let a;
    try {
      a = (await WFL.api('/api/analytics')).data;
    } catch (e) {
      WFL.$('#an-table').innerHTML = `<tr class="empty"><td colspan="8">Could not load analytics: ${WFL.esc(e.message)}</td></tr>`;
      return;
    }
    WFL.$('#an-total').textContent = a.total;
    WFL.$('#an-avg').textContent = WFL.fmtMs(a.latency.avg_ms);
    WFL.$('#an-min').textContent = WFL.fmtMs(a.latency.min_ms);
    WFL.$('#an-max').textContent = WFL.fmtMs(a.latency.max_ms);

    const ps = a.per_scenario;
    const fg = cssVar('--text');
    draw('chart-an-scenario', {
      type: 'bar',
      data: {
        labels: ps.map((s) => WFL.scenarioName(s.scenario)),
        datasets: [
          { label: 'Avg', data: ps.map((s) => s.avg_ms), backgroundColor: fg, borderRadius: 3 },
          { label: 'Min', data: ps.map((s) => s.min_ms), backgroundColor: cssVar('--border-strong'), borderRadius: 3 },
          { label: 'Max', data: ps.map((s) => s.max_ms), backgroundColor: cssVar('--muted'), borderRadius: 3 },
        ],
      },
      options: baseOptions(),
    }, ps.length === 0);

    draw('chart-an-sf', {
      type: 'doughnut',
      data: {
        labels: ['Successful', 'Failed'],
        datasets: [{ data: [a.success_vs_failure.successful, a.success_vs_failure.failed], backgroundColor: [cssVar('--ok'), cssVar('--err')], borderColor: cssVar('--surface'), borderWidth: 2 }],
      },
      options: { ...baseOptions(), scales: {}, cutout: '62%' },
    }, a.total === 0);

    const dist = a.status_distribution;
    draw('chart-an-status', {
      type: 'bar',
      data: {
        labels: dist.map((d) => statusLabel(d.status_code)),
        datasets: [{ label: 'Requests', data: dist.map((d) => d.count), backgroundColor: dist.map((d) => statusColor(d.status_code)), borderRadius: 3 }],
      },
      options: baseOptions({ plugins: { ...baseOptions().plugins, legend: { display: false } } }),
    }, dist.length === 0);

    const tl = a.timeline;
    draw('chart-an-timeline', {
      type: 'line',
      data: {
        labels: tl.map((r) => WFL.fmtTime(r.created_at)),
        datasets: [{
          label: 'Measured latency (ms)',
          data: tl.map((r) => r.response_time_ms),
          borderColor: cssVar('--border-strong'),
          borderWidth: 1,
          pointRadius: 3,
          pointBackgroundColor: tl.map((r) => statusColor(r.status_code)),
          pointBorderColor: tl.map((r) => statusColor(r.status_code)),
          stepped: false,
        }],
      },
      options: baseOptions({
        plugins: {
          ...baseOptions().plugins,
          legend: { display: false },
          tooltip: { ...baseOptions().plugins.tooltip, callbacks: { afterLabel: (ctx) => `${tl[ctx.dataIndex].scenario} - HTTP ${statusLabel(tl[ctx.dataIndex].status_code)}` } },
        },
        scales: { ...baseOptions().scales, x: { ...baseOptions().scales.x, ticks: { display: false } } },
      }),
    }, tl.length === 0);

    WFL.$('#an-table').innerHTML = ps.length ? ps.map((s) => {
      const rate = s.count ? (s.successful / s.count * 100).toFixed(1) : '0.0';
      return `<tr>
        <td>${WFL.esc(WFL.scenarioName(s.scenario))}</td>
        <td class="num">${s.count}</td>
        <td class="num">${rate}%</td>
        <td class="num">${WFL.fmtMs(s.avg_ms)}</td>
        <td class="num">${WFL.fmtMs(s.min_ms)}</td>
        <td class="num">${WFL.fmtMs(s.max_ms)}</td>
        <td class="num">${WFL.fmtMs(s.avg_configured_delay_ms)}</td>
        <td class="num">${s.total_retries}</td>
      </tr>`;
    }).join('') : '<tr class="empty"><td colspan="8">No stored simulations yet.</td></tr>';
  }

  WFL.charts = { renderDashboard, statusColor };
  WFL.pages.analytics = renderAnalytics;
})();

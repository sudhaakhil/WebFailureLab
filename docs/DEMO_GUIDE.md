# Five-Minute Live Demonstration Guide

## Before the demo (2 minutes, do it once)

1. `python app.py` → open `http://127.0.0.1:5000`.
2. **History → Clear history** for a clean start (optional).
3. Open **Recovery Lab → Offline fallback → Load catalog** once, so a cached copy exists.
4. Make sure **Simulated offline** in the sidebar is OFF.
5. Keep VS Code open beside the browser, with `simulator.py` and `static/js/simulator.js` ready.

---

## 0:00 – 0:30 · Introduction

> "WebFailure Lab shows how websites behave when networks and servers fail. Every experiment is a real HTTP request from the browser to Flask, and every number on the dashboard comes from SQLite."

Point at the sidebar: Dashboard, Lab, Inspector, Recovery, Analytics, Troubleshooter, History, Learning Center.

## 0:30 – 1:45 · Simulation Lab

1. Select **Normal connection** → **Run**. The terminal shows `<- 200 ~5 ms measured`.
2. Select **Slow network**, set the delay to **2000** → **Run**.
   > "Configured delay 2.00 s is the *simulated* condition. Measured is about 2.01 s: the extra time is real processing and transfer."
3. Select **Not found** → **Run** → a 404 in amber. Note that it is **not retried**.
   > "Retrying a 404 is pointless: the same request will fail again."
4. Select **Service unavailable** with retries = 2 → **Run**. The log shows `transient failure - retry 1/2 in 1000 ms`.
   > "503 is transient, so the client retries with backoff and honours the server's Retry-After header."

## 1:45 – 2:30 · Intermittent failure (the key result)

1. Select **Random intermittent failure**, 10 requests, failure rate 50%, **auto-retry OFF** → Run. About half fail.
2. Turn **auto-retry ON** with 3 retries → Run. Almost all succeed.
   > "Same unreliable server. Limited retries with exponential backoff turn it into a reliable experience."

## 2:30 – 3:00 · Client timeout + Inspector

1. Select **Client-side timeout**, timeout 1000 ms → Run. The status shows a purple **timeout** badge.
2. Click **Inspect**: method, URL, status `No HTTP response (timeout)`, measured ≈1000 ms, headers, empty body, error details. Click **Copy response**.

## 3:00 – 3:50 · Recovery Lab

1. **Run comparison**. On the left, the naive client crashes: `TypeError: Cannot read properties of undefined`. On the right, the resilient client shows "Recovered after 2 retries" with the data.
   > "This is the difference between an app with error handling and one without."
2. **Request cancellation**: Start the 8 s request and click **Cancel** after 2 s. It is aborted and the UI stays responsive.
3. Toggle **Simulated offline** → **Load catalog**. The purple banner says the request was not sent and cached data is shown.
   > "Simulated offline is a JavaScript flag. Real offline, when the Wi-Fi is off, shows a red banner and the Service Worker serves the cache."
   Turn simulated offline OFF again.

## 3:50 – 4:30 · Dashboard, Analytics, Troubleshooter

1. **Dashboard**: the totals, success rate and charts have updated from the runs just made.
2. **Analytics**: per-scenario avg/min/max shows the slow scenario towering over the rest.
3. **AI Troubleshooter**: pick the 503 → **Analyze**. You get the explanation, causes, fixes, prevention and copyable code. Point at the badge "Built-in rules (no API key)".
   > "With a Gemini key in `.env`, the server asks Gemini. The key never reaches the browser, and if it fails we fall back to the rules."

## 4:30 – 5:00 · History, export, tests

1. **History**: filter by `5xx`, search `timeout`, open a **Report** (printable HTML), then **Export CSV**.
2. In the terminal: `python -m pytest -q` → **56 passed**.
   > "Every endpoint, status code, delay, retry rule, calculation and export is covered by automated tests."

---

## Backup answers if something goes wrong

| Situation | What to say or do |
|---|---|
| Charts blank, "Chart library could not be loaded" | "No internet for the CDN. The app degrades gracefully: the numbers are still in the cards and tables." This is graceful degradation in action. |
| Port 5000 in use | Change the port at the bottom of `app.py` and restart. |
| Accidentally left simulated offline ON | Every simulation fails with a purple *offline (sim)* badge. Toggle it off in the sidebar. |

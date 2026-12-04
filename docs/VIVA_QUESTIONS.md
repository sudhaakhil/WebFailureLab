# Viva Questions and Answers

## A. Project and architecture

**1. What is WebFailure Lab in one sentence?**
It is an interactive web application that sends real HTTP requests to a Flask server configured to fail in controlled ways (slow responses, 4xx/5xx errors, timeouts, offline), so you can observe, measure and recover from those failures.

**2. Why is this a client-server application and not just a static page?**
Every simulation is a `fetch()` call to a Flask endpoint, and Flask returns the real status code and headers. Results are POSTed back and stored in SQLite, and the dashboard reads aggregates computed by SQL. Nothing in the analytics is hardcoded.

**3. Explain the three tiers.**
Presentation is HTML/CSS/JavaScript in the browser. Application logic is Flask (`app.py`, `simulator.py`, `troubleshooter.py`). Data is SQLite (`database.py`, `webfailurelab.db`).

**4. Why Flask and SQLite instead of Node.js and MySQL?**
Flask is lightweight, readable and easy to explain. SQLite is a file-based database that needs no server process, so the project runs on any Windows machine with `pip install -r requirements.txt` and `python app.py`.

**5. Why did you not use React?**
The requirement was vanilla JavaScript. It also shows that we understand the DOM, `fetch`, events and state management without a framework. The app is a single HTML page with hash-based routing (`#dashboard`, `#lab`...).

## B. HTTP

**6. Difference between 401 and 403?**
401 Unauthorized means the client is not authenticated, so the server does not know who you are; it sends a `WWW-Authenticate` header. 403 Forbidden means the server knows who you are but you do not have permission.

**7. Difference between 500, 503 and 504?**
500 is an unexpected server bug or exception. 503 means the server is temporarily overloaded or in maintenance and may send `Retry-After`. 504 means a gateway or proxy did not get a timely answer from the upstream server.

**8. What is HTTP 429 and how should a client react?**
"Too Many Requests" means the client exceeded a rate limit. The client should wait, honour the `Retry-After` header, and retry with exponential backoff. It should also reduce the request rate, for example with debouncing or caching.

**9. Why does the lab use status code 0?**
0 is not an HTTP status. We use it to mean "no HTTP response was received", which covers client timeouts, offline mode and network errors. In those cases `fetch()` rejects instead of resolving.

**10. Does `fetch()` reject on a 404 or 500?**
No. `fetch()` only rejects on network failures or abort. For HTTP errors it resolves with `res.ok === false`, so the code must check `res.ok` or `res.status`. The naive client in the Recovery Lab crashes because it skips this check.

**11. What are request and response headers? Give examples from your project.**
They are key-value metadata. Request: `Accept: application/json`, `X-Request-Id`. Response: `Content-Type`, `Cache-Control: no-store`, `Retry-After`, `WWW-Authenticate`, and our custom `X-Simulated-Scenario`.

## C. Timing, timeouts and retries

**12. How do you measure response time?**
`performance.now()` is read before `fetch()` and again after the body has been read, and the difference is the measured latency. `performance.now()` is a high-resolution, monotonic clock, so it is better suited to this than `Date.now()`.

**13. Why are "simulated delay" and "measured time" shown separately?**
The simulated delay is the condition we configured (the server sleeps N ms). The measured time is what the browser actually observed. Measured is always a little higher because of network, processing and serialisation overhead. Showing both keeps the experiment honest.

**14. How is a client-side timeout implemented?**
`fetch` has no timeout option. We create an `AbortController`, start `setTimeout(() => controller.abort(), timeoutMs)`, and pass `controller.signal` to `fetch`. If the timer fires first, fetch rejects with `AbortError`, and we record it as `timeout`.

**15. How do you tell a timeout apart from a user cancellation, when both use abort()?**
A `timedOut` flag is set only inside the timer callback. If the abort happened and the flag is true, it is a timeout. Otherwise the user cancelled through the external signal.

**16. What is exponential backoff? What delays does your app use?**
The wait between retries doubles each time: 300 ms × 2^attempt (300, 600, 1200, 2400...), capped at 4 s, plus random jitter. If the server sends `Retry-After`, we wait at least that long (capped at 3 s).

**17. Why add jitter?**
Without jitter, thousands of clients that failed at the same moment would all retry at the same moment, causing a "thundering herd" that knocks the server down again. Randomness spreads the retries out.

**18. Which failures do you retry and which do you not? Why?**
We retry 429, 503, 504, timeouts and network errors, because they are transient. We never auto-retry 400/401/403/404, because the same request will fail again. We do not retry 500 by default either, because it may be a deterministic bug and the request may not be idempotent.

**19. Why limit the number of retries?**
Unlimited retries waste resources, keep the user waiting forever, and can amplify an outage. The lab allows at most 5 retries, enforced in both the UI and the server-side validation.

**20. What is idempotency and why does it matter for retries?**
An operation is idempotent if repeating it has the same effect as doing it once (GET, PUT, DELETE). Retrying a non-idempotent POST, such as a payment, could duplicate it, so it needs idempotency keys.

## D. Offline, caching and Service Workers

**21. What is a Service Worker?**
It is a JavaScript worker that runs in the background, separate from the page. It intercepts the page's network requests (`fetch` event) and can answer them from Cache Storage. Its lifecycle is register → install → activate → fetch.

**22. What caching strategies does your Service Worker use?**
The app shell (HTML/CSS/JS) is network-first with a cache fallback. The demo catalog is network-first with a cache fallback, adding an `X-Served-By: service-worker-cache` header. Chart.js from the CDN uses stale-while-revalidate. Simulation and history API calls are not intercepted at all.

**23. Why does the Service Worker not cache simulation responses?**
A cached 200 would hide a real 503 or timeout, and the experiment would become meaningless. The simulation endpoints also send `Cache-Control: no-store`.

**24. Difference between simulated offline and actual offline in your app?**
Simulated offline is a JavaScript flag. The request engine refuses to send the request (`error_type: offline_simulated`), while the real network and Service Worker keep working. Actual offline means the browser's `navigator.onLine` is false and the `offline` event fires. A red banner appears, fetch rejects (`offline_real`), and the Service Worker serves cached files. Both are labelled differently in the UI and in the data.

**25. Why is `/sw.js` served from the root and not from `/static/js/`?**
A Service Worker's scope is limited to its own path and below. Served from `/static/js/sw.js`, it could only control `/static/js/*`. Serving it at `/sw.js` gives it scope over the whole app.

**26. What happens to results produced while the server is unreachable?**
They are queued in `localStorage` and automatically POSTed when the browser fires the `online` event or the next save succeeds.

## E. Backend, database and security

**27. How do you prevent SQL injection?**
Every query uses `?` placeholders with a parameter tuple, so user input is never concatenated into SQL. A test sends `' OR 1=1; DROP TABLE simulations; --` as a search term and verifies that nothing breaks.

**28. How is the Gemini API key protected?**
It lives only in `.env` on the server, which is git-ignored. Python reads it with `os.environ` and calls Gemini server-to-server. The browser only talks to `/api/troubleshoot`, and a test checks that the key never appears in any page or script.

**29. What happens if there is no API key or Gemini fails?**
`troubleshoot()` catches the error and returns the built-in rule-based explanation with `source: "rules"` and a `fallback_reason`. The app never depends on the key.

**30. How do you prevent resource abuse?**
Delays are clamped to 10 s, runs to 20 requests, retries to 5 and timeouts to 15 s. Batch saves allow 50 items and bodies are truncated to 20,000 characters. The flaky endpoint's in-memory state is bounded to 500 sessions.

**31. How do you prevent XSS?**
The frontend escapes every dynamic value with `WFL.esc()` before inserting it into HTML. The report page uses Jinja2 auto-escaping, and a test injects `<script>` into an error message and checks that it is escaped.

**32. What is CSV injection and how did you handle it?**
A cell beginning with `=`, `+`, `-` or `@` can be executed as a formula by Excel. The export prefixes such error messages with `'`.

**33. How is the database created?**
`Database.__init__` runs `CREATE TABLE IF NOT EXISTS` and creates indexes on every start, so the file is created automatically on first launch.

## F. Testing and results

**34. How did you test the project?**
56 automated pytest tests use Flask's test client with a temporary database for each test. They cover every status code, real delays, bounded inputs, the intermittent rates, flaky recovery, retry logic, validation, persistence across restarts, filters, injection safety, delete and clear, the dashboard and analytics maths, CSV, the HTML report, troubleshooter rules, Gemini fallback and key secrecy. The UI was then checked manually in the browser on desktop and mobile widths.

**35. What did the intermittent experiment show?**
With a 50% failure rate and no retry, 2 of 8 requests succeeded in our run. With auto-retry (3 retries) all 8 succeeded. Limited retries with backoff turn an unreliable service into a reliable experience.

**36. Limitations?**
The app runs on localhost, so real-world latency (DNS, TLS, distance) is not modelled. It uses one SQLite file with no authentication. The Flask development server is not meant for production. Charts need internet on the very first visit unless Chart.js is placed in `static/js/vendor/`.

**37. Future enhancements?**
Circuit breaker pattern, WebSocket and streaming failure scenarios, packet-loss or bandwidth throttling with a proxy, multi-user accounts, a Docker deployment, comparison reports between runs, and integration with real monitoring tools.

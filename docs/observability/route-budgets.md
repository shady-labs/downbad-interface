# Browser route budgets

This optional [#46](https://github.com/shady-labs/downbad-interface/issues/46) lab measures local route loads and a first interaction. Production traffic, network latency, authentication and field Web Vitals require separate evidence. Keep CI advisory.

## Reproduce

Use a disposable checkout with Node 24, npm and Chrome installed. The optional Playwright dependency stays out of the app and lockfile.

```sh
npm ci --ignore-scripts
npm run build
npm install --no-save --package-lock=false --ignore-scripts playwright@1.61.1
node scripts/benchmark-routes.ts > routes.jsonl
```

Compare two local checkouts on the same hardware. Build each separately. Copy the same `scripts/benchmark-routes.ts` and `scripts/route-fixtures.ts` into the older checkout if missing. Save results under different filenames. Run one build at a time. With Playwright already installed separately, set `PLAYWRIGHT_MODULE` to its absolute `index.mjs` path. Use `--smoke` for a single desktop check of every fixture, or `--matrix` to run the full timing schedule for every fixture.

- Each build uses two Express listeners on random loopback ports. The synthetic API serves radar, a public status page and a signed-in workspace session. Chrome blocks external DNS resolution. Every session starts in its own disposable browser context. No login, real monitors, credentials, deployments or writes are needed. The benchmark leaves `/demo` untouched.
- Each route has ten synthetic services. Full history has 24 recent checks, with 24, 28, 30 and 90 buckets for supported public ranges. Empty keeps the services and omits measurements. Sparse keeps one in four samples. Stale moves the last check back one hour.
- The default run discards a full cold and warm desktop pair per route, then exercises empty, sparse and stale histories once each at desktop 1×. For full history, each route and width gets three independent sessions at 1× and three at 4× in alternating order. Cold loads use an empty browser cache. Warm loads return via a blank document in the same context. Both exercise the production assets and API gateway. Phone runs emulate viewport and touch input on desktop Chrome.
- Each row records initial paint, largest paint, layout shift, long tasks, heap and requests after the route selector and fonts are ready plus 150 ms. Counts include the navigation and resource entries including cache hits. Asset bytes sum Resource Timing transfer sizes under `/assets/` with Chrome's estimated header allowance. These local uncompressed numbers exclude HTML and API transfer. Avoid comparing them to the gzip estimates in [#45](https://github.com/shady-labs/downbad-interface/issues/45).
- Input timing runs from the click event timestamp to the second animation frame, using a mouse or tap. Radar switches from Live to 24h, status switches from 90d to 24h, and Monitors opens New monitor without submitting. The script also asserts the selected timeframe or destination. The frame measurement excludes time before the click and may end before the destination loads. It cannot establish field INP.
- Heap samples reflect used JS heap before input, without forced collection. Retained documents and collection timing affect warm readings. Use a long-running profile before drawing conclusions about leaks.

## Monitoring polish recheck · 29 December 2026

Each measured route loaded three fewer assets after moving the small guide, analytics and local Delhi scripts out of the React split build. The scripts retain their URLs and each now loads in one request. Previously, shared constants and helpers created extra imports. React routes still share their runtime and feature chunks. Cache policy and polling intervals are unchanged.

The table compares the monitoring polish working tree before and after the build change (`main.js` SHA-256 prefixes `0a0b030e2f53` and `816ffe5a9fdd`). The two builds ran separately with the default schedule above on the same Apple M5, Chrome 159.0.8154.113 and Node 24.24.0. Each completed 90 navigations. An independent baseline on `5cc8ac2` also reproduced the original request counts. The local machine was shared, with no simultaneous chart soak during these two route runs. Background work and parallel edits to copy prevent attributing small timing differences to bundling.

| Route | Requests | Cold asset bytes | Warm asset bytes | 4× FCP ms, desktop / touch | 4× LCP ms, desktop / touch | 4× input ms, desktop / touch |
|---|---|---|---|---|---|---|
| radar | 25 → 22 | 408776 → 407150 | 91197 → 91082 | 96 / 96 → 96 / 60 | 96 / 96 → 96 / 60 | 49 / 46 → 49 / 57 |
| Public status | 19 → 16 | 329069 → 327532 | 56053 → 55938 | 100 / 144 → 100 / 136 | 100 / 144 → 100 / 136 | 49 / 52 → 44 / 54 |
| Monitors | 39 → 36 | 490209 → 487999 | 94548 → 94433 | 500 / 488 → 500 / 400 | 748 / 760 → 724 / 756 | 96 / 81 → 95 / 82 |

Cold full-history medians stayed inside the timing, layout and byte budgets. Maximum median layout shift was 0.0327 and each route had at most one median long task. Warm asset transfers held at 7, 6 and 7. The repeatable benefit is fewer requests. Desktop first paint stayed flat. Monitors still records **36 requests against 35 advisory**. Keep the threshold and check a real network waterfall before trading away shared code or lazy loading. To roll back the build change, restore the former entry grouping and update the standalone bundle regression in `tests/architecture.test.ts` together.

An additional standalone 90-navigation run with no parallel local builds confirmed the same counts. During the run the machine had a median 78.65% CPU idle across 39 samples. At 4× slowdown the cold desktop / touch median first paints were 64 / 92 ms on radar, 92 / 132 ms on status and 392 / 396 ms on Monitors. The Monitors waterfall includes separate workspace and monitor modules, the session check, the approval count and the monitor list. No duplicate data request appeared. Keep the 35-request target advisory. These are loopback measurements.

## Original matched lab

Node 24.24.0, Playwright 1.61.1, Chrome 159.0.8154.113 headless, Apple M5, macOS ARM64. Light theme, en-US, UTC, 1440 × 900 desktop and 390 × 900 touch. No network throttle. The production builds compare `d2dc77b` against the working tree built on 27 December 2026 at 13:10:09 UTC. SHA-256 prefixes for `main.js` were `025d1a93df58` and `b7a7b9073265`. A separate radar idle test shared the host. Treat small differences as noise and rerun in isolation before acting on a regression.

There were 90 recorded navigations per build, including 18 edge-case checks. Values below are independent medians of three full-history sessions. Arrows show baseline → candidate. A single value means both matched at the displayed precision. All times are in milliseconds.

### Cold loads and first interaction

| Route | Width | CPU | FCP | LCP | CLS | Long tasks | Task time | Input |
|---|---|---|---|---|---|---|---|---|
| /radar | 1440 | 1× | 32 → 40 | 32 → 40 | 0.1819 → 0.0011 | 0 | 0 | 36 |
| /radar | 1440 | 4× | 60 → 100 | 60 → 100 | 0.1819 → 0.0011 | 1 | 52 → 61 | 74 → 46 |
| /radar | 390 | 1× | 28 | 28 | 0.126 → 0 | 0 | 0 | 50 → 49 |
| /radar | 390 | 4× | 64 → 92 | 64 → 92 | 0.126 → 0 | 1 | 50 → 56 | 71 → 47 |
| /status/lab | 1440 | 1× | 64 → 60 | 64 → 60 | 0.0073 | 0 | 0 | 34 → 33 |
| /status/lab | 1440 | 4× | 104 → 100 | 104 → 100 | 0.0051 → 0.0058 | 1 | 53 → 51 | 44 → 43 |
| /status/lab | 390 | 1× | 60 → 68 | 60 → 68 | 0.0327 | 0 | 0 | 50 → 49 |
| /status/lab | 390 | 4× | 148 → 144 | 148 → 144 | 0.0327 | 1 | 52 → 51 | 53 → 54 |
| /app#monitors | 1440 | 1× | 364 → 376 | 656 → 660 | 0 | 0 | 0 | 44 |
| /app#monitors | 1440 | 4× | 416 → 520 | 744 → 740 | 0 | 0 | 0 | 91 → 92 |
| /app#monitors | 390 | 1× | 364 → 368 | 656 → 660 | 0.0062 → 0 | 0 | 0 | 50 |
| /app#monitors | 390 | 4× | 404 → 396 | 756 → 752 | 0.0087 → 0 | 0 | 0 | 87 |

### Cache behavior and memory

Desktop 1× medians. Asset entries include cache hits. Transfers count the asset entries with positive transfer size. Requests include all recorded resources and the document.

| Route | Cache | Asset bytes | Asset entries | Transfers | Requests | Heap MiB |
|---|---|---|---|---|---|---|
| /radar | cold | 399976 → 402315 | 18 → 19 | 18 → 19 | 20 → 21 | 3.4 → 3.5 |
| /radar | warm | 88923 → 89674 | 18 → 19 | 7 | 20 → 21 | 6.2 |
| /status/lab | cold | 325220 → 325427 | 14 | 14 | 16 | 5.3 |
| /status/lab | warm | 54522 → 54848 | 14 | 6 | 16 | 10.0 → 10.2 |
| /app#monitors | cold | 476960 → 479146 | 29 → 30 | 29 → 30 | 33 → 34 | 3.6 |
| /app#monitors | warm | 92479 → 92963 | 29 → 30 | 7 | 33 → 34 | 6.0 |

## Proposed advisory thresholds

Apply to medians at either width on comparable hardware. Repeat a breach in isolation before treating it as a regression. Track bytes and request counts for each deployable route. Track the paint and interaction limits on cold 4× runs.

| Route | Cold / warm asset KiB | Requests | FCP ms | LCP ms | CLS | Long tasks | Input ms |
|---|---|---|---|---|---|---|---|
| radar | 410 / 100 | 23 | 150 | 200 | 0.10 | 1 | 100 |
| Public status | 340 / 65 | 18 | 230 | 270 | 0.10 | 2 | 100 |
| Monitors | 490 / 105 | 35 | 650 | 900 | 0.10 | 2 | 150 |

The budgets allow roughly 5–20% growth in transfer and modest headroom for request counts. The timing limits allow for CPU and frame scheduling noise. The 0.10 layout shift goal applies even when the baseline misses it.

### Findings and next steps

1. **Reserving space stabilized radar.** Before setting a minimum height on the standalone radar page, an intermediate working build (`09ffffcee496`) reproduced the baseline shifts of 0.1819 on desktop and 0.126 on touch. The final candidate measured 0.0011 and zero. The 4× switch to 24h took 74 → 46 ms on desktop and 71 → 47 ms on touch.
2. **Repeat the slower paints on an idle host.** At 4×, radar first paint rose by 40 ms on desktop and 28 ms on touch. Desktop Monitors first paint rose 104 ms while largest paint moved by only 4 ms. Monitors and radar each added one asset request and under 2.5 KiB of cold transfer. All candidate medians stayed within these proposed budgets, with too few trials to attribute a performance change to a specific cause.
3. **Scope of evidence.** The empty, sparse and stale pairs completed at desktop 1×. Their full timing matrix, physical phones, previews, production caches, long-running memory stability and real user measurements remain untested here. The synthetic signed-in route covers the monitor list and its creation entry point. Other workspace views need separate fixtures.

This benchmark ships no browser code and has no CI gate. Remove the two lab scripts to retire it. If isolated repeats confirm a product regression, revert the associated UI change through a PR and rerun on the same fixture and browser version.

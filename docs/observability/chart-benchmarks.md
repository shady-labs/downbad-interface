# Radar chart performance

Local evidence for [#47](https://github.com/shady-labs/downbad-interface/issues/47) and [#48](https://github.com/shady-labs/downbad-interface/issues/48), 27 December 2026. See [route budgets](route-budgets.md) for separate load and payload measurements.

## Live to 90 days

Ten synthetic monitors render 240 Live columns or 900 daily columns. Each daily tooltip has two timestamps. The old chart constructed up to 1,800 localized date formats on a single range switch. Radar now shares one formatter across a series. Infrastructure shares one across the server metrics in each render. The next poll rechecks browser defaults, including the timezone.

| CPU | Median before | Median after | Range before | Range after | Long tasks before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| 4× slowdown | 176.5 ms | 50 ms | 162–193 ms | 50–68 ms | 12 → 1 |
| Regular | 50 ms | 33 ms | 49–51 ms | 33–34 ms | 0 → 0 |

The 4× median fell 72%, meeting the advisory budget of under 60 ms and at least 50% improvement. One slower switch still produced a long task. The timing runs from dispatching the 90d selection to the second animation frame. Display cadence affects this measure. It excludes network and initial load and cannot establish field INP.

### Reproduce the range benchmark

Use disposable checkouts on the same machine. Copy the same `scripts/benchmark-radar.ts` into the older checkout if absent. Run the builds separately. No production credentials or data are needed.

```sh
npm ci --ignore-scripts
npm run build
npm install --no-save --package-lock=false --ignore-scripts playwright@1.61.1
node scripts/benchmark-radar.ts --poll
```

Omit `--poll` for just the range benchmark and touch check. Both lab scripts also accept `PLAYWRIGHT_MODULE` with the absolute path of an existing Playwright `index.mjs`. External DNS is disabled in these Chrome sessions.

### Repeatable polling check

The optional run uses the normal ten-second timer and synthetic responses. It focuses the last 90d column, simulates a hidden page for eleven seconds and fails if another request starts while hidden. On resume, a 503 must display an alert and retain the 102 ms reading. The next scheduled response must clear the alert, show 117 ms in the accessible chart value and preserve keyboard focus. The script reports request count, resume delay and retry interval. It simulates document visibility in a disposable tab, so physical background throttling still needs a separate check.

The [29 December 2026 builds](route-budgets.md#monitoring-polish-recheck--29-december-2026) both made three requests. Each resumed within 3 ms and retried after 10 seconds (10,002 and 10,000 ms). The Live → 90d median held at 50 ms at 4× and 33 ms at 1× on both builds. No long tasks were observed during the measured switches. Both touch smoke checks passed. This short test does not repeat the ten-minute memory profile.

### Original range benchmark environment

- Node 24.24.0, Chrome 159.0.8154.113 headless, Playwright 1.61.1, Apple M5 on macOS ARM64. Baseline `d2dc77b` versus the isolated chart changes on that revision. The SHA-256 prefixes of `main.js` were `025d1a93df58` and `4860d5d57eba` respectively. An idle radar soak shared the host.
- The runner starts an Express site on loopback and intercepts the radar feed. It waits for the chart and fonts, then runs four Live → 90d switches in each of three new browser contexts per CPU setting. All 12 switches count, including the first. It checks column counts and counts long tasks starting during the measured interval.
- The desktop run uses graphite, 1440 × 900, en-US and America/New_York. A separate light 390 × 900 touch smoke uses fr-FR and Europe/Paris. Both compare the first and last tooltip with the former locale formatter, check accessible value text and dismiss with Escape. The phone check uses Chrome touch emulation.
- `node --test tests/chart-time.test.ts` checks daylight-saving boundaries, missing data, changed readings and shifted windows. Additional keyboard and touch checks covered both themes on home, radar, demo monitor detail, demo infrastructure and a synthetic public status page.

## Refresh work

The active range controls which data the chart compares. A new poll still updates the page clock, state and metadata. Only changed chart series need fresh labels and SVG work. A shifted end time must invalidate the timestamps even if every measured value is identical.

A separate exploratory Chrome profile compared formatter reuse alone (`main.js` prefix `14c54a84cebc`) against the chart changes above at 4× slowdown. It used the same ten monitors at 90d, shortened the browser timer to 450 ms and cycled through these four replies eight times each. The intervals below are approximate, measured from the fetch response to the first React commit, with the upper middle of eight rounded samples shown.

| Synthetic response | Timestamp formats before → after | Typical time before → after |
| --- | ---: | ---: |
| Identical | 1,800 → 0 | 12 → 4 ms |
| Server clock advances 10 seconds | 1,800 → 0 | 13 → 4 ms |
| Latest latency changes for one monitor | 1,800 → 180 | 12 → 6 ms |
| All window ends advance one minute | 1,800 → 1,800 | 12 → 13 ms |

Each run recorded 32 refresh commits, 14 additional clock commits and zero long tasks during those refreshes. The small difference on full shifts merits a repeat if it persists. The profile counted Intl format calls and React commits in the test browser only. It left application polling at its original cadence in the shipped code. The range benchmark above does not run this separate profile.

A visibility test simulated hiding the page for over ten seconds, restoring it, then hiding during a delayed request. The request aborted. At most one fetch was active, a failed refresh retained the snapshot and the next successful response showed the changed latency without losing keyboard focus. The page aged into stale and recovered. Changing the emulated timezone from UTC to Asia/Kolkata changed the displayed hour from 07:00 to 12:30 on the next poll.

### Ten-minute soak

A visible 90d radar page at 4× slowdown used the normal 10-second timer with the four response variants above. The first and last replies arrived 600.003 seconds apart. There were 61 replies including initial load, 664 total React commits including initial render, focus and clock updates, and one commit within 300 ms of each of the 60 scheduled replies. Two long tasks occurred during startup (52 and 50 ms). None occurred during scheduled refreshes. Keyboard focus survived, and the last accessible reading matched the fixture at 117 ms.

Chrome reported 4.14 MiB of used JS heap after forced collection near startup and 6.01 MiB after forced collection at the end, up 1.86 MiB before rounding. This includes the instrumentation retaining timing samples. Two readings cannot establish a leak or a plateau. Repeat after warmup with intermediate samples before drawing a memory conclusion.

## Rollback

If fresh data or a changed timezone stops reaching a chart, first remove the inner `Series` memo comparison in `RadarChart.tsx` and keep formatter reuse. If labels themselves differ, restore the prior per-timestamp formatter for radar and infrastructure. Repeat the locale tests, switch benchmark and visibility check. Neither rollback changes the API, stored data or polling interval.

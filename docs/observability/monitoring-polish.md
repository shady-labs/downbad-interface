# Monitoring polish checks

## Windows PC handoff

Use the setup prompt on a disposable Windows PC. Confirm the assistant identifies the intended PC and explains the browser handoff before acting. Decline once and check it stops. Then approve installation, handle UAC and choose the workspace yourself. Check the service and a new report on the exact approved server. Sign out and reboot separately. From a second machine, verify that the same server keeps reporting without another enrollment. Record timestamps and outcomes only. Do not share a code, terminal command or screenshot of a real workspace.

## Network interfaces

With simulated data, open Infrastructure by keyboard and expand Network interfaces. Compare incoming and outgoing traffic separately. Only a configured speed yields percentages. Exercise a stale report, unavailable counters, counter reset, missing slot, genuine zero and an older agent with no slots. Confirm the gateway drops capability headers on errors and unrelated routes. The same server’s aggregate history stays available.

## Browser evidence

Run `npm run build`, then set `PLAYWRIGHT_MODULE` to the absolute Playwright module path and run `MONITORING_SCREENSHOTS=docs/observability node scripts/check-monitoring.ts`. Local Chrome passed eight Light and Graphite layout checks including keyboard, narrow widths and zoom. The screenshots below use synthetic data.

| View | Light | Graphite |
| --- | --- | --- |
| Interfaces, desktop | [Light](interfaces-light-1366.png) | [Graphite](interfaces-graphite-1366.png) |
| Interfaces, mobile | [Light](interfaces-light-390.png) | [Graphite](interfaces-graphite-390.png) |
| PC setup, desktop | [Light](pc-handoff-light-1366.png) | [Graphite](pc-handoff-graphite-1366.png) |
| PC setup, mobile | [Light](pc-handoff-light-390.png) | [Graphite](pc-handoff-graphite-390.png) |

See the [route budgets](route-budgets.md) and [chart benchmarks](chart-benchmarks.md) for synthetic timings. The desktop handoff and actual Windows sign-out and reboot still require a physical test.

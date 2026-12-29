# Product cleanup · 29 Dec 2026

Review against [#150](https://github.com/shady-labs/downbad-interface/issues/150). IDs match the approved comparison. Each row describes the previous problem, the decision and a repeatable check. Use a disposable workspace for writes. Keep customer screens out of Git.

## Coverage

| ID | Entry and state | Change and check |
|---|---|---|
| 1 | Member · Add server | Replace the local default with a target choice. Follow remote setup and confirm the destination persists. |
| 2 | Member · both selected | Separate agent reporting from website coverage. Check the reminder before the first link in the same tab. |
| 3 | Member · paused alert | Edit in place. Verify ID and history survive and a stale second edit fails. |
| 4 | Member · server alert | Distinguish one server from all servers. Require confirmation before broadening webhook scope. |
| 5 | Editor · open incident | Put the current update first. Check that starting another incident remains separate. |
| 6 | Visitor · status | Separate published incidents from recorded checks. Review an active incident with healthy checks. |
| 7 | Visitor · short history | Show the recorded span. Check days before monitoring separately from days with missing checks. |
| 8 | Visitor · home | Mark examples and remove simulated recency. Verify the measured chart still carries its time. |
| 9 | Member · Connections | Separate keys and browser grants. Verify expiry, scope, last use and revocation independently. |
| 10 | Visitor · home | Trim the introduction. Check that monitoring, alerts and publication choices are clear. |
| 11 | Visitor · setup | Use the [three setup cards](setup-cards.md). Check direct dashboard links, AI prompt copying and the manual fallback. |
| 12 | Returning user · sign in | Move the old passkey under help. Review the destination and alternate sign-in after a failed prompt. |
| 13 | Signed out · /connect | Distinguish a valid installation request from a missing one. Verify no approval occurs at login. |
| 14 | Member · Infrastructure | Surface current readings near the host. Check a failed external check with an online agent. |
| 15 | Member · sidebar | Tone down the global action. Check the page action and footer at narrow widths. |
| 16 | Member · new monitor | Make an endpoint name optional. Check Infrastructure uses the server name and Edit permits a rename. |
| 17 | Member · monitor details | Split probe location from audience. Verify workspace visibility does not imply internal probing. |
| 18 | Member · Add uptime | Group settings. Check that creating and linking an existing target have distinct actions. |
| 19 | Member · new alert | Pick a source first. Verify missing requirements appear alongside the relevant choice. |
| 20 | Recipient · server email | Include fresh measurements when available. Check stale samples, sign-in guidance and opt-out with fixtures. |
| 21 | Editor · status services | Reduce repeated audience and preview controls. Confirm removal preserves the monitor. |
| 22 | Visitor · pilot | Identify the external GitHub check separately. Verify unrelated services remain unchanged. |
| 23 | Visitor · radar | Show scope, timing and probe location. Check chart scale guidance and the homepage subset. |
| 24 | Visitor · missing route | Serve branded HTML for page misses. Test API JSON and temporary upstream failure separately. |
| 25 | Visitor · /docs | Replace competing indexes with a task index. Check deep links and expandable details. |
| 26 | Visitor · /changelog | Group releases by date. Check earlier updates remain reachable and passkey guidance is current. |
| 27 | Operator · CLI help | Explain compatibility names and local logout. Check the remote revoke path under Connections. |
| 28 | Host · Windows | Use the Services display name and retain the command identifier. Check installer and help copy. |
| 29 | Assistant · setup skill | Separate volunteer instructions from ordinary monitoring. Run discovery and upgrade checks. |
| 30 | Admin · overview | Prioritize exceptions. Check missing data cannot produce a healthy summary. |
| 31 | Visitor · home | Quiet the background behind copy. Retain the pixel mark, dots and primary action in both themes. |
| 32 | Visitor · home | Keep one measured chart and a product task. Follow the radar and demo links. |
| 33 | Member · timestamps | Keep layout steady. Verify precise time by keyboard and pointer. |
| 34 | Member · deployment | Use one marker. Check sample counts, comparison and insufficient data. |
| 35 | Invited host · /delhi and /delhi/pilot | Lead with Windows PC guidance. Keep the skyline and optional checks visible. Only a private invite starts enrollment. |
| 36 | Member · alert without recipients | Show effective delivery first. Check opted-out recipients are excluded. |
| 37 | Member · changed target | Distinguish scheme, port and query changes without printing query values. |
| 38 | Member · draft alert | Preserve thresholds and events across compatible source switches. Check recipient review. |
| 39 | Member · monitor links | Use consistent protocol-aware labels. Compare list, detail, linked check and selector. |
| 40 | Member · matching labels | Disambiguate duplicate sources only. Check the selection against its receipt. |
| 41 | Member · no readings | Separate waiting, overdue and failed states. Check schedule and actual observation time. |
| 42 | Member · history failure | Keep the latest result. Retry history separately and verify only one chart state appears. |
| 43 | Member · Quick actions | Add GitHub import with the same access limits. Check demo and admin visits. |
| 44 | Member · GitHub Back | Restore safe steps in memory and recheck access. Inspect history for sensitive data. |
| 45 | Member · GitHub URL | Separate changing endpoints from leaving setup. Check both transitions. |
| 46 | Editor · status draft | Make keep and discard distinct. Check restoration feedback and clear on discard. |
| 47 | Visitor · narrow radar card | Stack results and wrap the period. Check full-width history at enlarged text. |
| 48 | Member · single project | Replace a bare root path with a readable service name. Check the proposed route before continuing. |
| 49 | Member · workspace label | Prefer display names. Check equal names remain distinguishable. |

## Recheck

Run npm test and npm run build. Use scripts/check-monitoring.ts and scripts/check-github-import.ts with Playwright. Check Light and Graphite on desktop and mobile, keyboard focus, reduced motion and 200% text. Use local API fixtures for denial, failure and empty states. Native passkey prompts, real delivery and physical devices require separate evidence. The comparison is a design reference, not proof of a live customer run.

[Light desktop](cleanup-light-1360.png) · [Light mobile](cleanup-light-390.png) · [Graphite desktop](cleanup-graphite-1360.png) · [Graphite mobile](cleanup-graphite-390.png). All four screenshots use sample data.

**Delhi guide** · [Light desktop](delhi-light-1360.png) · [Light mobile](delhi-light-390.png) · [Graphite desktop](delhi-graphite-1360.png) · [Graphite mobile](delhi-graphite-390.png). Keep the India Gate artwork, visible OS tabs, timing checks and printable guide.

# pninefive service cutover

[Technical epic](https://github.com/shady-labs/downbad-interface/issues/125) · [Compatibility](../compatibility.md) · [API runbook](https://github.com/shady-labs/downbad-infra/blob/master/docs/service-routing.md)

## Where to look during an incident

Start with [pilot status](https://pninefive.xyz/status/pilot). The additional status.pninefive.xyz address serves the same public snapshot. Both depend on the web deployment, hosting provider, API and database. Test DNS, HTTPS and a fresh snapshot on **each** address independently. An unavailable or overdue snapshot cannot establish recovery. If both are unreachable the release owner should post a sanitized, timestamped update to [GitHub Issues](https://github.com/shady-labs/downbad-interface/issues) and keep that thread updated until service returns. No workspace data belongs in a public update.

The status alias accepts the root, the pilot page, its read-only data endpoints and static resources. The canonical URL stays on the apex so existing links and incident anchors keep working. Badges and other customer pages stay on the apex. No analytics, dashboard, sign-in, admin session or authorized calls belong on the status host. Revert an alias independently. Never point it at a web revision without the public-only host guard.

## Verify and keep rollback available

| Owner | Route or identifier | Decision and evidence |
| --- | --- | --- |
| DNS and web | Apex, www, dashboard, guides, /v1, /mcp, approvals, heartbeat | Keep existing entry points. Verify www redirects to the same apex path. Keep host-only cookies. Check the original related-origins document and the optional sign-in window before changing web routing. |
| API | api.pninefive.xyz | Use as the production web upstream after HTTPS and direct health checks. Keep the old API available for restoration. Do not follow redirects with credentials. Keep the one 30-second scheduler on its independent route. |
| Monitoring | [radar](https://pninefive.xyz/radar/pninefive), /radar/down-bad, /radar/api, /radar/status | Keep both gateway aliases. The detail link identifies the measured path. An absent measuredPath denotes original-host history for these three checks. Never merge the two series. Roll back the selection in the [radar runbook](https://github.com/shady-labs/downbad-infra/blob/master/docs/radar.md). The dedicated status hostname is a separate availability check. |
| Operations | Mumbai and Singapore | Verify a signed reading from each correct region after TLS. Restore the prior verified host pair independently. Never translate missing observations into outages. |
| Messaging | alerts@pninefive.xyz | Require verified consent, accepted provider delivery and receiving-header evidence. Restore the prior verified sender on failure. |
| Identity | Original RP, existing browser, CLI and MCP sessions | Keep. A saved native key ends the automatic offer. Only native sign-in proves migration. Old keys and backup access remain available. |
| Release | Four GitHub names, Vercel project names, Go module, migration guard, release signatures, service names, storage, skill IDs and commands | Keep unchanged. Use signed upgrades and exact issuer checks. A new publisher would require separate provenance, CI, environment and rollback reviews. Do not move tokens or local state. |

Review on **27 January 2027** with the release owners. Inspect aggregate requests by route class only, scheduler and receipt freshness, DNS TTLs and TLS renewal, signed update adoption and God Mode passkey counts. Observe at least 30 days and two DNS TTLs. Account for offline devices, old clients and gaps in tracking. No automatic sunset. Require separate evidence and approval before retiring any route. Keep the private inventory with operators. Do not attach cookies, codes, raw requests or addresses to GitHub.

## Production checks · 27 December 2026 UTC

- Radar switched at 21:01:20 after two consecutive healthy observations per path. A slow sample held the switch without changing the 500 ms limit. All three apex series advanced. Existing pilot components and earlier check history stayed on the original series.
- The gateway uses api.pninefive.xyz. Ten successful runs in five minutes came from one scheduler. Both regional aliases returned signed results. Singapore used a private health check that was removed after one sample.
- [Public status](https://status.pninefive.xyz/) passed the HTTPS route checks on both published addresses after certificate propagation. The page, snapshots and assets returned 200. Private routes and unrelated slugs returned 404. No cookies or redirects were issued.
- The test inbox received verification, test, simulated outage and recovery once each. The recipient confirmed authentication checks passed. The opt-out remained in place after cleanup.
- [CLI v1.1.5](https://github.com/shady-labs/downbad-infra/releases/tag/cli-v1.1.5) loads the saved issuer before the first authenticated request. All six binaries passed verification. Signed installation, upgrade, reinstall and rollback passed on Windows, Intel macOS and Linux. See [installer deployment evidence](https://github.com/shady-labs/downbad-infra/pull/171).
- The signed agent stays on v1.5.2. Windows x64, Intel macOS and Linux x64 checks passed. ARM compilation alone does not verify an installed service. Track outstanding coverage in [agent #49](https://github.com/shady-labs/downbad-agent/issues/49).

## Rehearsal evidence

Synthetic Chrome checks cover normal, unavailable, stale and recovering data, keyboard controls, 320px, narrow viewport zoom emulation, 200% text, Light and Graphite. Check the release PR for deployment evidence. These images contain synthetic data.

[Desktop status](desktop-graphite-status.png) · [Phone status](phone-light-status.png) · [Desktop radar](desktop-light-pninefive-detail.png) · [Phone radar](phone-graphite-pninefive-detail.png)

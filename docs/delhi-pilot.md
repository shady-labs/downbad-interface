# New Delhi invited host

[Three manual checks](https://pninefive.xyz/delhi) are enough for the baseline. The guide works without login, telemetry or an install. The optional [host page](https://pninefive.xyz/delhi/pilot) has separate consent. Leave it closed until the coordinator has permission, budget, a verified release and a stop time. One volunteer represents a single network path. Results never change official uptime, customer alerts or billing.

## One supervised trial

1. Agree privately on a window of up to 24 hours, electricity and bandwidth costs, data handling and how to reach the coordinator. The only target is `https://pninefive.xyz/health`. Providers see the source IP. Confirm provider log and backup retention before proceeding. Declining is fine.
2. On the invited Windows x64 PC, verify [probe-v0.1.0](https://github.com/shady-labs/downbad-agent/releases/tag/probe-v0.1.0) against the release instructions. Stop if the signature or release is unavailable. In PowerShell, from the verified folder, run `.\pninefive-probe-windows-amd64.exe init` offline. Share only the public ID privately with the coordinator. No administrator privileges, inbound ports, monitoring agent or MCP.
3. The coordinator issues a single-use code bound to that ID. Paste it into **Review invite** within 15 minutes using a trusted browser. Keep codes and keys out of links, logs, screenshots and assistant chats. Review the terms, match the public ID from this PC and explicitly approve, or decline. Do not run checks on a mismatch.
4. Choose active hours in Indian Standard Time and any local limits first. After approval run `.\pninefive-probe-windows-amd64.exe run` in the foreground. Polling takes place about once a minute. One health check at a time, at least five minutes apart, eight-second timeout, up to 288 per day. The default 128 MiB budget charges 64 KiB per request including polls. Actual bytes vary. See **Local controls on Windows** for device-time quiet hours and a smaller budget.
5. **Refresh** to see the first accepted result. A fresh result may be a failure. Missing data is a coverage gap. Review the latest attempt and latest success separately. The page uses browser-local times for readings.
6. **Pause** blocks new assignments. Press Ctrl+C to stop traffic immediately and by the agreed time even if disconnected. An issued job expires in 45 seconds. **Revoke** permanently stops assignments. **Delete data** removes active pilot records. Run `.\pninefive-probe-windows-amd64.exe remove` after stopping to clear local state. Signing out alone leaves the probe running. If the browser session is lost, stop locally and ask the coordinator to revoke and delete.

The service holds the public device key, city, consent and policy state, schedule, job IDs, timestamps, timings, HTTP outcomes and coarse errors. Clear active trial records within 48 hours of stop or earlier on withdrawal. Provider logs and backups expire separately. Never publish a volunteer identity or raw observations.

## Release checks

- Release owner verifies the matching API first. Keep invitation issuance closed and verify the signed release separately. The manual page must still work if the API is unavailable. Neither opening the page nor deploying starts a check on the PC.
- Run `npm run build` and `npm test` on Node 24. Use disposable fixtures for absent, expired and mismatched invites, approval, denial, first result, stale data, pause, schedule, revocation, deletion and session loss. Check keyboard, 320px at 200% text, desktop, Light and Graphite.
- The web gateway forwards the dedicated cookie only on pilot browser calls. Keep the production Origin check, session binding and HTTPS. No secrets in URLs or analytics. Signed worker requests carry no browser credentials.
- After merge check the deployment SHA, public guide, closed host page, assets and health. If needed stop dispatch before reverting the web deployment. Keep operator-assisted withdrawal available.
- The coordinator owns the [baseline](https://github.com/shady-labs/downbad-interface/issues/133). The [live comparison](https://github.com/shady-labs/downbad-infra/issues/164) requires separate host participation and evidence. Review removal, resource use and gaps before any broader invitation.

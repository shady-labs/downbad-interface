# New Delhi invited host

[Quick test](https://pninefive.xyz/delhi) is optional. Only running the command makes three requests. The separate Windows x64 program checks `https://pninefive.xyz/health` only. No inbound port, public application, dashboard account, monitoring agent or MCP setup is required. One volunteer measures a single network path. Results never change official uptime, customer alerts or billing.

## Coordinator

1. Confirm privately that the host has permission for this PC and network. Agree on electricity, network cost, data limits and a way to contact the coordinator. Confirm provider logs and backup retention before issuing any link.
2. In [God Mode → Community probes](https://pninefive.xyz/admin#probes), leave **Skip trial** off for a foreground trial lasting 24 hours from invitation. Turn it on for a trusted volunteer who wants ongoing hosting. Confirm the terms and choose **Create invite**.
3. Copy the one-time link and send it privately. Anyone with the link can redeem it. If lost or disclosed, revoke and delete before replacing it. Never put it in a ticket, screenshot or shared channel.
4. Check pairing and the first reading separately. **Offer ongoing hosting** is available for an eligible guided trial with a live host session. Ask the host to reopen their [pilot controls](https://pninefive.xyz/delhi/pilot) in the original browser. They can accept or choose **Keep my trial**. An ignored or declined offer leaves the end time unchanged. A promotion preserves both sides’ pauses and the same pairing.
5. Pause to stop new jobs, quarantine suspect readings, revoke to end access and delete to clear active records. Lifting an admin pause preserves the host’s own pause. Actions are audited. Revoke access before rolling back the API. Remote revocation does not uninstall Windows software.

## Volunteer

1. On the invited Windows x64 PC, open your private link in the **default browser profile**. Choose **Review invite** to redeem it. Opening the link alone does not redeem it. Review the terms, then **Accept invitation** or decline. Pair within 15 minutes of issue.
2. Choose **Download Windows x64**. Under **Verify the download**, select the saved [program](https://github.com/shady-labs/downbad-agent/releases/tag/probe-v0.3.0). Your browser compares its SHA-256 with the pinned release locally. Continue only if the file matches. For independent publisher verification, expand the Cosign instructions. Keep Windows protections on.
3. Double-click the verified program as a regular user. It checks for pairing every five seconds for up to five minutes. Match all eight characters in the tab it opens and choose **Confirm this PC**. Never share the code. If the wrong profile opens, stop with Ctrl+C, make the original profile your default, then restart the verified program.
4. **Trial** · Keep the portable program open. Close it with Ctrl+C. No administrator approval or background installation is needed. To continue after the trial, accept an offer before the trial ends.
5. **Ongoing** · After accepting, keep the verified program open for up to five minutes. Choose **Yes** for **Install background probe?** and approve Windows with the same administrator account. For a promoted v0.2.0 trial, stop the old program and use the v0.3.0 download and verification in the activity view under the same Windows account. The new service runs after restarts. Approval on the website alone cannot install it.
6. Wait for the first reading. A failed check is a measurement. Gaps are missing information. Check active hours in Indian Standard Time. Browser controls expire 48 hours after issue. Signing out leaves the probe running.

## Controls and limits

- Reopen the verified program to pause, resume or uninstall a Windows service. Use **Revoke** or **Delete data** in your browser to disconnect. Ask the coordinator to revoke and delete if your session expired. For a portable trial, stop with Ctrl+C and run `.\pninefive-probe-windows-amd64.exe remove` to erase its local identity.
- One measurement every five minutes at most, eight-second timeout, up to 288 daily. An issued job expires within 45 seconds. The default 128 MiB check budget reserves 64 KiB per request including polls. Actual bytes vary. Ongoing hosting renews its budget daily.
- Background hosting checks GitHub for signed updates at most once a day. Allow up to 1 MiB for metadata and 12 MiB for a download per day outside the check allowance. Providers including GitHub see the source IP. To disable automatic updates, run `.\pninefive-probe-windows-amd64.exe updates-off` in PowerShell from the verified folder. Use `updates-on` to re-enable them.
- The service holds the public device key, city, consent, schedule, job IDs, timings, HTTP results, coarse errors and budget reservations. Hourly cleanup removes ongoing observations older than 48 hours. Active pairings and preferences remain until withdrawal. Delete removes active records immediately. The next cleanup after 24 hours clears revoked or expired hosts. Provider logs and backups expire separately. Never publish identity or raw observations.

For pre-existing device-bound codes only, use **I have an older invitation code** and the original signed v0.1.0 instructions.

## Release checks

- Release owner verifies the matching API first. Keep invitation issuance closed and verify the signed release separately. The manual page must still work if the API is unavailable. Neither opening the page nor deploying starts a check on the PC.
- Run `npm run build` and `npm test` on Node 24. Use disposable fixtures for absent, expired and mismatched invites, approval, denial, first result, stale data, pause, schedule, revocation, deletion and session loss. Check keyboard, 320px at 200% text, desktop, Light and Graphite.
- The web gateway forwards the dedicated cookie only on pilot browser calls. Keep the production Origin check, session binding and HTTPS. Strip one-time fragments immediately and never put them in HTTP request URLs, referrers, persistent browser storage or analytics. Signed worker requests carry no browser credentials.
- After merge check the deployment SHA, public guide, closed host page, assets and health. If needed stop dispatch before reverting the web deployment. Keep operator-assisted withdrawal available.
- The coordinator owns the [baseline](https://github.com/shady-labs/downbad-interface/issues/133). The [live comparison](https://github.com/shady-labs/downbad-infra/issues/164) requires separate host participation and evidence. Review removal, resource use and gaps before any broader invitation.

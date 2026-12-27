# New Delhi invited host

[Three manual checks](https://pninefive.xyz/delhi) are enough for the baseline. The guide works without login, telemetry or an install. The optional [host page](https://pninefive.xyz/delhi/pilot) has separate consent. Leave it closed until the coordinator has permission, budget, a verified release and a stop time. One volunteer represents a single network path. Results never change official uptime, customer alerts or billing.

## Coordinator

1. Agree on the terms in step 1 below. Open [God Mode → Community probes](https://pninefive.xyz/admin#probes) when the volunteer is ready. Set the agreed stop in IST, more than 15 minutes and at most 24 hours ahead. Confirm the agreement and choose **Create invite**.
2. Copy the link while it is visible and send it privately to the volunteer. Anyone with the link can redeem it. If it is lost or disclosed, revoke and delete before replacing it. Never put it in a ticket or shared channel.
3. Refresh to check consent, pairing and first reading. Pause to stop new jobs or quarantine if observations are suspect. Removing an operator pause respects the host’s own pause. Revoke to end access, ask the host to stop the program and delete trial data on withdrawal or within 48 hours of stop. Admin actions are audited.

## One supervised trial

1. Agree privately on a window of up to 24 hours, electricity and bandwidth costs, data handling and how to reach the coordinator. The only target is `https://pninefive.xyz/health`. Providers see the source IP. Confirm provider log and backup retention before proceeding. Declining is fine.
2. Optional **Quick test** on [the guide](https://pninefive.xyz/delhi) runs three requests only if you choose to run the command. Hosting instructions start with your private link. You do not need an account, admin privileges, an open port, a monitoring agent or MCP.
3. On the invited Windows x64 PC, open the original private link in the **default browser profile**. Choose **Review invite**. The link is single use. Opening it alone does not redeem it. Read the permission and stop time, then choose **Accept invitation** or decline. Complete pairing within 15 minutes of issue. Never share the link or capture it in logs or screenshots.
4. Choose **Download Windows x64**. Under **Verify the download**, select the saved [program](https://github.com/shady-labs/downbad-agent/releases/tag/probe-v0.2.0). Your browser compares its SHA-256 with the pinned release on your PC without uploading the file. Continue only if the file matches. For independent publisher verification, expand the Cosign instructions and use the signature bundle and checksums. Keep Windows protections on.
5. Double-click the verified program. It checks for pairing every five seconds for up to five minutes. In the browser tab it opens, match the eight characters exactly and choose **Confirm this PC**. Ignore unsolicited prompts. No device ID needs exchanging. If another browser opens, stop with Ctrl+C, set the original browser and profile as default, then start the verified program again. If the invitation has expired, request a new one.
6. Leave the program open. **Waiting for first reading** confirms pairing only. The page refreshes automatically. A failed measurement is a contribution, a gap is missing information. Check latest attempt, successful checks, active hours in Indian Standard Time and budget reservations in the activity view. One check at a time, at least five minutes apart, eight-second timeout, up to 288 per day. The default 128 MiB allowance reserves 64 KiB per request including polls. Actual bytes vary. See **Local controls on Windows** for device-time quiet hours and a smaller budget.
7. **Pause** blocks new assignments. Press Ctrl+C to stop traffic immediately and by the agreed time even if disconnected. An issued job expires in 45 seconds. **Revoke** permanently stops assignments. **Delete data** removes active pilot records. Run `.\pninefive-probe-windows-amd64.exe remove` after stopping to clear local state. Signing out alone leaves the probe running. If the browser session is lost, stop locally and ask the coordinator to revoke and delete.

The service holds the public device key, city, consent and policy state, schedule, job IDs, timestamps, timings, HTTP outcomes, coarse errors and reported budget reservations. A coordinator hold prevents new measurements even if the volunteer would like to resume. Withdrawal and deletion remain available. Clear active trial records within 48 hours of stop or earlier on withdrawal. Provider logs and backups expire separately. Never publish a volunteer identity or raw observations.

Pre-existing device-bound codes use **I have an older invitation code** for the legacy workflow. Follow the original signed v0.1.0 instructions only for those invitations.

## Release checks

- Release owner verifies the matching API first. Keep invitation issuance closed and verify the signed release separately. The manual page must still work if the API is unavailable. Neither opening the page nor deploying starts a check on the PC.
- Run `npm run build` and `npm test` on Node 24. Use disposable fixtures for absent, expired and mismatched invites, approval, denial, first result, stale data, pause, schedule, revocation, deletion and session loss. Check keyboard, 320px at 200% text, desktop, Light and Graphite.
- The web gateway forwards the dedicated cookie only on pilot browser calls. Keep the production Origin check, session binding and HTTPS. Strip one-time fragments immediately and never put them in HTTP request URLs, referrers, persistent browser storage or analytics. Signed worker requests carry no browser credentials.
- After merge check the deployment SHA, public guide, closed host page, assets and health. If needed stop dispatch before reverting the web deployment. Keep operator-assisted withdrawal available.
- The coordinator owns the [baseline](https://github.com/shady-labs/downbad-interface/issues/133). The [live comparison](https://github.com/shady-labs/downbad-infra/issues/164) requires separate host participation and evidence. Review removal, resource use and gaps before any broader invitation.

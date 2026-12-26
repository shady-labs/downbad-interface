# Dashboard UX review

Use sample resources only. The table maps the original audit IDs to changes and repeatable acceptance checks. The final column identifies the closest browser suite. Use the acceptance text for manual review too, particularly when the result depends on user comprehension, a provider, or an installed toolchain.

## Four packages

1. Keep the selected resource through setup, navigation, admin visits and linking. Start with two servers and one unrelated monitor.
2. Show what is running. Inspect host telemetry, the external result and delivery independently.
3. Protect drafts and public changes. Check the audience before sharing, replacing a target or publishing an incident.
4. Make access decisions understandable. Identify the workspace, resource and permissions before confirming.

## Synthetic examples

Screen | Light desktop | Graphite desktop | Light phone | Graphite phone
---|---|---|---|---
New monitor | [light 1366](monitor-new-light-1366.png) | [graphite 1366](monitor-new-graphite-1366.png) | [light 390](monitor-new-light-390.png) | [graphite 390](monitor-new-graphite-390.png)
Link review | [light 1366](links-review-light-1366.png) | [graphite 1366](links-review-graphite-1366.png) | [light 390](links-review-light-390.png) | [graphite 390](links-review-graphite-390.png)
Incident composer | [light 1366](composer-light-1366.png) | [graphite 1366](composer-graphite-1366.png) | [light 390](composer-light-390.png) | [graphite 390](composer-graphite-390.png)
Integrations | [light 1366](integrations-light-1366.png) | [graphite 1366](integrations-graphite-1366.png) | [light 390](integrations-light-390.png) | [graphite 390](integrations-graphite-390.png)

## Reproduce

Run the repository checks and build first. With Playwright and Chrome available, run the linked scripts from the repository root. For example, run `node scripts/check-monitor-flow.mjs`. Set `SCREEN_DIR` to save supported views. Use a disposable web, Go and PostgreSQL stack for passkeys, journey and unified (default, --both and --manual). Keep delivery providers disconnected. The [API change](https://github.com/shady-labs/downbad-infra/pull/131) covers link events, create-only races, account ownership and heartbeat timestamps.

ID | Change | Acceptance check | Suite
---|---|---|---
01 | Label live radar and the simulated demo separately, including simulated outages. | A visitor can predict which actions touch a real workspace, including Simulate outage. | [check-quality](../../scripts/check-quality.mjs)
02 | Offer a fresh real workspace from demo and explain what resets. | The visitor can start a real setup without searching Options or expecting simulated resources to transfer. | [check-onboarding](../../scripts/check-onboarding.mjs)
03 | Preserve the pending request through registration or sign-in. | A new user and a returning user both reach the pending review without restarting the installer. | [check-coverage](../../scripts/check-coverage.mjs)
04 | Check server inventory before showing first steps. | A server-only customer can return to their running system without another setup prompt. | [check-onboarding](../../scripts/check-onboarding.mjs)
05 | Ask what to monitor before machine type and provider. | A user with Docker on AWS can explain what gets installed, what URL will be checked and what remains manual. | [check-targets](../../scripts/check-targets.mjs)
06 | Use different local and remote prompts. Confirm the remote identity without sending inventory. | Switch between local and remote targets. The assistant cannot mistake the laptop for the selected VM. | [check-targets](../../scripts/check-targets.mjs)
07 | Discard manual choices on a workspace change and require fresh review. | The new review states exactly what was reset and requires a deliberate choice before approval. | [check-coverage](../../scripts/check-coverage.mjs)
08 | Show report, association and external result separately. Retry only the missing step. | Test host-only, link failed, first check pending, first check failed and all steps successful. Recovery never reinstalls a healthy agent. | [check-coverage](../../scripts/check-coverage.mjs)
09 | Put the server ID in navigation and handle missing resources explicitly. | Switch servers, reload, share the address and use Back. The name, graph and action target agree at every step. | [check-links](../../scripts/check-links.mjs)
10 | One Add uptime check action offers a new endpoint, advanced settings or an existing monitor. | A duplicate can be reviewed in place, an existing link opens its check and a new endpoint creates exactly one check. | [check-monitor-flow](../../scripts/check-monitor-flow.mjs)
11 | Start with no selected association. Show target, visibility and other links, then confirm. Audit actual changes. | With two servers and one unrelated monitor, the user can add coverage without selecting that monitor. Intentional sharing stays possible. Record link, reuse, create and unlink as distinct audit outcomes. | [check-links](../../scripts/check-links.mjs)
12 | Carry the originating monitor through server setup and revalidate both resources on return. | Test from both directions, including slow registration, cancellation, a removed resource and workspace change. No silent fallback to the first row. | [check-links](../../scripts/check-links.mjs)
13 | Summarize timing, failure count, audience and server outside collapsed settings. | Change audience and failure count, collapse Advanced and review the summary before saving. It must match the submission. | [check-monitor-flow](../../scripts/check-monitor-flow.mjs)
14 | Open New monitor on a page and edit in Monitor settings. Guard dirty exits and offer a separate monitor on replacement. | Test HTTP, TCP, heartbeat, wrong workspace and target replacement with the separate-monitor alternative. Save and Cancel have predictable destinations. | [check-monitor-flow](../../scripts/check-monitor-flow.mjs)
15 | Isolate values by protocol and restore the original interval after a region constraint. | No stale URL in a port field. Users can see the final period and which setting changed it. | [check-monitor-flow](../../scripts/check-monitor-flow.mjs)
16 | Show actual last receipt and due time on scheduled jobs, with no HTTP location. | A user can tell if a scheduled task checked in without interpreting a missing probe region. | [check-detail-pages](../../scripts/check-detail-pages.mjs)
17 | Show historical times in UTC and label the latest checks included in diagnostics. | Switch from Live to 30d. Before copying, the user knows what the report includes and can align the times. | [check-detail-pages](../../scripts/check-detail-pages.mjs)
18 | Explain the agent’s local vantage point separately from public reachability and alert thresholds. | A user understands why a LAN check can pass while the public URL fails, without publishing either result. | [check-detail-pages](../../scripts/check-detail-pages.mjs)
19 | Distinguish restart, helper updates, host uninstall and workspace removal. | Distinguish an expired unclaimed setup from a reporting host. Never suggest a duplicate install. Explain the separate local uninstall step before removal. | [check-updates](../../scripts/check-updates.mjs)
20 | Open existing rules in source context. Cancel returns to review. | An on-call user can inspect existing rules without starting a duplicate. Reload after cancel stays in review. | [check-email](../../scripts/check-email.mjs)
21 | Carry source through channel selection. Require an explicit decision for broader scope. | From a single server, never silently switch to every server or every monitor. Verify shortcut, empty state and channel fallback. | [check-email](../../scripts/check-email.mjs)
22 | Confirm address ownership separately from an enabled rule. | Use two people and an expired link. Only the creator sees rule setup. Neither person mistakes verification for delivery. | [check-email](../../scripts/check-email.mjs)
23 | Explain test audience before sending and expose delivery stages. | Before sending, the user knows the audience. Afterwards they can find this test and avoid duplicate sends. | [check-email](../../scripts/check-email.mjs)
24 | Save the successor first. Report a partial replacement if disabling the original fails. | Change a threshold or destination without an unexplained alert gap or duplicate active rules. | [check-email](../../scripts/check-email.mjs)
25 | Choose a monitor or a manual service and guard against duplicate names. | Add a monitored API and a manual support service. Each shows who controls the state. No accidental publication or duplicate service. | [check-publication](../../scripts/check-publication.mjs)
26 | Review the saved public URL, services and history before publishing. Unpublish separately. | Publish from both entry points. Preview accurately reflects what becomes public, including historical updates. Editing the theme alone never changes the audience. | [check-publication](../../scripts/check-publication.mjs)
27 | Keep in-memory drafts by workspace and incident. Preserve text through normal navigation. | Switch type, use Back and switch incidents with unsaved content. No text disappears silently or moves to another incident. | [check-publication](../../scripts/check-publication.mjs)
28 | Separate incident impact from measured state. Explain partial results for a manual status change. | Test page-wide, manual service and measured service incidents. A reader can tell what is affected even if checks are passing. | [check-publication](../../scripts/check-publication.mjs)
29 | Route automated incidents to a read-only timeline. | A user can identify an editable incident before opening the composer. | [check-publication](../../scripts/check-publication.mjs)
30 | Show slow observations alongside availability. Distinguish gaps from failures. | A slow interval with zero failures explains both facts. Missing coverage stays distinct from downtime. | [check-public](../../scripts/check-public.mjs)
31 | Explain status page visibility, operator-managed radar listings and the effect of pausing. | Before acting, the user can name what stays public and whether checks will continue. | [check-monitor-flow](../../scripts/check-monitor-flow.mjs)
32 | Retain client choice and login intent through the CLI and Back. | Finish setup for Codex, Claude Code or Cursor without taking an unrelated grant or guessing which step to repeat. | [check-assistants](../../scripts/check-assistants.mjs)
33 | Show named resource, workspace, change, units and consequence before deciding. | Test two similarly named monitors, expiry, stale data and no pending items. No guessing which live setting would change. | [check-assistants](../../scripts/check-assistants.mjs)
34 | Separate monitoring as code, assistant authorization and API keys. | A person monitoring a server can finish without granting assistant access. A project user finds plan review and an assistant user finds MCP. | [check-assistants](../../scripts/check-assistants.mjs)
35 | Separate successful API access from verification inside the client. | A working key with an unconfigured assistant is described accurately. Only client verification marks setup complete. | [check-assistants](../../scripts/check-assistants.mjs)
36 | Show what revoking a connection or key leaves active. | Revoke a test client. A user can identify what stopped working, what remains active and whether any setup is needed. | [check-assistants](../../scripts/check-assistants.mjs)
37 | State the Go toolchain requirement and the local-only fallback in the build guide. | Check the manual instructions against a clean environment with and without automatic toolchain selection. | [check-quality](../../scripts/check-quality.mjs)
38 | Deep-link into the chosen resource from administration. Handle inaccessible targets. | Enter from the second server and a specific monitor. Confirm exact context, missing target behavior and the return path. This is a plausible source of confusion, not a reconstruction of a real visit. | [check-admin-context](../../scripts/check-admin-context.mjs)
39 | Separate the legacy claim path from workspace switching and API key setup. | A user can tell switching, claiming and developer authorization apart. Invalid input does not imply a successful switch or an account takeover. | [check-access](../../scripts/check-access.mjs)
40 | Resolve keyboard search aliases and menu actions to the same task. | Compare the same intent from menu, keyboard and quick search. Each opens the same step with the right context and no additional permissions. | [check-access](../../scripts/check-access.mjs)
41 | Use consistent account destinations and approval indicators across navigation sizes. | Find the same settings, workspace switcher, documentation and approvals on desktop, collapsed sidebar and mobile. | [check-access](../../scripts/check-access.mjs)
42 | Open filtered lists from the matching counts and retain search after actions. | Each number reconciles to its destination. A completed action produces an explicit result and retains the search context. | [check-admin-context](../../scripts/check-admin-context.mjs)
43 | Display friendly labels and last use without exposing passkey credential IDs. | A user can identify the backup without relying on a date or exposing credential data. | [check-passkeys](../../scripts/check-passkeys.mjs)
44 | Start help and changelog entries with the dashboard task and its next step. | A new user can follow the guide through the first result without translating old button names. | [check-quality](../../scripts/check-quality.mjs)

## Limits

Keep the tab open to retain incident text. Closing the tab, reloading or switching workspace clears in-memory drafts. A rule replacement can briefly leave two active destinations. If the original stays enabled, check both before sending another test. A successful provider response cannot guarantee inbox placement.

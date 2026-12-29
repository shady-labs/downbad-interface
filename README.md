# pninefive web

[Start monitoring](https://pninefive.xyz/#ai) opens in **Dashboard** mode. These links work before the page finishes loading. Choose **Website or API** to add a check, **Computer or server** for Infrastructure, or **GitHub project** to import a service. Choose **AI assistant** to see the prompts instead. Select a card to copy its prompt. If clipboard access is blocked, select the text shown below the cards. Copying does not grant access or install anything.

[Product cleanup and 49 review checks](docs/workspace-review/cleanup-49.md) · Choose a website, a computer or server, or a project. For machines, confirm where the agent runs. Agent reports and external uptime checks have separate results. A check created from Infrastructure uses the server name. Rename it later in **Monitors → Edit**.

Start in **Alerts** with the event source. Choose email for an individual server or confirm the wider scope for a server webhook. Editing a paused rule keeps it paused. If another tab changes a rule, reload before editing again. **Integrations → Connections** lists browser grants separately from API keys.

**[Import from GitHub](https://pninefive.xyz/app#monitors?github)** · Connect GitHub and select repositories. Choose a service and review its suggested production URL. If several domains appear, pick one. You can always enter your own. Use an existing endpoint or review and merge a Next.js setup PR. Setup tracks the reviewed route and displays the first scheduled result automatically. Return to the tab to catch up immediately. No Vercel configuration or token needed. [Walkthrough and screenshots](docs/github-import/README.md).

**Network interfaces** · In [Infrastructure](https://pninefive.xyz/app#infrastructure), open the server and expand **Network interfaces** after configuring [optional slots](https://pninefive.xyz/docs#network-interfaces). Receive and send rates are separate. Configure a known capacity to see utilization. For Windows setup, the PC owner controls browser sign-in and approval. [Screens and checks](docs/observability/monitoring-polish.md).

**Service status** · [Public pilot](https://status.pninefive.xyz/) and [radar](https://pninefive.xyz/radar/pninefive) answer different questions. The pilot shows published components. A radar detail shows which customer path the probe reached. See [service addresses and outage fallback](docs/technical-rebrand).

**[God Mode → Community probes](https://pninefive.xyz/admin#probes)** · Send a 24-hour trial by default. Select **Skip trial** for a trusted host, or **Offer ongoing hosting** during a guided trial. Both require the volunteer’s agreement and a separate Windows prompt for background installation. The volunteer has 15 minutes to review, accept and pair a verified Windows x64 program in their default browser. See the [coordinator and host guide](docs/delhi-pilot.md). The quick test is optional. A volunteer who declines an offer keeps the original trial deadline.

**[New Delhi field guide](https://pninefive.xyz/delhi)** · Share this public link for three manual checks of our health endpoint. Choose Windows, macOS or Linux, copy the command and paste only the three `http=` lines into **Check your results**. The browser shows each request and the median total time when all three return HTTP 200. **Try example** uses sample data locally. Only running the command contacts the health endpoint. **Print / PDF** includes both command variants.

**[Invited host controls](https://pninefive.xyz/delhi/pilot)** · A separate, optional [New Delhi pilot](docs/delhi-pilot.md) lets one invited volunteer review consent, pair a verified Windows x64 probe, see recent checks and withdraw. Only our health endpoint is eligible. Trials run in the foreground. Ongoing hosts can install a Windows service that survives restarts and checks for signed updates. Public applications remain closed. A web deployment alone leaves the pilot closed.

**Domain migration** · Use [pninefive.xyz](https://pninefive.xyz) for current links and setup. [Web epic #125](https://github.com/shady-labs/downbad-interface/issues/125) tracks compatibility checks following the radar, API, regional probe and email cutovers. Keep existing sign-in and installation addresses available.

**Returning users** · On [pninefive.xyz](https://pninefive.xyz/app?login), choose **Can’t use your passkey? → Use my old passkey**. If prompted, choose **Save passkey** and wait for **Passkey saved**. Once your account has a pninefive.xyz key, using the old key skips setup on every device. For another key, open **Workspace & account → Passkeys → Add backup passkey**. See [sign-in help](docs/compatibility.md#moving-a-passkey).

**God Mode** · [Users](https://pninefive.xyz/admin#users) shows [passkey migration](docs/compatibility.md#passkey-migration-in-god-mode) and the latest old-key sign-in. Only successful sign-ins with a pninefive.xyz key recorded after API migration 028 count as migrated.

[Agent v1.6.1](https://pninefive.xyz/source/agent/releases/tag/v1.6.1) and [CLI v1.1.6](https://github.com/shady-labs/downbad-infra/releases/tag/cli-v1.1.6) start new approvals on [pninefive.xyz](https://pninefive.xyz). Existing installations keep their names, history and credentials. See the [compatibility plan](docs/compatibility.md).

For a release, refresh both signed files in `tests/releases/` together. The Node suite verifies the signature and the Windows enrollment fixture uses the same manifest.

The product name is **pninefive**. The full arcade wordmark appears in the header. Narrow headers and the collapsed dashboard sidebar use `p[95]` with the same accessible name. On the sign-in and create-account screens the wordmark in the top-left corner links back to the homepage. Existing bookmarks, sign-in links and installation commands still use their original addresses. See [Epic #116](https://github.com/shady-labs/downbad-interface/issues/116) for rollout details.

Use [pninefive.xyz](https://pninefive.xyz) for pages, setup prompts, guides, REST, MCP and the two fixed CLI installer paths. Keep the pilot router online for related-origin sign-in and earlier clients. Share [gateway history](https://pninefive.xyz/radar/pninefive) and use the pninefive favicon. Old bookmarks and the original radar feed ID still work.

[Current priorities and pending decisions](HANDOFF.md#current-priorities-and-pending-decisions) · [Live delivery board](https://github.com/orgs/shady-labs/projects/1/views/2) · [Roadmap](https://github.com/shady-labs/downbad-interface/blob/master/IDEAS.md)

## Public page analytics

Vercel Web Analytics counts page views on the production [homepage](https://pninefive.xyz), radar, docs and changelog. The browser entry in `src/ui/entries/analytics.ts` strips query strings and fragments from page URLs and groups radar detail pages under `/radar`. It sends no custom events. Workspaces, sign-in, enrollment, admin, demo, customer status pages, previews and legacy domains are excluded.

To verify a release, visit a public page in a regular browser and check its page views in [Vercel Analytics](https://vercel.com/team-shady/cockblock/analytics). A successful script download alone does not confirm ingestion. Local tests use the built browser entry without sending traffic to Vercel.

## Investigate a slow or missing reading

- In **Monitors**, open the check and expand **HTTP timings** when available. DNS, TCP and TLS are separate durations. First byte is cumulative from check start. A missing phase is unavailable. Under **Response history → Details**, copy the latest checks for AI without the monitor name or URL. Compare the check location and threshold before drawing conclusions about a slow HTTP 200.
- In **Infrastructure**, look for the agent version and last report. After a minute without a report, check the agent. If the host is offline, check the service or container and outbound HTTPS. Retry a failed dashboard refresh first. A public check can still succeed when the agent stops reporting. Missing readings leave gaps and traffic alone cannot establish saturation.
- On small screens, open the menu above the workspace. Focus a chart and use the arrow keys to inspect readings, Home or End to jump, and Escape to dismiss. Infrastructure shows seconds on short intervals. Deployment times use UTC alongside monitor checks.

Synthetic examples show [HTTP timings on desktop](docs/observability/timings-graphite-1366.png) and [mobile](docs/observability/timings-light-390.png), plus [offline guidance on desktop](docs/observability/offline-graphite-1366.png) and [mobile](docs/observability/offline-light-390.png).

Follow the [route lab setup](docs/observability/route-budgets.md) for optional local Playwright and Chrome checks. Run `node scripts/check-monitoring.ts` after the build for both themes, phone widths, keyboard and 200% text. The lab uses a simulated session, stops before creating a server and needs no credentials. See [chart measurements](docs/observability/chart-benchmarks.md).

## Admin reports

Open [Reports](https://pninefive.xyz/admin#reports) from the platform admin dashboard after a fresh passkey sign-in. Search by title, summary, date or category. Open a report, select a section and expand a row. Longer sections support search and a priority filter where available. Select a screenshot to fetch it, click again to zoom, and press Escape to close it. A copied report link still requires platform administrator access.

The archive loads only on its tab. The reader displays structured text, HTTPS links and separately authorized images. It does not run scripts from source reports. A report read appears in the admin audit log. Keep original files and imports outside the repository. See the [private import procedure](https://github.com/shady-labs/downbad-infra/blob/master/README.md#admin-reports).

[Light mobile](docs/reports/light320.png) · [Graphite desktop](docs/reports/graphite1366.png)

## Add a check to the intended server

New checks take the selected server’s name once. No extra name field is needed. If there is an exact match, review its address and current links. **Change address** restores your draft. **Unlink only** keeps the monitor, history and agent running. To pause the monitor use **Manage monitor**.

A retry count refers to failed attempts toward the configured threshold. The monitor can still be pending or operational. Agent availability and external checks are independent. Focus or tap an age to see UTC. A failed refresh keeps the last snapshot. A late result is based on the check cadence, with a separate warning for missing probe coverage.

[Workspace review and test matrix](docs/workspace-review) · [Light](docs/workspace-review/links-review-light-1366.png) · [Graphite](docs/workspace-review/links-review-graphite-390.png)

**Server + public check** links a matching active private monitor or creates a monitor once after the first report. The interval is how often the endpoint is checked. To rename a new check, use **Monitors → Edit**.

Open **Infrastructure → your server**. **Device uptime** automatically shows whether the agent is checking in. No extra monitor is needed.

For a public service, select **Add uptime check** and choose one of the following.

- **Website uptime** — Paste a public URL or enter the domain. Review HTTP or HTTPS and the port. Check the visible path or choose **Reset to /**. Switching protocols preserves an explicit port.
- **Port uptime** — Enter the public host or review the suggested outgoing IP, then enter the TCP port. A router or VPN may share that IP. Confirm it reaches your service.

Choose **Create monitor** to link a new private check named after the server. Rename it later in **Monitors → Edit**. Saved targets stay fixed when an IP changes. To reuse a monitor, choose **Link an existing monitor** and confirm its endpoint and other links.

[Light desktop](docs/uptime/light-1366.png) · [Graphite desktop](docs/uptime/graphite-1366.png) · [Light phone](docs/uptime/light-390.png) · [Graphite phone](docs/uptime/graphite-390.png)

### Address relay

[API 132](https://github.com/shady-labs/downbad-infra/pull/132) adds a session-only hint after a recent report. The production gateway signs the platform observation with the shared sensitive variable `DOWNBAD_REPORT_RELAY_KEY`. Configure it on web and API only. Keep it out of bundles, previews and logs. Missing signatures disable relay hints without interrupting reports. API suggestions expire in 90 seconds and the worker clears stale values. No agent upgrade or IP lookup service is involved.

Use **Monitors → New monitor** for a standalone check. Edit settings on the detail page. Replacing a target can discard history and links. Choose **Create separate monitor** to retain them. Scheduled jobs show their last heartbeat and next deadline.

**Review alerts** opens the rules for that source. Verify email ownership before creating a rule. Review recipients before sending a test. Replacing a rule saves its successor before disabling the original, so both can briefly send. Check both rules if the second step fails.

[44 UX checks and sample screens](docs/ux-review) · [New monitor in Light](docs/ux-review/monitor-new-light-1366.png) · [Link review on a Graphite phone](docs/ux-review/links-review-graphite-390.png)

Open a monitor name to bookmark its details at `#monitors?monitor=<id>`. The latest individual check stays visible above grouped history. Expand **Monitor settings** for editing, alerts or deletion. **Status Pages → Post status** shows the audience and a live preview. Choose **Post update** on the timeline for an existing incident. Automatic incidents have read-only history.

[Monitor screenshots](docs/detail-pages/monitor-light-1366.png) · [Phone composer](docs/detail-pages/post-graphite-390.png) · [All sample screens](docs/detail-pages).

Choose **Check from** on a public website monitor. US East is the default. Verified Mumbai and Singapore checks require at least 300 seconds between checks and a timeout of up to eight seconds. Details and Copy for AI use the last observation’s location, status, duration and slow threshold. A coverage gap leaves the previous observation visible.

For work still on a branch, check the [open PRs](https://github.com/shady-labs/downbad-interface/pulls) and their [parallel work notes](AGENTS.md#keep-parallel-work-visible).

On PRs to master, **Check handoff and docs (advisory)** warns in the Checks tab if HANDOFF.md, README.md or CHANGELOG.md lacks added lines. Opening, reopening or pushing to the PR runs it. Description edits alone do not. The check reviews the cumulative diff and leaves merging available.

The email header uses the existing [logo](src/ui/assets/down-bad.svg) and a still frame of the [pixel bot](src/ui/assets/pixel-bot.png). The web build serves versioned PNGs that remain available to older emails.

## Sprint 4.10 · Email alerts

Verify the workspace and masked recipient in the invitation before accepting. Retry temporary errors from the same open tab. An expired or used link needs a fresh invitation. Each new test or alert email includes **Stop alerts** for that workspace and address. Stopping cancels queued messages. A provider may still deliver one already sent. Removing a stopped recipient and inviting them again requires their consent and fresh verification.

Select **Review alerts** on a reporting server or open **Alerts → Create alert**. Choose a source, select Email and send a verification to an expected recipient and ask them to confirm in their inbox. Select verified addresses, choose conditions, save and use **Send test**. Review the result under **Email deliveries**. A provider acknowledgement is separate from inbox receipt. Webhooks remain available without email configuration.

**Create alert** also offers **Webhook**. The source determines which destinations are available. During a God Mode visit, check the workspace banner first. Changes are live and logged. Only the recipient can confirm an email address.

[Empty workspace](docs/email/empty-graphite-1366.png) · [Channel picker](docs/email/choose-light-390.png) · [Setup and limits](https://pninefive.xyz/docs#alerts) · [Simulated alerts](https://pninefive.xyz/demo#alerts) · [Mobile setup](docs/email/email-light-390.png) · [Delivery history](docs/email/delivery-graphite-1366.png)

The API operator configures Brevo. Keep provider credentials off the web project. The React dashboard owns rule setup in `workspace/alerts/EmailAlerts.tsx`, the one-time opt-in page in `pages/VerifyEmail.tsx` and typed requests in `shared/http.ts`.

Agent [v1.6.1](https://github.com/shady-labs/downbad-agent/releases/tag/v1.6.1) can send your confirmed public URL or TCP endpoint for review with the hostname and OS. Check all three in the browser before approving. A new Windows Administrator session can lose the suggested endpoint. Choose **Server + public check** and enter it there if needed. Keep reporting machines installed and use **Add uptime check** instead.

## Sprint 4.9 · Connect & monitor

For server health plus uptime, choose **Server + public check** on the enrollment page. Enter a public URL or TCP host:port you control if the installer hasn't supplied it. Review the hostname, workspace and endpoint, then press **Connect & monitor** once. The browser can close after approval. Keep the installer running. Once the server reports, pninefive links a matching active private monitor or creates and links a new one. Check the timestamp of the uptime result separately.

For an existing server, follow [the server setup steps](#add-a-check-to-the-intended-server). If the endpoint already exists, review the exact match before linking it. Resolve paused, public, ambiguous matches or quota problems in Monitors. Setup adds no public listing, assistant access or notification rules. Existing workspace alerts may apply.

[Approval and result screens](docs/connect-monitor) · [Setup guide](https://pninefive.xyz/get-started.md)

## What are you monitoring?

Choose **Add monitoring** in the sidebar. A monitor checks a URL, port or heartbeat. Infrastructure shows what is happening inside a machine. For manual linking, use **Add uptime check → Link an existing monitor** on the server. A single check can serve several hosts. Unlinking preserves both histories.

For a cloud VM, use a trusted session on that instance. You can identify it yourself or load a filtered list from the AWS, Google Cloud or Azure CLI. The picker works in memory. It never connects to your cloud account. Verify the account, region, hostname and OS yourself. Server enrollment asks for a new account or a returning passkey, then resumes your request. No MCP connection is needed.

See [setup help](https://pninefive.xyz/docs#servers) and [screen examples](docs/unified). The server panel shows latency and status. The monitor panel shows the latest reported CPU and RAM. Where recent history permits, compare a failed check or incident with a host reading within 60 seconds. Timing alone cannot establish cause.

## Sprint 4.7 · Start with one task

[Delivery board](https://github.com/orgs/shady-labs/projects/1/views/9) · [Roadmap](IDEAS.md#sprint-47--product-quality-and-reliability) · [Explore the demo](https://pninefive.xyz/demo)

Choose a website, a machine or a status page when you create a workspace. You can skip setup. Each path works independently.

- **Monitor a website.** Enter a public URL. The display name is optional. Open Customize to change timing or visibility. Select the monitor name for history, deployment markers and alerts. A stale result means the last check is older than the configured interval plus 90 seconds. Editing a name keeps history. Changing the target requires consent to clear checks and is blocked during an automatic outage. Create a separate monitor to keep both histories.
- **Connect a machine.** Choose Set up with AI or Install manually on the target host. Keep private checks local. A current CPU sample does not establish that Docker inventory is complete. Look at the observation time and limit. If setup stops, inspect the existing server before retrying. Only an expired, unused enrollment can be cleared. An active machine never needs to be replaced for a missing first report.
- **Share status.** Choose Add service, then Set status manually or select a monitor. Preview the saved page and its history before publishing. Select incident impact separately from investigation progress. On a published page everyone with its link can read the update. Page-wide incidents can coexist with passing individual checks.
- **Test a webhook.** Open Alerts, save a rule and select Send test. Check the matching delivery time, result and details. Demo deliveries are simulated. Turning a rule off cancels outstanding automatic retries. Already dispatched requests can still arrive.
- **Protect access.** In Workspace & account → Passkeys, verify an existing passkey and add another. Label the backup and check last use. Test it before retiring the original. Sign in on the same domain. There is no password or email reset.
- **Connect an assistant if useful.** Integrations groups Assistants, API & CLI, Connections and Activity. Monitoring continues without an assistant. Browser authorization is a separate decision.

[Light dashboard](docs/sprint47/monitors-light-1366.png) · [Graphite dashboard](docs/sprint47/monitors-graphite-1366.png) · [Light phone](docs/sprint47/infrastructure-light-390.png) · [Graphite phone](docs/sprint47/infrastructure-graphite-390.png)

## Manage agent updates

Open **Infrastructure → select a machine → Agent updates**. New installations from v1.4.0 schedule signed stable updates by default. Older installations keep reporting until you choose to upgrade. Run the **Enable updates** command once on the existing host as Windows Administrator, the signed-in macOS user or the Linux Docker owner. Keep the agent running. There is no new server, token or enrollment code.

Check the version, last check and update result. Choose **Check for updates** to queue a check for the local helper. Pin a stable version or set a daily UTC window of at least five minutes. To install on demand, turn off automatic updates and save. Scheduled checks continue. Reopen the panel and run the manual command on the host. This applies the saved target immediately. [Setup and troubleshooting](https://pninefive.xyz/docs#servers)

To skip scheduling at installation set `DOWNBAD_AUTO_UPDATE=0` for the installer, on the receiving shell for piped Linux setup. On Windows, the updater runs as SYSTEM and the reporter runs as Local Service. Linux Docker shell setup needs OpenSSL 3 to verify the updater. Use the original Docker operator, an owner-controlled home and a user systemd session or active cron. For native Linux only use the root-owned `/opt/downbad-agent/overline-agent` in mode `0755` managed by `downbad-agent.service`.

Before removing a managed Linux reporter, disable its schedule. For Docker run `"$HOME/.overline/updates/updater" updates disable` as the Docker owner. For native systemd run `/opt/downbad-agent/updates/updater updates disable linux` as root. Confirm success before uninstalling.

[Light desktop](docs/agent/lifecycle-settings-light-1366.png) · [Light mobile](docs/agent/lifecycle-settings-light-390.png) · [Graphite desktop](docs/agent/lifecycle-settings-graphite-1366.png) · [Graphite mobile](docs/agent/lifecycle-settings-graphite-390.png)

## Sprint 4.6 · Connect a machine

The installer opens `/connect#request=…`. Check the hostname and workspace before choosing **Connect machine**. Compatible desktops verify through a temporary loopback listener. Allow local network access only for setup you started. Use a private code on SSH, another device or when the browser blocks verification. Do not share the link, code or proof.

Wait for the first report in Infrastructure. Closing your browser or coding assistant leaves monitoring running. Open Integrations → Assistants separately if you want assistant access. A skill supplies instructions only.

[v1.6.1 downloads](https://github.com/shady-labs/downbad-agent/releases/tag/v1.6.1) · [Review a machine](docs/developers/connect-light.png) · [First report](docs/developers/connect-graphite.png)

Existing agents keep running. Earlier installers still require a private code.

## Assistant approvals

Assistants should offer native Approve and Decline choices when supported and ask in chat otherwise. Users still handle OS and browser approvals.

[Light setup](docs/developers/assistant-approval-light.png) · [Graphite setup](docs/developers/assistant-approval-graphite.png)

## Workspace sidebar

On desktop, use the button next to the pninefive logo to collapse the sidebar. Hover over an icon for its label. Select the workspace initial to switch workspaces, the lightning bolt for quick actions or the sliders for workspace tools. The yellow number opens pending approvals. Use the button below the logo to expand the sidebar again.

The dashboard remembers your preference in this browser. At 760 pixels wide or less, navigation labels stay visible.

[Light preview](docs/developers/sidebar-light.png) · [Graphite preview](docs/developers/sidebar-graphite.png)

## Connect the CLI or an assistant

The last successful MCP call belongs to the selected credential. Two clients using the same credential can share that observation. Review workspace identity, permissions and grant duration before connecting. A tool may have run successfully even if its requested change was rejected. Check the approval decision for the outcome.

1. Open [Integrations](https://pninefive.xyz/app#developers) → API & CLI → CLI. Select macOS / Linux or Windows. The dashboard checks for the signed release and offers a manual Go build if unavailable. Verify with `downbad version`. See the [installation guide](https://pninefive.xyz/docs#cli).
2. Run `downbad login` for CLI reads or `downbad login --mcp` for a separate local assistant connection. Choose a workspace and review the environment, permissions and expiry before entering the code from your own terminal. Never use a code supplied by someone else. Run `downbad status --json` for CLI access or configure a local MCP client to launch `downbad mcp`.
3. Check **Connections** for one-hour grants. Revoke there to invalidate a grant. Check **Activity** for recent MCP calls and outcomes. If an operator enables approvals, a client with proposal access can request a change. Only the granting user can review and approve that exact proposal before expiry.

The **Approvals** shortcut appears in the sidebar when you have proposals waiting in this workspace. Its yellow count updates every 30 seconds while the dashboard is visible. Open it to jump to [pending reviews](https://pninefive.xyz/app#developers?approvals). Check the current and proposed values, then choose **Cancel proposal** or **Approve and apply**. Opening the shortcut never changes a resource.

[Light sidebar](docs/developers/approvals-light.png) · [Graphite sidebar](docs/developers/approvals-graphite.png)

[Light consent](docs/developers/consent-light.png) · [Graphite consent](docs/developers/consent-graphite.png) · [Light proposal](docs/developers/proposal-light.png) · [Graphite proposal](docs/developers/proposal-graphite.png)

## Switching access

Changing workspace, signing out or exiting an admin visit retires the old dashboard and cancels its requests. A denied session clears the view. Select **Reopen dashboard** to check access again. If a developer key is denied, check its scope and expiry in Integrations before retrying. Replacing a key requires updating the tool that uses it.

Dashboard calls under `/app/api/` send the expected workspace slug in `X-Downbad-Workspace`. The API checks it against the signed-in session. That header cannot authorize access. Browsers that support BroadcastChannel also notify same-origin tabs of session or key changes without sending credentials. Changes on another device are detected on the next applicable request or developer overview refresh.

## Working on a sprint

Ask your agent for the sprint goal and epic summaries. Ask for a breakdown of any epic when you need its tasks. See [team updates](AGENTS.md#team-updates).

[Sprint epics](https://github.com/orgs/shady-labs/projects/1/views/1) · [All issues](https://github.com/orgs/shady-labs/projects/1/views/2)

Choose an epic for a coordinated release or pick an unblocked child issue to contribute independently. Follow the [sprint delivery procedure](AGENTS.md#sprint-delivery) and link your PR to the relevant issues across repositories.

See [our naming decision and transition plan](IDEAS.md#product-name-and-differentiation) before proposing an AI directory listing.

## Continuous integration

[GitHub Actions](.github/workflows/ci.yml) runs on every pull request, pushes to master and manual runs. Node 24 installs the lockfile with lifecycle scripts disabled, typechecks the UI, runs the Node tests and builds the production assets. Vercel handles previews and production independently.

Browse the [proposed roadmap](IDEAS.md#proposed-roadmap) and [questions for the team](IDEAS.md#questions-for-the-team). To suggest a change, describe the customer problem, a trade-off and how we could test the idea.

## Sprint 4 · Developers

[Choose a setup method](https://pninefive.xyz/#ai) · [Open Integrations in the demo](https://pninefive.xyz/demo#developers) · [Setup guide](https://pninefive.xyz/get-started.md)

### Monitor this machine

For a user-led setup, choose **Dashboard → Computer or server**. In Infrastructure, select the intended workspace and check for an existing server. For a new one, choose **Add server → This computer → Install manually**, confirm the OS, enter a server name and choose **Get install command**. Run it privately on this computer. Windows uses administrator PowerShell. Keep the command out of chat. The assistant must explain and ask before browser control, verify the local service and first dashboard report separately, and report the last confirmed step if interrupted. This does not install anything from the landing-page example.

Give your assistant on the target computer one prompt.

> Set up monitoring for me using https://pninefive.xyz/get-started.md

The native download links and hashes come from the same [signed release](https://github.com/shady-labs/downbad-agent/releases/tag/v1.6.1). The compatibility helper at `/enroll.sh` also checks that release’s Linux installer before requesting access. When rotating versions, update the two enrollment scripts and the signed manifest fixtures alongside the native pins. The manual Linux setup command continues to use the API’s reviewed installer. Pre-v1.4.0 installations need the one-time enable command.

For guided manual setup, see [Windows setup](https://pninefive.xyz/docs#manual-setup). The assistant should confirm the intended host, match OS and CPU to one of the six [agent downloads](https://github.com/shady-labs/downbad-agent/releases/tag/v1.6.1), check its SHA-256 against the published guide and get permission before running the executable with the single argument `enroll`. Leave the OS and browser prompts to the person installing.

- Windows runs the EXE directly as Administrator. No PowerShell script or execution policy change is needed.
- macOS runs the executable as the signed-in desktop user and registers a LaunchAgent.
- Linux uses the native executable to enroll and the embedded installer to start the Docker reporter. Install curl and local Docker first.

The project signs the checksum manifest. The executables do not carry Microsoft or Apple certificates. Respect local application policies.

Use the verified installer’s approval link and choose **Connect machine** within five minutes. A background launch can complete without terminal interaction. If you need a code or private link and have no console, cancel, check Infrastructure and rerun in a private terminal. On Windows press C to copy the fallback code. Never paste it into chat. Use Add server for custom checks or Docker discovery.

[Light preview](docs/developers/machine-light.png) · [Graphite preview](docs/developers/machine-graphite.png)

### Connect developer tools

Create a named, expiring key in Integrations → API & CLI → API keys. Start with just the read scope you need. Copy the client configuration for Codex, Claude Code or Cursor, supply `DOWNBAD_TOKEN` privately and test discovery. Review activity, revoke keys and explore REST reads in the same section. The demo uses simulated data and never contacts a workspace.

- [Markdown docs](https://pninefive.xyz/docs.md), [index](https://pninefive.xyz/llms.txt), [full bundle](https://pninefive.xyz/llms-full.txt), [OpenAPI](https://pninefive.xyz/openapi.json), [CLI](https://github.com/shady-labs/downbad-infra/blob/master/docs/cli.md) and [agent skills](https://github.com/shady-labs/downbad-skills).
- Copy for AI exports selected observations from monitors, incidents and servers. Review before sharing. Recorded deployment markers help compare latency around workspace releases. Missing data stays missing.
- Preview [Light](docs/developers/light.png), [Graphite](docs/developers/graphite.png) and the [onboarding example](docs/developers/setup-graphite.png).

## Loading states

Use `Loading` from [shared components](src/ui/shared/components.tsx) for page startup. For a section, use `<Loading inline label="Loading monitors…" />` while waiting for the first response. Keep existing data visible during background refreshes.

The [pixel bot](src/ui/styles/app/loader.css) appears after 300 ms. It uses a static frame when the browser requests reduced motion. The status text names the pending task for screen readers. Preview [Light](docs/loader/light.png) and [Graphite](docs/loader/graphite.png).

See [AGENTS.md](AGENTS.md) for React component placement, typed requests, theme conventions and the API boundary, local checks and the shared PR workflow.

[Open pninefive radar](https://pninefive.xyz/radar) to compare real endpoint observations. The homepage shows four monitors, /radar shows the full selection and /radar/github opens one history. The hero uses the real pninefive gateway. Live starts with the latest 24 individual checks and 24h uptime. The hero and homepage list share a timeframe. Radar and each service page also default to Live. The landing page follows the sign-in window's style: hero, spec strip, live radar, assistant prompts, feature tiles, host agent and a closing call to action. It has no FAQ. The wordmark has no logo mark; emails keep their versioned logo PNGs.

| Range | Columns | Each column |
| --- | ---: | --- |
| Live | 24 | One check |
| 24h | 24 | One hour |
| 7d | 28 | Six hours |
| 30d | 30 | One day |
| 90d | 90 | One day |

Historical columns show mean measured latency, colored by the worst result. A timeout without measured latency still affects uptime. Blank slots have no checks. Hover, tap or focus a graph and use arrow keys to inspect local times, latency, uptime and check count. The latest reading stays visible. [Light example](docs/ranges/light.png) · [Graphite example](docs/ranges/graphite.png) use synthetic history.

The browser shares one `/v1/radar` request every ten seconds while visible. The on-screen clock updates locally every second. Due times use the API clock and the scheduled slot. A due check can wait for the next 30-second worker tick. A failed refresh keeps the last snapshot labeled. An empty feed never substitutes demo data. [Light](docs/live/light.png) · [Graphite](docs/live/graphite.png). Configure the companion API for live results. Keep /demo isolated with simulated data.

Monitors show where a check is visible. Only selected pilot checks can appear on public radar. Removing one from the status page can leave it on radar. Pause it to stop radar updates. [Graphite example](docs/visibility/graphite.png) · [Light example](docs/visibility/light.png)

[Graphite preview](docs/radar/graphite.png) · [Light mobile preview](docs/radar/light.png)

For machine reports, the same-origin gateway forwards the optional `Downbad-Agent` build header only on `POST /v1/agent/report`. The API verifies the host token separately. Existing installations can keep sending reports without the header.

The web application for pninefive monitoring, incidents, private infrastructure and public status pages. This public repository owns the UI, browser clients, public status rendering and same-origin gateway. The [API and monitoring agent](https://github.com/shady-labs/downbad-infra) run separately.

[Hosted pilot](https://pninefive.xyz/) · [Try the demo](https://pninefive.xyz/demo) · [User guide](https://pninefive.xyz/docs)

## Run locally

Use Node.js 24. No database, cloud account or secrets are required for the homepage or demo.

```sh
npm ci --ignore-scripts
npm start
```

`npm start` builds and runs `src/index.ts`. Node 24 runs the TypeScript server directly; only the browser bundle and the server renderer are built with esbuild.

Visit [the homepage](http://localhost:3000/), [interactive demo](http://localhost:3000/demo), [docs](http://localhost:3000/docs) or [changelog](http://localhost:3000/changelog). Demo changes reset on reload.

The account window defaults to Sign in; `/app?signup` opens Create account directly. Its left-side console grid and falling error tiles are decorative and never reflect live incidents. Pause the tiles with the control at the bottom of the left panel; reduced-motion preference uses static tiles. Google and GitHub are marked Coming soon and do not initiate login. See [the local design evidence](docs/login-window).

For real sessions start the API with PostgreSQL on port 4388. Open [the dashboard](http://localhost:3000/app). Set `OVERLINE_API_ORIGIN` on the web server to override the default `http://127.0.0.1:4388`. When using a local file, copy `.env.example` to `.env.local` and run `npm run build` followed by `node --env-file=.env.local src/index.ts`. Configure the API to trust the exact browser origin. Never place credentials in the API origin or browser bundle.

## Infrastructure console

In **Infrastructure → Add server**, choose the target, then Install manually and select the target OS. On Windows, run PowerShell as Administrator to install **pninefive Agent** (service ID `DownBadAgent`). It starts at boot and continues after sign-out. On macOS, use Terminal to install the per-user agent, which starts at sign-in. Both desktop commands verify their [release assets](https://github.com/shady-labs/downbad-agent/releases). Linux uses a shell with curl and Docker. Keep each one-time command private. The in-app **Infrastructure** docs explain data collection, Windows Services, Event Viewer and removal.

[Light setup preview](docs/agent/light.png) · [Graphite setup preview](docs/agent/graphite.png)

Select a server from the tabs or mobile picker in **Infrastructure**. The visible dashboard checks for new agent reports every five seconds. The agent normally sends one report every 30 seconds. The default **Blocks** view shows up to 24 reports, one stack per report. Each stack keeps its health color, including the newest reading. Hover to inspect the timestamp and value. Choose **Line** to connect adjacent readings. The browser remembers this preference. Network in and Network out are separate charts. Choose Live, 1m, 5m, 10m, 15m, 1h, 6h, 24h, 7d, 30d or 90d. Historical buckets show means and peak severity, including the partial current interval. Hover, tap or focus and use arrow keys to inspect values. Numeric history starts when the upgraded API receives reports. The agent needs no changes.

**Monitors → select a monitor** shows up to 24 live checks or 1h, 6h, 24h, 7d, 30d and 90d of historical results. Review passing and failed counts, uptime, minimum, maximum, average, P95 and P99 latency. Missing latency is excluded from timing statistics. Recent check details remain visible. The demo calculates from its own short simulated history.

[Light example](docs/observability/light.png) · [Graphite example](docs/observability/graphite.png) · [Monitor details](docs/observability/monitor.png)

CPU, memory and disk appear yellow below 70%, purple from 70% to under 90%, and coral from 90% up. These visual thresholds leave alert settings unchanged. Network traffic stays gray because the agent reports throughput without a capacity limit.

Monitor checks use yellow for healthy, purple for degraded and coral for failed. Public page colors reflect the worst observed result. Intervals without checks stay blank.

[Light graphs](docs/telemetry/light.png) · [Graphite graphs](docs/telemetry/graphite.png)

Expand **Docker** or **Private checks** to inspect the latest report. The demo simulates incoming samples. A real workspace displays data from its agents.

## Repository structure

| Path | Responsibility |
| --- | --- |
| `src/index.ts` | Express entry for `npm start` and Vercel |
| `src/server` | Routes (`site.ts`), same-origin API forwarding (`gateway.ts`), Markdown guides for people and assistants (`guides.ts`) and the machine `installers/` |
| `src/ui/entries` | Bundle entry points: browser routing and hydration (`main.tsx`), server rendering (`render.tsx`), the pre-paint theme script, docs search and status history |
| `src/ui/pages` | Public pages: `home/`, `radar/`, `Docs`, `Changelog`, `Status`, `VerifyEmail` |
| `src/ui/workspace` | The dashboard shell (`Workspace.tsx`) and one folder per feature: `monitors`, `infrastructure`, `alerts`, `status-pages`, `integrations`, `account`, `connect`, `demo` (the isolated simulated workspace), `diagnostics` |
| `src/ui/admin` | Platform administration and audited workspace visits |
| `src/ui/shared` | `contracts.ts`, `http.ts`, cancellable polling in `useResource.ts`, primitives, charts, `theme.ts` and preferences |
| `src/ui/styles` and `src/ui/assets` | Theme tokens, page styles, brand and font source. `tailwind.css` maps the Light and Graphite tokens to Tailwind utilities (`text-muted`, `bg-surface`, `font-mono`); the build emits only the utilities the UI uses, loaded last on every page |
| `scripts` | `build.ts` (esbuild), `smoke.ts` (post-release check) and the Windows installer check used by CI |
| `tests` | Node test runner suites by area, all strict TypeScript |
| `deploy/pilot/config.json` | Stable pilot hostname routing rules |

Read [SKILLS.md](SKILLS.md) for rendering, state, build, and verification conventions. The build generates browser assets in `public/assets` and the server renderer in `dist`.

The server checks the API before sending admin or workspace visit HTML. Only the API grants access. Browser requests use relative paths so passkeys and cookies remain on the web origin. Public HTML uses the API’s published status snapshot. The compact JSON feed remains at `/status/{slug}/data`.

## Use pninefive

### Publish a standalone status page

1. Sign in or create a workspace with a passkey. Open **Status Pages**.
2. Add a component, such as **Dashboard** or **Payments**, and set it to Operational, Degraded, Down, or Under maintenance.
3. Publish the page in **Page settings**. Its HTML is at `/status/<workspace>` and its JSON feed is at `/status/<workspace>/data`.
4. Use **Post status** for an outage or maintenance notice. Choose an affected component or make the notice page-wide. Review the preview and audience before publishing. Use **Post update** on the timeline to post follow-up updates and resolve the incident. A component’s manually set status and the incident’s lifecycle are managed separately.

Visitors see active incidents first. Select an incident title to share its URL while it remains in the published snapshot. Expand resolved incidents for the full timeline. Refresh for the latest UTC snapshot.

[Light preview](docs/status/light.png) · [Graphite preview](docs/status/graphite.png)

Deleting a manual component removes it from the page and keeps past incident updates in the history.

### Add monitoring or connect it to a page

- For an **HTTP** monitor, enter the URL to check. pninefive sends a GET and expects a 2xx response. For **TCP**, enter `host:port`.
- For a **heartbeat** monitor, save its private URL when you create it. Send a POST to that URL after every successful scheduled job. The interval and grace period determine when a heartbeat is missed.
- Add a webhook in **Alerts** for outage, recovery, or both. Test it from the dashboard and inspect **Recent deliveries**. Webhook receivers can deduplicate using the `X-Overline-Delivery` header.
- Enable **Show on the public status page** on a monitor to add it alongside manual components. Its state follows the checks, and its automatic incidents follow the worker’s outage and recovery transitions.

Published monitor charts default to 90 days. Choose 24h, 7d, 30d or 90d to inspect rolling hourly, six-hour or daily intervals in UTC. The overall percentage counts passing checks across the selected window. Shorter stacks show interruptions. Hover, tap or use the arrow keys for exact values. Manual components have no synthetic history. Visible pages refresh every 30 seconds and flag a stale snapshot on refresh failure.

## Pull request workflow

GitHub protects `master` for everyone, including admins. Direct pushes, force pushes and deletion of `master` are blocked.

1. Start a short-lived branch from the latest `master`. Use a fork if you lack write access.
2. Run the [local checks](CONTRIBUTING.md), update [HANDOFF.md](HANDOFF.md) before each push and push your branch.
3. Open a pull request into `master`. Include test results. For a hosted preview, use a branch like `preview/login` and review the build for the current commit. A contributor with merge access can merge their own PR without a second approval.
4. Merge on GitHub and verify the [production release](RELEASING.md). GitHub automatically deletes eligible source branches in this repository after merge. Forks control their own cleanup.

Batch related changes into one PR. Before a manual retry run `bash scripts/check-production.sh` from current master. See [release checks](RELEASING.md).

The [Production workflow](.github/workflows/production.yml) automatically deploys runtime changes on `master` through a Vercel hook, skips documentation and tests and leaves previews to Vercel only for `preview/*` branches. Ordinary branches use GitHub CI. Run the full test suite locally and include the results in your PR. Use `/demo` for preview checks without an API.

## Project guides

[Product ideas](IDEAS.md) · [Contributing](CONTRIBUTING.md) · [Deployment](RELEASING.md) · [Handoff](HANDOFF.md) · [Security](SECURITY.md) · [MIT](LICENSE) · [Geist Mono license](src/ui/assets/geist-mono-LICENSE.txt)

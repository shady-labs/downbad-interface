# pninefive web handoff

## Homepage setup cards · 29 Dec 2026 UTC

Web follow-up to [#150](https://github.com/shady-labs/downbad-interface/issues/150). The existing /#ai link opens three server-rendered Dashboard links. AI assistant uses the same cards to copy a prompt and offers selectable text when copying is blocked. Keep the guided PC prompt under /docs#manual-setup. No installer, API, workspace or permission changes.

The pre-hydration check in tests/status-pages.test.ts verifies the three active destinations and two method controls before hydration. Use the [setup screenshots and checks](docs/workspace-review/setup-cards.md) for review. Run the build, guide tests and scripts/check-monitoring.ts with local fixtures. The release owner verifies the master deployment and /#ai after CI. Revert only the web change if needed. Keep the wider epic open for its separate device and provider checks.

## Product cleanup · 29 Dec 2026 UTC

Agent v1.6.1 and CLI v1.1.6 are signed. Match both the Windows and shell bootstrap hashes to the agent release manifest. Keep the Delhi guide artwork and all three optional timing checks visible. Only the private invite enrolls a volunteer. Reviewed the public guide, OS tabs and pilot link in both themes at desktop and phone widths including 320px with enlarged text.

[49 changes and repeatable checks](docs/workspace-review/cleanup-49.md) for [#150](https://github.com/shady-labs/downbad-interface/issues/150). Deploy after [API #185](https://github.com/shady-labs/downbad-infra/pull/185) and migration 037. Companions are [agent #58](https://github.com/shady-labs/downbad-agent/pull/58) and [skills #45](https://github.com/shady-labs/downbad-skills/pull/45). Keep the API compatible with the earlier client. Roll back the web deployment first if needed.

Local checks cover both themes, desktop, narrow screens, enlarged text, history navigation, source switches, paused alerts and missing pages. Browser tests use isolated fixtures. Do not infer physical-device, inbox or authenticated production coverage from them. Manual coverage reminders are tab-local. GitHub Back restores in-memory steps while rechecking access. No secrets belong in history or screenshots.

Release owner should verify the live routes, installer hashes and public status after merge. Keep the private design comparison out of Git and record separately gated checks on the epic.

## Automatic GitHub setup progress · 29 Dec 2026 UTC

[Web #122](https://github.com/shady-labs/downbad-interface/issues/122) · [Guide](docs/github-import/README.md#read-setup-progress). Web only. The progress view defers the first poll after a fresh snapshot, resumes immediately on tab return and polls every five seconds while awaiting the first reading. Brief failures back off up to one minute. Keep access checks, explicit verification, retry after failed deploy and cancellation separate. Only confirmed steps fill. Other resource consumers retain immediate loading.

The isolated Chrome and Go rehearsal used the public fixture with synthetic authorization, disposable PostgreSQL and a real HTTP 200. Confirmed moving stripes, no manual refresh and no request after completion. Retest direct and PR paths, tab return, temporary failure, reduced motion and 320px at 200% in both themes. Release owner verifies the deployed web SHA and fixture. Revert web alone if needed. Coordinate future screen changes with #150.

## Production URL discovery · 29 Dec 2026 UTC

[Interface #122](https://github.com/shady-labs/downbad-interface/issues/122) · [Import guide](docs/github-import/README.md) · Ship the API first. No Vercel access or new GitHub permissions. For one candidate show the resolved endpoint and Edit. Multiple require selection. Empty results retain manual URL entry. Treat metadata as untrusted text and keep the final review. Regression checks cover both themes, keyboard, touch, zoom, service changes and older deployment-only responses. The synthetic fixture’s homepage produced a real worker HTTP 200 in the isolated API rehearsal with simulated OAuth and PR events. No live monitor edits. Roll back web before API.

## Public GitHub import · 29 Dec 2026 UTC

[Interface #122](https://github.com/shady-labs/downbad-interface/issues/122) · [GitHub App](https://github.com/apps/pninefive-monitoring) is publicly listed. Existing installation scope stays selected. Each member authorizes their own GitHub account and approves a production target and any diff. Earlier pilot limits below are historical.

[Fixture #4](https://github.com/shady-labs/pninefive-import-fixture/pull/4) served the reviewed bytes without GitHub deployment records. Rehearsed with system variables off and on, then restored the fixture settings. In disposable TLS Postgres, simulated GitHub consent and PR state, matched the live route and recorded a real worker HTTP 200 twice in separate runs. No second production monitor or external account was created. Watch first external installs for organization approval delays, GitHub quota, duplicate jobs and time to first reading.

Deploy after the API. [Walkthrough](docs/github-import/README.md) covers installation, a permanent site URL, the reviewed endpoint and manual fallback. Check /docs and the served GitHub import bundle. Keep OAuth consent with the user. Revert this web PR independently if needed.

## GitHub setup progress · 29 Dec 2026 UTC

[Interface #122](https://github.com/shady-labs/downbad-interface/issues/122) · [API #179](https://github.com/shady-labs/downbad-infra/pull/179), [web #148](https://github.com/shady-labs/downbad-interface/pull/148) and [skills #44](https://github.com/shady-labs/downbad-skills/pull/44) shipped. The pilot is limited to the owner's test workspace. The [fixture PR](https://github.com/shady-labs/pninefive-import-fixture/pull/1) produced one monitor. Its first scheduled probe returned HTTP 200 from iad1. The operator registered the verified production release on GitHub because the fixture host supplied no deployment record.

Progress is derived from the saved job. Only a recorded result completes the last segment, including a failed HTTP response. Screen captures use synthetic data. Checked 144 tests and Chrome keyboard and touch in both themes, including 320px and 200% text. The release owner verifies the production UI and records any remaining pilot checks on #122. Keep broader access gated. Reverting this display change has no effect on imports or monitoring.

## GitHub import pilot · 29 Dec 2026 UTC

[GitHub import #122](https://github.com/shady-labs/downbad-interface/issues/122) · Roll out after the API and migration 033, then publish the skills guidance. [Synthetic Chrome captures](docs/github-import/README.md) cover Light and Graphite, keyboard, touch, narrow screens and enlarged text. Browser fixtures simulate GitHub. Reverting the entry point leaves previously created monitors intact.

The initial pilot verified one selected fixture repository and one real deployed reading. Keep the workspace allowlist in place. Keep existing URL and host flows. No agent or CLI release.

## Monitoring polish · 29 Dec 2026 UTC

[Scope and evidence](docs/observability/monitoring-polish.md) · [API receiver](https://github.com/shady-labs/downbad-infra/pull/177) · [agent](https://github.com/shady-labs/downbad-agent/pull/56) · [skills](https://github.com/shady-labs/downbad-skills/pull/43). The web gateway relays the interface capability on a successful report only. Keep aggregate charts and earlier release links. The owner completes Windows browser actions.

The release owner checks the shared manifest, production SHA, guide, redirects and installers after the API and signed assets are ready. Record final results on the PR. A real Windows user still needs to exercise Codex Desktop, sign out and reboot. See the roadmap for the remaining Monitors request budget.

## Sign-in homepage link · 28 Dec 2026

[Issue #123](https://github.com/shady-labs/downbad-interface/issues/123). `Auth.tsx` places the shared `Brand` wordmark in an absolute header over both columns. On desktop it lines up with the heading in the decorative column. On phones it sits opposite the theme toggle, and at 320px with 200% text it switches to `p[95]` without overlap or horizontal scroll. It's the first Tab stop, and Enter, click and tap all open `/`. A new test renders both screens and fails without the change. Node 24 typecheck, 134 tests and build passed. Checked in Graphite and Light at desktop, 375px and 320px. Next: review and merge. Not yet released.

## Deployment budget · 28 Dec 2026 UTC

Keep related changes in one PR. Use `bash scripts/check-production.sh` on current master before a manual retry. It checks for a pending production deployment and compares the live tree with master. CI tests the filter on disposable history, including mixed changes, renames and a missing baseline. It would skip four of the last 30 web merges through 653fdb2. Node 24 typecheck, 133 tests and production build passed. A dedicated master-only hook is configured. The Production workflow replaces direct Git production builds. Preview branches stay native. Release owner to verify hosted checks, production revision and health. See the companion PR for final rollout status.

## Ongoing Delhi hosting · 27 Dec 2026

[Community probes #132](https://github.com/shady-labs/downbad-interface/issues/132) · [Coordinator and host guide](docs/delhi-pilot.md). God Mode defaults to a 24-hour trial. Skip trial asks the host for ongoing consent immediately. Offer ongoing hosting leaves a paired trial untouched until accepted. The Windows service requires local approval. Keep the trial foreground, the invite single use and the quick test optional. No live invitation or field test during rollout.

Deploy the matching API before the host flow. Verify the signed probe-v0.3.0 download against the web pin before merging. Local Node 24 build and suite plus isolated Chrome flows covered both themes, keyboard, 320px at 200% text, decline, acceptance, holds and withdrawal. The integrated branch retains the service cutover evidence in #144. See the PR for final CI and deployment evidence. Preserve operator-assisted withdrawal if the web flow is rolled back. The coordinator owns private permissions, provider retention, bandwidth, real Windows resource and restart checks and matched readings.

## Technical rebrand · status and radar · 27 Dec 2026

[Web #125](https://github.com/shady-labs/downbad-interface/issues/125) · [Status #126](https://github.com/shady-labs/downbad-interface/issues/126) · [Integration #127](https://github.com/shady-labs/downbad-interface/issues/127). [Web #142](https://github.com/shady-labs/downbad-interface/pull/142) and [API #170](https://github.com/shady-labs/downbad-infra/pull/170) shipped. The web gateway uses api.pninefive.xyz. The [status host](https://status.pninefive.xyz/) passed the public-only route matrix on both addresses. Verify the status alias independently of /status/pilot. See [acceptance evidence, outage fallback and retention decisions](docs/technical-rebrand). Roll back the upstream separately and preserve both sign-in domains. No retirements.

Local typecheck, tests and build passed with the Delhi work integrated. Disposable Chrome checks covered first and returning accounts, both old sign-in paths and no repeated save offer. Both themes passed keyboard, phone, 200% text and stale or unavailable data tests. Physical-device coverage is separate. The release owner should review the [agent matrix](https://github.com/shady-labs/downbad-agent/issues/49) and aggregate legacy traffic before sign-off. Next review on 27 January 2027.

## Guided Delhi setup · 27 Dec 2026

[Community probes #132](https://github.com/shady-labs/downbad-interface/issues/132) adds an audited single slot in [God Mode](https://pninefive.xyz/admin#probes). Follow the [runbook](docs/delhi-pilot.md). Deploy API migration 030 and verify the separate signed Windows x64 probe-v0.2.0 before releasing the web pin. No regular agent changes.

**Handoff** · Leave invitations closed until the coordinator confirms private permission, provider retention, budget and a cutoff. Review consumes the one-time link. Confirm the matching PC in the same browser profile. Wait for the first receipt before counting participation. Local fixtures exercise this flow, including withdrawal. Real Windows resource, removal and field evidence remain pending. Keep the optional baseline independent.

## Returning sign-in guidance · 27 Dec 2026

[Returning sign-in #126](https://github.com/shady-labs/downbad-interface/issues/126). Docs and changelog now explain why old-key sign-in can go straight to the workspace. Use Workspace & account → Passkeys → Add backup passkey for another device. The server decides whether to offer setup.

Node 24 clean install, typecheck, 122 tests and production build passed. At push, hosted checks and rollout are pending. Release owner should verify API first, then web, and confirm both sign-in domains and worker health. Keep both keys usable. No migration or key rotation is required.

## Invited Delhi host · 27 Dec 2026

[Web #134](https://github.com/shady-labs/downbad-interface/issues/134) adds [host controls](docs/delhi-pilot.md) under /delhi/pilot. The public guide remains manual. A dedicated browser session gates consent, a public device ID match, recent measurements, local guidance, active hours in IST and withdrawal. No analytics or workspace credentials. Pairing alone proves no traffic.

Node 24 production build and 122 tests passed locally. Synthetic Chrome covered Light and Graphite, desktop and mobile, keyboard, 320px at 200% text, approval, denial, controls and deletion. These checks do not establish a live Delhi result. Keep invitations closed. Release owner to verify the API, signed Windows x64 probe-v0.1.0 and CI before rollout, then verify production SHA, manual guide, closed pilot and health. If needed, stop dispatch first, preserve withdrawal and roll back web. No volunteer activation, trial evidence or wider launch implied.

## New Delhi field guide · 27 Dec 2026

The unlisted [guide](https://pninefive.xyz/delhi) uses the shared Light and Graphite themes, pixel bot and a responsive India Gate illustration. `DelhiGuide.tsx` renders the two steps, `entries/delhi.ts` selects the command and updates the three readings, and `delhiResults.ts` validates paste input. The example cannot be copied as a real summary. Results stay in this tab, clear on exit and stay out of print. Keep login, analytics and automatic requests off this route.

The [pilot coordinator](https://github.com/shady-labs/downbad-interface/issues/133) still needs consent before collecting a private baseline. That manual step is independent of the optional pilot above.

Web release only. The build and all 118 tests passed locally. Chrome checks passed for keyboard, both themes at nine widths, command copies, synthetic results, clipboard fallback and three-page print. Native Windows shell execution was not tested. The release owner should check CI, the production SHA, /delhi assets and health after merge. See the release PR for live evidence. Roll back just the web deployment if needed.

## Passkey save feedback · 27 Dec 2026

[Sign-in follow-up #126](https://github.com/shady-labs/downbad-interface/issues/126). A browser can return no credential after biometric approval. The UI no longer guesses why. Keep the signed-in session and old key. See [recovery](docs/compatibility.md#moving-a-passkey).

Node 24 typecheck, 117 tests and the production build passed. Local Chrome with a virtual authenticator covered the retry and direct login. At handoff, CI and deployment are pending. Release owner should verify API first, then web. A physical Apple Passwords save and subsequent direct login are still needed to confirm the reported Mac case. Keep both domains available.

## Passkey save recovery · 27 Dec 2026

[Returning sign-in #126](https://github.com/shady-labs/downbad-interface/issues/126) follow-up. A successful original-domain sign-in creates a session. Saving a key on pninefive.xyz still needs device confirmation. Help now groups the old-key choices without disabled providers. A cancelled save can retry in place. Stale requests require fresh old-key proof through the existing backup flow. Never replay a submitted registration or mark a duplicate as migrated. [Recovery guide](docs/compatibility.md#moving-a-passkey).

Web only. Reconciled the separate #130 field guide. Local typecheck, web tests, production build and Chrome with disposable credentials passed for cancellation, retry, duplicate, expired request renewal, old and native sign-in, both themes, mobile and keyboard. Release owner verifies CI, deployed assets, smoke and worker after merge. Keep both origins active. Roll back just the web build if necessary. Broader status and domain work is still open.

## God Mode passkey migration · 27 Dec 2026

[API #161](https://github.com/shady-labs/downbad-infra/pull/161) and migration 028 go first. The parallel security observations release owns 027. [Interface #126](https://github.com/shady-labs/downbad-interface/issues/126) remains open for the other domain work. Go to God Mode → Users for totals and per-account status. Older keys may stay Unknown until sign-in. The primary sign-in always uses the current domain. Can’t use your passkey? contains both original-key paths and expands after a browser denial.

Local typecheck, 112 tests, build, synthetic Chrome and disposable PostgreSQL covered native and legacy sign-in, cancellation, backup, admin authorization, filtering, keyboard and both themes at desktop and phone widths. Release owner should verify production smoke and both domain challenges after CI and merge. Preserve the API and old host on rollback. See [tracking and review](docs/compatibility.md#passkey-migration-in-god-mode).

## Native passkeys · 27 Dec 2026

[API #154](https://github.com/shady-labs/downbad-infra/pull/154) must be live first. pninefive.xyz is the default RP for new accounts, returning sign-in and backups on the public site. Keep the pilot, its related-origin document and the explicit old-key paths. Session changes must reach sibling tabs without self-dismissing the optional upgrade. Current sessions, old passkeys and pending approvals stay intact.

Local disposable TLS PostgreSQL and Chrome virtual credentials covered related sign-in, original window, skip, cancellation, migration, same-workspace return and new signup. Verify CI and both production hosts after release. See [compatibility](docs/compatibility.md). Restore the previous client if needed and keep both API verifiers live. Reconciled the parallel public analytics changes in #121. Keep all login and passkey windows outside analytics.

## Public page analytics · 27 Dec 2026

[Web PR #121](https://github.com/shady-labs/downbad-interface/pull/121) loads a browser module on production home, radar and guide pages. The server renderer alone cannot run a React effect. Keep the pninefive.xyz allowlist and URL filter in the browser entry. No API changes or credentials are needed.

Local build, 109 tests and desktop/mobile Chrome checks passed, including a blocked collector. Pending at push are hosted CI and production verification. The web maintainer should match the deployment SHA, check health and compare changelog page views before and after one ordinary visit. Record the outcome on the PR. Roll back the web deployment if needed.

## Returning-user sign-in · 27 Dec 2026

Deploy after [API #152](https://github.com/shady-labs/downbad-infra/pull/152). Keep the direct prompt first. After a browser denial, offer **Open passkey window**. The original site prompts on a click. Only pninefive.xyz redeems the one-time challenge. Retain the manual original login link for blocked windows. No setup links or session cookies cross the window boundary.

Tested using an isolated Chrome virtual passkey and disposable PostgreSQL. Immediate prompt failure, cancellation and return to the same workspace passed. Check the hosted Windows and web runs, then verify both origins, the related-origin document and worker. Roll the web build back first if needed.

## Distribution · 27 Dec 2026

[Agent v1.5.2](https://pninefive.xyz/source/agent/releases/tag/v1.5.2) and [CLI v1.1.5](https://github.com/shady-labs/downbad-infra/releases/tag/cli-v1.1.5) start new approvals on [pninefive.xyz](https://pninefive.xyz). Existing installations keep their names, history and credentials. See the [compatibility plan](docs/compatibility.md).

The signed v1.3.2 → v1.5.1 → v1.5.2 upgrade passed on hosted Linux, Windows and macOS in [agent CI](https://github.com/shady-labs/downbad-agent/actions/runs/52134437514). The Windows enrollment fixture now reads the independently verified manifest. Keep denial, checksum mismatch and first-report tests enabled.

Agent release and CLI provenance verified. Check the deployment SHA, both enrollment scripts, setup guide digests, trusted redirect targets and worker health. Keep the previous web build available for rollback. Publication to external directories remains separate in skills #14.

## pninefive rollout · 27 Dec 2026

[Epic #116](https://github.com/shady-labs/downbad-interface/issues/116) · Use [pninefive.xyz](https://pninefive.xyz) for pages, setup prompts, guides, REST, MCP and the two fixed CLI installer paths. Keep the pilot router online for related-origin sign-in and earlier clients. Share [gateway history](https://pninefive.xyz/radar/pninefive) and use the pninefive favicon. Old bookmarks and the original radar feed ID still work.

Review the full and compact marks in both themes. Check pninefive.xyz and the original RP after deploying, including the related-origin document, login, installer bytes and worker.

The release owner verifies the API before the web rollout, then the agent source and skills. Track final deployment checks on the epic. Preserve previous hosts, published downloads, updater paths, migration guards and the single scheduler. Revert the affected PR or restore the last working deployment if needed.

## Opt-in Vercel previews · 27 Dec 2026

Every pull request runs GitHub CI. Choose a branch such as `preview/login` for a hosted review. Routine branches save deployment capacity. Merging to `master` triggers production. See [release steps](RELEASING.md).

Node 24 typecheck, build and 90 tests passed. Local branch matching covered production, opt-in, routine and nested names. Release owner to check the ordinary PR, then verify the production SHA and health after merge. Record quota delays and final results on the paired PRs.

## Current priorities and pending decisions

**Monitoring · 29 Dec 2026.** [Current status](#monitoring-polish--29-dec-2026-utc) supersedes the earlier monitoring candidate below. Check the [live board](https://github.com/orgs/shady-labs/projects/1/views/2) and linked PRs before a new rollout. Keep physical Windows validation separate from native CI.

**Community probes · 27 Dec 2026.** [Web #132](https://github.com/shady-labs/downbad-interface/issues/132) is P2. The coordinator should obtain permission for [three manual checks](https://github.com/shady-labs/downbad-interface/issues/133), then a separate agreement for one foreground trial. Keep host details and raw output private. Review the [roadmap](IDEAS.md#community-probes--new-delhi-first), live project and [trial evidence](https://github.com/shady-labs/downbad-infra/issues/164) before deciding whether to expand.

**P1 · Domain migration · 27 Dec 2026.** See the [current evidence](docs/technical-rebrand) and [integration checklist](https://github.com/shady-labs/downbad-interface/issues/127). Keep both sign-in origins and all earlier monitor history.

Verified the project cards, native parent links and 11 blockers. This roadmap change schedules no sprint and changes no runtime settings. Service destinations, sender verification and retirement decisions are pending. See [the plan](IDEAS.md#p1--technical-rebrand-and-domain-migration) and [final review](https://github.com/shady-labs/downbad-interface/issues/127) before any cutover. Revert the documentation patch to undo this roadmap edit.

**Monitoring quality · 27 Dec 2026.** Interface release candidate on `feat/monitoring-quality`. See the [live board](https://github.com/orgs/shady-labs/projects/1/views/2) and [roadmap](IDEAS.md#current-priority--monitoring-polish--29-dec-2026). The release owner should verify CI, merge, match the deployed revision and smoke-test both web addresses. Record final deployment evidence on the PR. Roll back through a web revert if needed. No API, release pin, scheduler, database or Vercel setting changes.

- [HTTP evidence](https://github.com/shady-labs/downbad-infra/issues/125) consumes optional fields from [API #141](https://github.com/shady-labs/downbad-infra/pull/141). Keep old readings valid and the first byte cumulative. Product and API owners still decide simultaneous checks and regional alert policy.
- [PC setup](https://github.com/shady-labs/downbad-interface/issues/63) now calls out Install manually. Tested keyboard handoff through the Windows command button in a simulated workspace and separately verified clean-host install and first report on [hosted Windows, macOS and Linux](https://github.com/shady-labs/downbad-agent/actions/runs/52112381928). QA should still exercise Codex Desktop on a personal Windows PC. No physical phone or manual screen reader run.
- [Infrastructure](https://github.com/shady-labs/downbad-interface/issues/44) explains stale and missing observations. Keep network traffic neutral until agent [#15](https://github.com/shady-labs/downbad-agent/issues/15) and [#16](https://github.com/shady-labs/downbad-agent/issues/16) provide reliable capacity and counter evidence. An isolated private heartbeat drill verified provider acceptance for one outage and one recovery, incident resolution and full fixture removal. Inbox placement remains unverified.
- Node 24 typecheck, build and 100 tests passed. Independent UX review found a missing setup step, clipped labels and ambiguous timestamps. Rechecked the corrections in Chrome at 320, 390 and 1366 pixels across Light and Graphite, with 200% text at 320. Keep the mobile single-column regression check. See [route budgets](docs/observability/route-budgets.md) and [chart and polling results](docs/observability/chart-benchmarks.md). Web performance owner should repeat first-paint measurements on an idle host before changing loading strategy.

**Workspace review · 27 Dec 2026.** [API #134](https://github.com/shady-labs/downbad-infra/pull/134) deployed with migration 024 before [web #102](https://github.com/shady-labs/downbad-interface/pull/102), including Reports #101. [Agent v1.5.1](https://github.com/shady-labs/downbad-agent/releases/tag/v1.5.1), [skills #34](https://github.com/shady-labs/downbad-skills/pull/34) and [CLI v1.1.3 installers](https://github.com/shady-labs/downbad-infra/pull/136) were verified. The earlier Vercel quota block cleared.

**Scope and evidence.** See the [four packages](docs/workspace-review). Checks include both themes, long duplicate monitor names at 200% text, keyboard focus, disposable passkeys, machine onboarding, a custom port saved to PostgreSQL and synthetic delivery. New checks inherit the server name. Existing resources keep their names and links. Email preview and stop are independent of sign-in. Preserve both routes on rollback.

**Follow-up validation · 27 Dec 2026.** Rehearsed server-only and combined enrollment, existing monitor reuse, custom endpoints and backup passkeys on disposable services. The follow-up clarifies check frequency and covers clipped controls inside narrow cards. Check the [validation PR](https://github.com/shady-labs/downbad-interface/pulls?q=is%3Apr+head%3Aqa%2Fverify-workspace) for CI and production results. [API #137](https://github.com/shady-labs/downbad-infra/pull/137) independently exercises recipient opt-out during dispatch. Physical phone keyboard and manual screen reader checks remain pending. Follow the [device checklist](docs/workspace-review#repeatable-checks).

**Admin reports · 27 Dec 2026.** [API 133](https://github.com/shady-labs/downbad-infra/pull/133) deployed first. Migration 023 and read-only runtime access verified. The [Reports tab](README.md#admin-reports) requires platform access. Keep report data and evidence private. The two documentation screenshots contain synthetic examples only.

Build, typecheck, 77 tests, existing admin context and keyboard checks passed. The disposable TLS database, Go API and web gateway served ten reports in both themes at desktop and phone widths. Reading all sections requested no images. The first screenshot opened with one request. Release owner to record final import verification, CI, preview and production checks on the paired PRs. Roll back the web deployment independently or withdraw a report by clearing its published flag.

**Device uptime · 27 Dec 2026.** [API 132](https://github.com/shady-labs/downbad-infra/pull/132) and [web 99](https://github.com/shady-labs/downbad-interface/pull/99) shipped with migration 022. This web follow-up shows device status directly from agent check-ins. Website uptime starts blank. Only Port uptime asks for a recent outgoing IP and requires an explicit TCP port. Leave existing monitors alone. Combined enrollment is unchanged. Never log signed relay data or assume an outgoing IP hosts a website.

**Verification** — Build, typecheck and 76 tests passed. Checked keyboard navigation, both themes, duplicate review and server changes. Disposable signed-in tests covered machine-only, combined and manual onboarding. Release owner to confirm CI, preview and both production demo origins in the PR. Restore the previous web deployment on regression. No migration or agent changes. Dynamic retargeting remains out of scope.

**Dashboard UX review · 27 Dec 2026.** [Issue 97](https://github.com/shady-labs/downbad-interface/issues/97) covers the monitor page. [All four packages](docs/ux-review) cover the 44 audit cases. [API 131](https://github.com/shady-labs/downbad-infra/pull/131) shipped first at 63eb1c8. Vercel applied 021, runtime preflight passed and the API and worker reported online. No client binary, new credential or permissions change.

**Web release owner** — Check the associated PR for final CI, merge revision and live evidence. Node 24 typecheck, 75 tests and production build passed locally. The signed-in fixture covered HTTP, TCP, scheduled jobs, replacement, alert queueing, incident publication, backup login and enrollment. When switching workspaces, keep valid pending authorization IDs and clear unrelated resource routes. Recheck the two-server case after changing any route, picker or link endpoint. Create-only requests must stop on a late match. Review reuse explicitly. Test passkeys and writes only with disposable workspaces. Use the public demo for production smoke tests. Roll back web first if needed, keep 021 in place.

**Boundaries** — A server can report without an external check. Automatic matching still applies to approved combined enrollment. Alert replacement has two writes and warns if the old rule stays enabled. Incident drafts stay in the current workspace in memory. Link-event retention remains an API follow-up. [Previous detail and composer work](https://github.com/shady-labs/downbad-interface/pull/96) is merged.

**Documentation reminder · 26 Dec 2026.** The [PR workflow](.github/workflows/docs.yml) reads changed filenames and addition counts without checking out code. Opening, reopening and new commits trigger it. Editing the handoff in the PR description does not rerun it. Check the latest summary after pushing. An incomplete file list calls for manual review. Verify meaningful edits, per-push freshness and any shared roadmap change during review. See the workflow PR for fixture tests and rollout evidence. No branch rules change.

**Parallel work · 26 Dec 2026.** Read the [open PRs](https://github.com/shady-labs/downbad-interface/pulls) alongside the board for changes since this snapshot. Keep the [PR handoff](.github/pull_request_template.md) current on every push. This docs-only change follows the [coordination rules](AGENTS.md#keep-parallel-work-visible). Check its PR for test and merge evidence. The location release is in review.

**Snapshot · 26 Dec 2026.** Follow [Team updates](AGENTS.md#team-updates) and refresh the [live board](https://github.com/orgs/shady-labs/projects/1/views/2) before briefing a teammate. Issue #125 is in progress. Older rollout notes below describe their own release dates.

- **Shipped** — Sprint 4.9 linked server and endpoint setup with [agent v1.5.0](https://github.com/shady-labs/downbad-agent/releases/tag/v1.5.0). Sprint 4.10 added verified email alerts, audited admin controls and branded messages ([web](https://github.com/shady-labs/downbad-interface/pull/91), [API](https://github.com/shady-labs/downbad-infra/pull/124), [setup guidance](https://github.com/shady-labs/downbad-skills/pull/30)). Provider acceptance was confirmed. Gmail rendering still needs recipient feedback.
- **HTTP locations** — [Web PR #95](https://github.com/shady-labs/downbad-interface/pull/95) records the API-first rollout and QA in US East, Mumbai and Singapore. Keep [regional monitoring](https://github.com/shady-labs/downbad-infra/issues/125) open for remaining scope.
- **Next numbered milestone** — Sprint 5 covers [asset inventory and findings](https://github.com/shady-labs/downbad-infra/issues/80) and the [security dashboard](https://github.com/shady-labs/downbad-interface/issues/54). The [roadmap](https://github.com/shady-labs/downbad-interface/blob/master/IDEAS.md#proposed-roadmap) keeps performance work conditional on measurements.
- **In this repo** — Show the location, measured response, threshold and reason in monitor details and Copy for AI. Keep the default view simple. [Windows onboarding #63](https://github.com/shady-labs/downbad-interface/issues/63) was open outside the board. Compare it with the current browser flow before deciding whether any gap remains.

**Briefing verification** — Typecheck, 70 tests and the production web build passed locally. Check the docs PR for hosted results. Verify the Vercel production SHA after merge.

## Landing page redesign · 27 Dec 2026 (local, uncommitted)

On `ux/landing-revamp`, branched from master after #107. `Home.tsx` follows the sign-in window's style: yellow "Know" and purple "down bad." with offset shadows, scanlines, purple-ruled intro text, a spec strip (30s reports, 90d history, outbound HTTPS, passkeys), the live radar, the five assistant prompts, four feature tiles, the host-agent terminal and a closing call to action. The FAQ is removed. Header, footer and guide-page links are lowercase. The theme toggle is icon-only (it shares `.theme-icon` with sign-in). `Brand` drops the `down-bad.svg` mark and becomes the wordmark plus a cursor block; the collapsed rail shows `db`. The favicon still uses `down-bad.svg`.

**Checks:** typecheck clean, 89/89 tests (the homepage copy assertion now expects "Try the demo"), build passes. Checked in the browser in Graphite and Light at desktop and 375px, with keyboard focus in the header and the expanded and collapsed demo rail.

## Codebase overhaul · 27 Dec 2026 (in progress)

On `refactor/typescript-tailwind`, in reviewable chunks. Goals: TypeScript only, no `any`, fewer scripts, a feature-grouped UI layout and Tailwind in place of most hand-written CSS, with no visual change.

**Part 1, server and tests.** `src/index.ts` is the Express and Vercel entry. `src/server/` holds `site.ts`, `gateway.ts`, `guides.ts` and the `installers/` scripts. The server imports the esbuild renderer as `#render`: package.json `imports` points at `dist/render.mjs`, and tsconfig `paths` points at `src/ui/render.tsx` for types. Tests are `tests/{server,installers,status-pages,workspace,connections,architecture}.test.ts` plus `helpers.ts`. The architecture test now fails on any JavaScript file. The browser rehearsal scripts were deleted: they needed an uninstalled Playwright and disposable fixtures, and CI never ran them. Historical notes below may still mention them.

**Evidence.** On Node 24: typecheck clean, 87/87 tests, build passed. A scratch visual harness, not committed, records screenshots and full computed styles for 20 routes and dialogs × Light/Graphite × 1366/820/390 px. Its output matched the master baseline except for known run-to-run noise. **Vercel:** the first preview failed because Vercel transpiles `src/index.ts` with the project tsconfig, and the explicit `"types": ["node"]` could not be resolved there. That entry was removed; installed `@types` still load automatically. A local `vercel build` then succeeded, and the packaged function served /, /app, /demo, /docs, /enroll.sh, /llms.txt and assets.

**Part 2, layout.** UI files are grouped by feature. See the README component map. A script moved 59 files and rewrote every relative import with an explicit `.ts`/`.tsx` extension. Visual harness: identical to the master baseline apart from simulated demo values (latency, one metric width).

**Part 3, types and dead CSS.** `noUncheckedIndexedAccess` is on, and the 214 lookups it flagged are fixed with guards, `for…of` loops or typed helpers. Two `!` assertions remain where loop bounds guarantee the index (`ErrorRain.tsx` shuffle, `tetris.ts` `widthAt`). There is no `any`, `@ts-ignore` or `as unknown as` anywhere. 99 rules for 31 classes no component uses were removed after checking that none are built dynamically. Visual harness: no change.

**Part 4, Tailwind pipeline (done).** `scripts/build.ts` compiles `src/ui/styles/tailwind.css` with `@tailwindcss/node` and the oxide scanner over `src/ui/**/*.{ts,tsx}`. It is served as `/assets/tailwind.css` after the page styles. The first attempt blanked every border radius because the theme key `--radius-panel` matched the token's name. A test in `tests/architecture.test.ts` now rejects `:root`, `@property` and `@layer` in the output. The home sections' `block` class collided with Tailwind's `block` and became a padding utility. Visual harness: no change.

**Part 5, CSS to utilities (done).** Four passes, one per area: public pages; account, connect and shell; monitors and infrastructure; alerts, status pages, integrations and admin. About 135 classes moved into JSX, and the CSS went from 2,307 to about 1,630 lines, not counting `tailwind.css`. `app/email.css` became empty and was deleted. Each pass ended with no differences against a master baseline beyond known noise (simulated demo values). Midway, Chrome updated to 159 and native `<select>` controls drew 4px wider, so the baseline was recaptured from `origin/master` on the same Chrome.

**Deliberately left in CSS.** Shared primitives (`.button`, `.card`, `.pill`, console inputs, composer pieces), theme tokens and `.status-review[data-theme]` scopes, SVG fill and stroke, keyframes, `:has()` and sibling logic, and rules whose higher specificity is what makes them win (`.react-dashboard …`, `.linked-panel …`). Also everything for the server-rendered public status page (`Status.tsx`, `status.css`, `StatusHistory.tsx`), which the visual harness can't capture. `max-height: 620px` rules on the sign-in card stay in CSS because no height variant is registered.

**Not covered by screenshots, checked by reading:** hover and focus states, the admin console, the `/connect` review page, closed dialogs and menus. Pass 4 also ran extra click-through captures for the status-page and developer dialogs, which matched.

**CI fix:** the `windows-enrollment` job failed because `scripts/check-machine.ps1` still read `src/enroll/machine.ps1`. It now reads `src/server/installers/machine.ps1`, and `tests/installers.test.ts` checks that every path the script reads exists, so the Linux test job catches a moved file.

**Next:** review the draft PR. A Light/Graphite smoke test of hover states and the admin console in the Vercel preview is worth doing before merge.

## Sign-in Tetris rework · 27 Dec 2026

On `ux/tetris-grid-motion`. The old animation translated a whole-piece box with CSS, spun it off-grid, and floated the code as a badge above it that jumped into a cell on landing. Now `tetris.ts` `route()` precomputes grid frames (one row per tick, at most one rotation or shift, all moves above the stack). `labelCell()` puts the code in the block nearest the piece's centre. `ErrorRain.tsx` renders the board, falling piece and ghost in one pixel-true SVG. Colours are fixed per code, and pieces fade behind the headline. Interface only. No API, data or credential changes.

Node 24 typecheck, build and the full suite including the new `tests/tetris.test.mjs` passed. In the local browser: Graphite and Light at desktop, the 375px phone layout (panel hidden), pause/play, and a 45-second autoplay run with no overlap or stall. `check-auth-window.mjs` was updated for the new selectors but not run, because it needs the disposable API/PostgreSQL fixture. Reduced motion uses the same static board path but was not emulated in the browser. Local only, awaiting approval to push.

## Login window iteration · 27 Dec 2026

Local design iteration on `ux/login-window`, independent of PC setup PR #104. Account entry defaults to Sign in, with `/app?signup` for explicit creation links. Preserve the existing passkey requests, errors and approval return paths. The generic mark is removed from account entry, the theme switch is icon-only, recovery help follows the primary action, and Google/GitHub are disabled future options. A 60/40 console-grid/form split, bounded synthetic falling error tiles, pause/reduced-motion behavior and native pixel scrollbars provide the requested visual direction. App surfaces contain scrolling inside their panels; public pages retain document scrolling.

Validation stayed focused at the user's request: Node 24 build/typecheck and one disposable passkey/browser journey passed, including cancellation/retry, default sign-in, a fitting signup form without overflow, and desktop/short-phone scroll containment. Initial harness assertions ran before demo content was ready and tried a mobile-hidden account control; both were corrected before the passing run. No full 84-test run or broad browser matrix was performed for this iteration. A separate reduced-motion check passed with static tiles and no unused signup scrollbar. Native OS passkey dialogs, manual screen readers and real mobile keyboards remain unverified. See [screens and commands](docs/login-window).

**Release prep · 27 Dec 2026.** Opened for merge into `master`. The `ux/login-window` branch was the only remote branch with unmerged work; `fix/steady-telemetry-charts`, `ui/live-telemetry-dashboard` and `ui/infrastructure-console` were already fully merged. Restored the #104 Unreleased entry that the master merge had dropped. On Node 24: clean `npm ci --ignore-scripts`, typecheck, all 84 tests, production build and `scripts/check-tetris.mjs` passed. The local in-app browser checked /app in Graphite at desktop width and Light at 375px with no document overflow, keyboard focus on the account switcher, and /demo#infrastructure with internal workspace scrolling and no console errors. Not rerun: `check-auth-window.mjs` and the other passkey scripts (they need a disposable API/PostgreSQL fixture), native passkey dialogs and screen readers. After merge, verify the Vercel production SHA, /app, /demo and pilot health.

## Branded email previews

Email graphics live in src/ui/assets. scripts/build.mjs copies the v1 logo and bot to stable public paths. The optional `node scripts/render-email-art.mjs` exporter uses Playwright and local Chrome. For future changes, increment the artwork version and keep previous files and routes. Never add recipient data to image URLs.

Deploy these additive assets before switching the Go template. Verify /assets/email-logo-v1.png and /assets/email-bot-v1.png return PNGs without authentication at the configured app origin. Keep them accessible even if the sender rolls back. The web build and 70 tests passed locally. Local previews covered all six messages on desktop and mobile, with images blocked and with styles stripped. Check both live web origins against the committed PNGs before switching the sender. Confirm Gmail rendering separately with approved recipients.

## God Mode and alert creation

In Alerts, Create alert and Quick actions → New alert use the same channel picker. Empty workspaces also get two direct choices. The monitor shortcut carries its selection into the picker. The server shortcut keeps the specific server in the email form. Keep webhooks usable during an email outage.

Deploy after the visit-aware API. Keep the workspace header on the admin email management path in both shared/http.ts and the gateway. The visit context supplies the slug. Keep recipient confirmation separate and signed out. Run scripts/check-email.mjs for keyboard, mobile, both themes, visits and regular sessions. Test with simulated deliveries only. Verify both production aliases after merge, then update skills. Roll back the dashboard first.

## Sprint 4.10 · Email alerts

Deploy the compatible API and migration 019 first. BREVO_API_KEY and BREVO_SENDER_EMAIL belong only on the API. If configuration is absent, the dashboard keeps webhook creation, history, removal and disable controls available. A first report unlocks an optional setup link. Server and monitor email rules are private to a signed-in workspace. No credential or email addresses go to an assistant or demo provider.

A verification link opens /app with the one-time credential in a fragment. Strip it before authentication and origin routing. Only a recipient click submits a same-origin POST to /app/api/email-verification without cookies or redirects. Do not log these links, paste them into chat or include them in screenshots. Test permissions, stale sources, verification, accepted versus delivered and disabled states with synthetic data. The demo uses local fake addresses only. No live mail in CI.

Local checks passed on Node 24 with 69 tests, build and typecheck. The external Chrome email fixture exercises explicit confirmation, dashboard-only setup, test status, disable and deletion, absent provider, unavailable source and simulated monitor selection on Light and Graphite at 390 and 1366 pixels. This verifies the UI using disposable fixtures. A real inbox requires configured sending credentials and separate consent.

Run npm ci --ignore-scripts, npm run build, npm test, then node scripts/check-email.mjs with Playwright and Chrome. Use SCREEN_DIR for synthetic captures in both themes. Run coverage, links, targets and quality checks. Confirm preview and deployed SHAs, /docs/alerts.md and /demo#alerts. Use a separately approved recipient for any real test and confirm inbox arrival separately. On rollback restore the prior web before API changes. Keep the additive tables.

## Sprint 4.9 · One browser decision

The assistant outage check focuses Refresh before making the fixture unavailable. This avoids a background poll detaching the control during the previous pointer wait after sidebar resizing. The browser still must render the failure, hide the badge and recover on retry. Run the disposable combined rehearsal with --both for proposed HTTPS and --manual for a browser-entered TCP check.

Migration 018, API #120 and web #87 are live. Agent v1.5.0 adds optional endpoint prefill. Only set DOWNBAD_MONITOR_TARGET for a single verified enrollment. Windows elevation can drop the value. Keep browser entry for that case and older binaries. Stop if the endpoint differs or the agent rejects it.

The signed release from [agent #37](https://github.com/shady-labs/downbad-agent/pull/37) supplies all six hashes and the test manifest. Roll out the API installer before the new web guide. Check both public guide URLs, the helper scripts and a clean download. Exercise check-unified in both combined modes. Publish setup skill guidance last. Roll back web pins first and keep migration 018.

- `Connect.tsx` reviews an exact, immutable proposal or an optional browser entry. Existing host-only approval is unchanged. The signed-in browser posts one decision to the same device request. No separate monitor permission or MCP key. Keep the code and endpoint out of URLs, logs and persistent browser storage.
- A first accepted report triggers creation or reuse and linking on the API, even if the user closed the page. For desktop also wait for the running signal. Progress reports the monitor separately from the server and waits for a timestamped result. A failure never means the host needs another install. Review linked monitors, quota and matching endpoints first.
- `Coverage.tsx` and `Linked.tsx` offer existing-host recovery through a workspace-bound POST /app/api/links with serverId, expectedName and monitorTarget. The dashboard session authorizes the action. Preserve the separate manual link contract.
- Rehearsed new account → one approval → browser closed → simulated host report → reload → linked private monitor → duplicate-safe reuse with local Go, TLS PostgreSQL and Chrome. Also checked server-only setup, denial and legacy endpoint entry, both themes, existing hosts and review of linked results. Production checks stay read-only. No customer VM used.

## Sprint 4.8 · Unified onboarding

Deploy [API #119](https://github.com/shady-labs/downbad-infra/pull/119) with additive migration 017 before the web change. Then merge [agent #35](https://github.com/shady-labs/downbad-agent/pull/35) and [skills #26](https://github.com/shady-labs/downbad-skills/pull/26). Keep v1.4.0 and all installer pins. Roll back the web first and leave the link table intact.

- Start at `Workspace.tsx` → `AddMonitoring.tsx`. Provider CLI JSON is a one-time local snapshot. `cloud.ts` accepts up to 500 projected records. Never forward the inventory to the API, URL, prompt or storage. Check the host in its own session. Windows collects host metrics only.
- `Auth.tsx` and `Connect.tsx` retain the pending approval through passkey setup. Only a received sample confirms host reporting. Check Infrastructure before attempting a reinstall. For a separate endpoint, use the completion shortcut or select an existing monitor.
- `Linked.tsx` and `Monitors.tsx` use a dashboard session at /app/api/links. Submit the reviewed monitor target when linking, including an empty string for heartbeats. Reload after a conflict. If monitor creation succeeds and linking fails, reuse the saved monitor. Replacing the target drops its links. History comparisons are bounded to the available samples.
- Local checks include typecheck, build, 63 tests, desktop/mobile Chrome in Light and Graphite, and a disposable PostgreSQL rehearsal with passkeys, a simulated headless host and a linked check after reload. No test on a customer VM. After merge check both live origins, guide copy, demo navigation, API health and new worker observations.

## Agent lifecycle · v1.4.0

Verified [v1.4.0](https://github.com/shady-labs/downbad-agent/releases/tag/v1.4.0) at 2612dc0 against the trusted signature, nine release asset digests and the tagged Go module. The six native builds reproduced independently. The dashboard, machine guide, signed manifest fixture and legacy helpers use the same release. [Gateway #84](https://github.com/shady-labs/downbad-interface/pull/84) and [API #117](https://github.com/shady-labs/downbad-infra/pull/117) merged. Ship this UI only after the API installer matches the signed install.sh and the new migration is active. Track three-platform upgrade verification in [agent #34](https://github.com/shady-labs/downbad-agent/pull/34). The web gateway forwards Downbad-Agent only for POST /v1/agent/report. The updater authenticates directly with its existing host token on /v1/agent/updates. Only dashboard sessions may change preferences via /app/api/servers/:id/updates. No MCP or assistant permission is needed.

Infrastructure → Agent updates shows a checksum-pinned local command to already enrolled hosts. It contains no server data or credentials. A managed host exposes its last reported build and update status, a queued check, automatic or manual mode, an optional stable pin and UTC window. The one-time migration upgrades and schedules the local helper. Manual mode retains scheduled checks. Set `DOWNBAD_AUTO_UPDATE=0` at install time to skip the schedule. Follow the Linux retirement instructions in /docs#retire-linux before container or service removal. Confirm the new report before calling it complete. A failed check may leave a pending request. Check scheduler health and use the last reported build to confirm recovery.

Local Node 24 build, 59 tests, npm start, local machine guide and docs passed. Verified both helpers and all six pinned hashes in the served machine guide and generated upgrade commands. External Chrome passed scripts/check-updates.mjs across 320, 390 and 1366px in both themes with synthetic data. Quality, public pages, onboarding, assistant and access rehearsals passed. Check the hosted Windows enrollment fixture and preview SHA before merging. Confirm /connect and both enrollment helpers, verify the live guide on both aliases and test migration on an enrolled machine without re-enrollment. For rollback, restore the previous UI and pins together while keeping report header forwarding and additive API support for deployed helpers. Reverting the dashboard alone does not disable existing host schedules. Use manual mode on affected hosts before pausing a rollout.

## Compatibility · agent report gateway

The gateway preserves the optional Downbad-Agent build identifier only for POST /v1/agent/report. It still drops ambient cookies from bearer endpoints. Legacy hosts send no identifier. The API validates the metadata and continues to own authentication. Keep this forwarding rule when changing the dashboard or rolling back release pins.

Node 24 build, typecheck and all 55 tests passed with isolated upstream fixtures. Check the preview SHA and verify the gateway before rolling out new agents. No download, updater, database or permission changes in this step.

## Go maintenance · Agent v1.3.2

The [agent release](https://github.com/shady-labs/downbad-agent/releases/tag/v1.3.2) matches master commit fef4885. Verified all nine GitHub digests, the signed manifest, all seven payload hashes, the clean Go module and the Linux install script bytes against the reviewed build. Existing services retain their version and identity.

Keep the tagged download URL and digest together in the legacy Linux enrollment helper. The previous installer digest no longer matched the rolling endpoint. The new regression test failed on the previous pairing and passed with a signed release. The manual Linux dashboard path still uses the API’s installer. Keep CLI v1.1.2 distribution under API control.

Node 24 build and 54 tests passed. The local guide, both enrollment helpers and public tagged Linux download matched the verified pins. External Chrome passed public and onboarding checks on phones and desktop in both themes. Check hosted PowerShell and current preview before merging. Coordinate the API installer first. Verify /get-started.md, /enroll.sh and /enroll.ps1 on both domains after rollout. For rollback retain the tagged Linux installer and restore the signed v1.3.1 fixture and corresponding pins together.

## Sprint 4.7 · Delivery

The agent v1.3.1 release passed hosted native and packaging checks. Verified its nine assets, signature, module and installer before pinning downloads. Keep CLI distribution separate through the API’s served version. The new CLI review ships in v1.1.1.

The compatible [API](https://github.com/shady-labs/downbad-infra/pull/109) shipped first. Its production build applied migration 015 and passed Go preflight. The pilot returned fresh samples and denied signed-out workspace reads. Verify the final rollout and issue evidence on the [board](https://github.com/orgs/shady-labs/projects/1/views/9).

- [Data integrity](https://github.com/shady-labs/downbad-infra/issues/98) — Removal is bound to the workspace, ID and name shown at confirmation. The replacement screen requires review, offers a separate monitor and sends the original target for comparison. Avoid restoring clients that omit these checks.
- [Monitoring reliability](https://github.com/shady-labs/downbad-infra/issues/99) — Use observation time, sample count and coverage. Preserve manual status, known failures and blank intervals. Check worker completion separately from heartbeat. Webhook tests use delivery IDs.
- [Agent reliability](https://github.com/shady-labs/downbad-agent/issues/28) — Reissue requires confirming the expired unused setup before starting again. A claimed server needs a report, not a new install. Keep desktop and Linux pins synchronized with the verified release. Existing machines keep their installed version.
- [Customer experience](https://github.com/shady-labs/downbad-interface/issues/72) — The four integration groups retain legacy routes. Account settings support verified backup passkeys. Keep the dotted surface, lowercase radar label, compact navigation and both themes.

Run npm ci --ignore-scripts, npm run build and npm test with Node 24. In a disposable checkout with Playwright and external Chrome run scripts/check-{quality,public,access,assistants,onboarding}.mjs individually with Node. The passkeys and journey scripts require a disposable Go and PostgreSQL environment through localhost port 34875 with no external worker. Never point them at a live workspace. Tests cover desktop, phone, keyboard, cancellation, access retirement, replacement, manual status publication, webhook queuing, and two virtual authenticators. Native OS and service checks belong to the agent release. Screenshots use synthetic data.

For rollback restore the previous web deployment before reverting a dependent API. Retain SQL and correct migrations forward. Keep the previous installer assets available. Check the PR and Vercel for the deployed SHA, signed-out routes, radar progress and the worker after promotion.

## Agent v1.3.0 rollout

API #97 and web #70 precede agent #25 and the canonical origin fix #26. The deployed /connect page passed a Chrome rehearsal with a synthetic passkey session and the isolated Go API. Open pninefive.xyz directly for passkey and browser verification. The guide, compatibility scripts and dashboard downloads now use the signed manifest for all six targets. Preserve v1.2.1 code entry on old links. The API’s embedded Linux manual installer remains independently pinned. To revert the download change, restore the prior web pins and guide together. Keep /connect and migration 014 for existing downloads.

Rehearsed a passkey session with disposable TLS PostgreSQL, the Go API and a Go enrollment fixture in Chrome. Local browser verification and private code fallback each produced a sample. Denial added no server. All left developer keys empty. The fixture substitutes service startup. Native installation belongs to the agent matrix. Roll back download pins first and keep /connect available to released clients.

## Sprint 4.6 · Connect a machine

The installer opens `/connect#request=…`. Check the hostname and workspace before choosing **Connect machine**. Compatible desktops verify through a temporary loopback listener. Allow local network access only for setup you started. Use a private code on SSH, another device or when the browser blocks verification. Do not share the link, code or proof.

Wait for the first report in Infrastructure. Closing your browser or coding assistant leaves monitoring running. **Skip** takes you to the server list. **Connect AI assistant** opens AI & Integrations → MCP for a separate authorization. A skill supplies instructions only.

Verified the v1.3.0 release at 143cfb7, all nine files, signed checksums and a clean Go module download. Hosted Windows, Intel macOS and Linux each verified the browser exchange without manual fallback, installed the reporter, sent a sample, rejected duplicate setup and cleaned up. Physical UAC and Windows C-to-copy still need human confirmation.

## Browser enrollment · v1.2.1

[Agent #24](https://github.com/shady-labs/downbad-agent/pull/24) shipped at 8fd2cfa. PR and master each confirmed a default browser request and a real first report on clean Windows, Intel Mac and Linux runners using loopback approval. Verified all nine assets and clean module download. Web build, 46 tests and both themes at 320 and 1280 px passed. Physical UAC and customer device policy still depend on the host.

Agent v1.2.1 replaces the v1.2.0 download pins after signature and artifact verification. Keep the terminal visible and the code out of logs. The assistant must never control the approval page. Use the fallback link on headless hosts. The older manual Linux Docker endpoint remains unchanged. Revert instructions, pins and manifest fixtures together for rollback.

## Assistant approvals

Local typecheck, build, 46 tests and Chrome keyboard checks passed in both themes at 320 and 1280 px. Keep consent in src/lib/guides.mjs across the onboarding guide, index, full guide and standalone sections. Read-only diagnostics never authorize changes. Check the machine prompt before downloads and review visibility and notification changes separately. Roll back by reverting this guide change. No permissions changed. Verify native choices and chat fallback separately in the target client. Automated tests check the instructions, not the rendering in third-party clients.

## Native browser enrollment · agent v1.2.0

[Agent #23](https://github.com/shady-labs/downbad-agent/pull/23) uses the existing machine grant and migration 013. The shared prompt points to get-started.md. The guide and manual desktop installation commands use src/ui/shared/agent-release.json. Update only after verifying the release tag, signed SHA256SUMS and all assets. Verify the manifest against the separately distributed public key in tests/machine.test.mjs. Keep project setup separate. Only the user sees the terminal code and chooses the workspace.

Preserve the old helper URLs for compatibility. New onboarding launches the executable directly with enroll. Never advise weakening execution policy. The Linux binary carries its Docker installer. The API still serves the compatible v1.1.1 manual Linux installer. Its Go 1.25 module cannot import the agent's Go 1.26 module without a separate toolchain upgrade. Leave existing hosts alone. Revert web pins and guide together if needed.

Verified v1.2.0 at 7d2a740 against its tag, nine assets, Ed25519 signature, all digests and fresh Go module downloads. Windows under Restricted policy, macOS Intel and Linux passed hosted installation and reporting. The released Apple silicon binary reported to an isolated receiver. The web build, 46 tests and browser checks in both themes at 320 and 1280 px passed.

Check both live origins, the six native links, CLI-free machine approval, duplicate rejection and first report. The disposable browser test used the native Go exchange with synthetic host metrics. Hosted runners exercise real installs with a local receiver. User-specific UAC, Gatekeeper and organization policies remain device-specific.

## Collapsed sidebar

The desktop toggle now lives in the header of the workspace sidebar. Above 760px, the saved compact setting renders a 4.5rem icon rail. Narrow layouts keep labels and hide the toggle without changing the saved preference. Workspace switching and tools open in dialogs in compact mode. Keep demo and admin visit restrictions intact.

The layout and controls live in `src/ui/workspace/Workspace.tsx` and `src/ui/styles/workspace.css`. `ActivityFeed.tsx` shows only the number in compact mode, caps the visual count at 99+ and keeps the exact count in its accessible label.

Node 24 typecheck, production build and all 41 tests passed. Run `node scripts/check-assistants.mjs` with Playwright and external Chrome to check both themes, keyboard controls, pending approvals, horizontal overflow and resizing from 1280px to 320px and back. The screenshots use synthetic workspace data.

This is a web-only rollout. Verify the merged commit on Vercel and test collapse, reload and expand on both demo hosts. Restore the previous web deployment if needed. No API, migration or agent change is required.

## Sidebar approvals

The Approvals shortcut uses `#developers?approvals`. It focuses Pending proposals in Assistant activity. The workspace and newest activity page share one cancellable 30-second poll of the existing issuer-scoped activity endpoint. The API already returns all pending plans alongside the newest 25 events. Older pages retain their own cursors. The link hides on read failure, expiry and an empty queue. Decisions and key changes trigger a refresh. Cross-tab messages carry only the event type. Admin visits bypass this feed and the demo stays local.

The pilot now has reviewed approvals enabled. The server remains authoritative for scope, issuer, digest, expiry and the execution gate. This web change needs no new permission, migration, API or agent release. Restore the earlier web deployment to roll back the shortcut.

Node 24 typecheck, all 41 tests, build and external Chrome checks in both themes at 320px and 1280px passed. Reproduce with `scripts/check-assistants.mjs`. The disposable integration passed using a real Go CLI and API with TLS PostgreSQL and a virtual passkey. Verify that a proposal arrives on Monitors, that keyboard activation opens review without applying it, and that the count clears on decision. Verify deployed guides and the signed-out workspace boundary on both hosts. Use the PR for deployment evidence.

## Sprint 4.5 · Browser connections and CLI setup

- Deploy the compatible API with migration 012 before this UI. Web routes preserve the request UUID in the hash through sign-in and workspace changes. Only the initiating terminal receives the access credential. Codes never enter URLs, preferences or diagnostics. Browser grants are separate from long-lived developer keys. The gateway forwards optional workspace assertions on dashboard, REST and MCP requests, drops bearer-route session cookies and returns API correlation IDs.
- Developers now includes Connections and Assistant activity. Approvals are server-controlled and off by default. The API must authorize the granting user and verify the exact digest. Check changed, expired, cancelled and revoked plans with synthetic data before enabling anything. Keep the public directory launch deferred until naming is settled.
- The CLI tab checks the API's two fixed installer paths via anonymous HEAD. It offers a Go checkout fallback. Check that v1.1.0 matches the pinned installer during release. Update the setup examples in `src/ui/shared/cli.ts` and both version references when the pin changes. No frontend secrets or environment changes.
- Node 24 local verification covered the clean lockfile install, typecheck, 40 tests and build. Run the optional Chrome setup below, then `node scripts/check-assistants.mjs` for both themes, 320 and 1280 px, keyboard use, copy, denied consent, workspace switching, expiry, simulated proposal retries and cancellation. Use `SCREEN_DIR` with a temporary output directory. Samples never contact production.
- The separate integrated rehearsal used a disposable TLS PostgreSQL instance, the Go service, Express, the Go CLI and external Chrome with a virtual passkey. It verified CLI denial and approval, status, separate MCP authorization, proposal review, single application on replay, stale and expired rejection, cancellation and MCP revocation without losing CLI access. Proposal execution was enabled only on that isolated test instance.
- Check PR and master runs for current release state. Verify the deployed Vercel commit, signed-out boundaries, installer availability and /docs/cli.md on the web and pilot hosts. Roll back by restoring the previous frontend and disabling approvals in the API. Keep migrations in place.

## Sprint 4.4 · Dashboard access transitions

The browser retires the current view before workspace selection, sign-out or admin exit completes. Developer Explorer and MCP tests discard results on observed key changes. Request cancellation cannot undo a write the server has already accepted.

- Deploy the companion [API scope guard](https://github.com/shady-labs/downbad-infra/issues/22) before the dashboard. Verify a signed-out session and the pilot health endpoint after rollout. If needed, revert the frontend PR through a new branch. The API tolerates older clients that omit the header.
- Local checks used Node 24, all 35 tests and the production build. The optional browser rehearsal uses synthetic accounts, delayed responses, a revoked developer key and a disposable loopback receiver. Light and Graphite use widths of 390 and 1280 pixels. It checks keyboard actions, URL and browser storage hygiene and stale result suppression. Real passkeys and hosted authenticated accounts were outside this test.
- To reproduce in a disposable checkout with Chrome, run `npm ci --ignore-scripts`, `npm run build`, `npm install --no-save --package-lock=false --ignore-scripts playwright@1.61.1` and `node scripts/check-access.mjs`. Set `SCREEN_DIR` to an existing temporary directory for screenshots. Check current PR and production runs for rollout status.

## Sprint handoff

Follow [team updates](AGENTS.md#team-updates). Lead with the goal and one line per epic across repos. Flag decisions and blockers up front. Keep detailed verification and rollout evidence below the summary or in linked PRs.

Node 24 clean install, typecheck, 33 tests and production build passed. No UI behavior changed. Check the current PR and master runs for final results.

[Sprint epics](https://github.com/orgs/shady-labs/projects/1/views/1) · [All issues](https://github.com/orgs/shady-labs/projects/1/views/2) · [Delivery procedure](AGENTS.md#sprint-delivery)

The roadmap groups existing issues under cross-repository epics. The two performance epics belong to Sprint 5.5. Start with [Sprint 4.4](https://github.com/orgs/shady-labs/projects/1/views/3) for hardening and [Sprint 4.5](https://github.com/orgs/shady-labs/projects/1/views/4) for onboarding. The independent release decision in shady-labs/downbad-infra#25 gates browser authorization. Check live blockers before starting.

At each handoff record the sprint, epics, active PRs and owners, verified revisions, checks run or skipped, remaining dependencies and the next safe release step. This change only documents coordination. No sprint features or releases are included.

Check both themes, keyboard and phone layouts for changed screens. Verify scoped reads after workspace changes and use synthetic demo data. Confirm the preview SHA before merging and smoke-test the affected routes after an authorized deployment.

## Naming decision

[The rename plan](IDEAS.md#product-name-and-differentiation) tracks the transition to pninefive. DownBad at downbad.app is a separate product. Its MCP entry belongs to downbadapp. Use shady-labs links in setup guides.

## GitHub Actions

[GitHub Actions](.github/workflows/ci.yml) runs on pull requests to master, pushes to master and manual runs. The clean local Node 24 install, typecheck, 33 tests and production build passed. Verify the Vercel preview and production SHA. No UI, gateway or deployment changes. Check the current PR and master runs on GitHub. Branch protection remains unchanged.

## Roadmap discussion · Sprints 4.4–9.5

[IDEAS.md](IDEAS.md#proposed-roadmap) separates proposals from [shipped work](IDEAS.md#shipped). Start with [questions for the team](IDEAS.md#questions-for-the-team). Agree on the first customer use case, owner and release check before scheduling work. Sprint 4.4 covers internal safeguards before the proposed expansion of AI access in 4.5.

Documentation only. Verified the twelve sprint rows against their sections. Node 24 typecheck, all 33 tests and the production build passed. Preview and production verification are pending at PR creation. After merge, check the master links, Vercel SHA and pilot health. No migration, API, credential or runtime changes.

## Sprint 4 · Developers

Deploy after the companion API with migration 010. No router, passkey, worker or browser secret changes. The site proxies /mcp and /openapi.json. Test signed-out denial, docs, onboarding and the demo on both public domains. Restore the previous web deployment if necessary.

Node 24 build, typecheck and 33 tests passed. Standalone Chrome checked keyboard and copy actions, both themes, 320px to desktop, simulated key lifecycle, scoped requests against an isolated API, markers, diagnostic reports and demo isolation. No customer keys were used. Release verification pending at PR creation.

Keep MCP read-only. Browser-assisted CLI login needs local key entry. Recording deployments is manual or via a CI command. The setup demo is scripted. Skills live in [downbad-skills](https://github.com/shady-labs/downbad-skills). See [ideas](IDEAS.md) for follow-ups.

## Pixel bot loader

Page startup, workspace sections, admin, radar and history panels share `Loading`. The homepage shows one bot for the shared radar request. Keep server-rendered content and background refreshes visible. The build fingerprints the two-row sprite in `src/ui/assets/pixel-bot.png`. Each theme has ten 130 × 44 frames.

Node 24 typecheck, build and 26 tests passed. Standalone Chrome verified both themes, motion and reduced motion, simulated slow sessions and panel failures, mobile radar and keyboard demo controls. Web release pending at PR creation. Check the Vercel SHA, both domains, sprite delivery and health after merge. No API, migration or credential changes. Roll back by promoting the previous web deployment.

## Sprint 3.5 · Observability

[API PR #15](https://github.com/shady-labs/downbad-infra/pull/15) and migration 009 go first. Reuse shared/charts/Chart.tsx for graph inspection. Use the scoped analytics and history endpoints. The live inventory remains available immediately. Numeric server history accumulates after release. Demo data stays local. Status pages hydrate their server snapshot and request the published history every 30 seconds. A missing page clears the display and temporary refresh failures label the previous snapshot stale.

Node 24 typecheck, build and 24 tests passed. Chrome exercised radar, signed-in monitors and infrastructure, public pages and demo in Light and Graphite at 320, 390 and 1280px against isolated Go and PostgreSQL data. Checked keyboard, touch, viewport edges, native dialogs, range selection and style persistence. Web release pending at PR creation. Verify deployed SHA, assets, pilot status, radar and demo. Restore the previous web deployment if needed. No frontend credentials changed.

## Radar timeframes

[API PR #14](https://github.com/shady-labs/downbad-infra/pull/14) is live. The homepage, radar list and detail views open on Live. The hero and homepage rows share a selection and request. Use RadarChart.tsx for interaction and radarHistory.ts for sparse slot mapping. Blank history is expected for young monitors. Never backfill with live samples.

Node 24 build and 22 tests passed. Chrome checked all five ranges on all three views with real public results and 90 days of synthetic PostgreSQL data, both themes, keyboard, hover and touch from 320 to 1280px. Web production verification pending at PR creation. Check deployed commit, assets, health and controls on both public domains. No setup changes. Roll back with the previous Vercel web deployment.

## Live gateway and radar timing

[API PR #13](https://github.com/shady-labs/downbad-infra/pull/13) supplies serverTime and nextDue. The homepage shares one radar request across the hero and list. The hero selects the down-bad slug. Keep the outage exercise in /demo. Only new sample timestamps animate the latest stack with motion enabled. Radar gateway requests cancel on disconnect and return a complete bounded snapshot.

Node 24 build and 19 tests passed. Chrome checked desktop and phone layouts in Light and Graphite, keyboard navigation, a simulated 503, delayed data, recovery, empty responses and demo isolation. A local stream timeout prompted a gateway fix and a disconnect regression test. Verify the deployed SHA, health, live gateway and radar polling after merging. No configuration change. Restore the previous web deployment if necessary.

## Architecture cleanup

[API PR #12](https://github.com/shady-labs/downbad-infra/pull/12) goes first. Read the effective visibility field for monitor labels. Older responses retain the status checkbox fallback. Shared contracts, theme loading and polling live in `src/ui/shared`. The demo runs in strict TypeScript. Preserve the CSS import order in `styles/app.css`.

Node 24 typecheck, build and 16 tests passed. Headless Chrome with synthetic local Go and PostgreSQL data verified all four labels, theme persistence, keyboard dialog controls, radar, demo failure and recovery, and the four workspace sections at desktop and phone widths. No customer login used. At PR creation production checks are pending. Verify the web SHA, pilot routing, radar refresh and health after merge. No migration or configuration change.

## Agent workflow

[AGENTS.md](AGENTS.md) now documents React component placement, typed requests, theme conventions and the API boundary. Keep the shared workflow aligned with the companion repo. Node 24 typecheck, all 13 tests and the production build passed. This documentation change follows the normal PR and Vercel release path. No application, schema or credential changes.

## Live radar

[API PR #10](https://github.com/shady-labs/downbad-infra/pull/10) is live. The pilot has ten HTTPS monitors. The landing page, /radar and /radar/:slug use the public /v1/radar feed. The API controls the allowlist. Graphs show the latest 24 samples independently of the uptime selector. Uptime reflects recorded checks, including partial windows. Unobserved slots stay blank. Keep the brand lowercase and preserve legacy URL, cookie, storage and agent identifiers.

Node 24 build and 13 tests passed. Standalone Chrome verified the live feed in both themes at desktop and mobile sizes, keyboard range selection, theme toggling, detail navigation and a simulated 503. After the web merge verify pilot and direct web URLs, public feed, demo isolation and worker health. No credentials or migrations are needed.

Start with the [component map](README.md#repository-structure), [local setup](README.md#run-locally) and [release checklist](RELEASING.md). This is the public frontend. The original personal repository retains the combined history.

## Shared graphs

Follow the [PR #3 reference](https://github.com/shady-labs/downbad-interface/pull/3) and [current Graphite preview](docs/telemetry/graphite.png). Use `src/ui/shared/BlockGraph.tsx` for segmented plots. Infrastructure shows up to 24 samples by default with one ten-row stack per report. The newest stack retains its health color and uses motion to show updates. Keep Line mode, the time filters below the graphs and five-second polling.

Use `usageTone` for CPU, memory and disk with transitions at 70% and 90%. Network rates stay neutral until capacity is available. Monitor strips show categorical results. The homepage and sign-in illustrations use the same geometry. Public pages keep 90 UTC days, with blank days for missing checks and exact values on inspection.

Health colors are visual only. The demo seeds a past CPU burst so all three colors are visible. Node 24 build and 12 tests passed, including checks at both thresholds and for a failed latest day. Chrome checked the local demo, homepage outage, sign-in artwork and sample public pages in both themes, including mobile, reduced motion and keyboard/touch checks. Frontend only. Verify the production SHA, demo, public page and health after merge.

## Public status page rollout

The status page uses the existing published snapshot. No API, schema or routing changes. Active incidents show newest updates first and resolved timelines use native disclosures. Fragment links work while the incident remains in the feed. The UTC timestamp describes the snapshot, not the last successful probe. Refresh manually.

Node 24 typecheck, production build and all 11 tests passed. Headless Chrome verified both themes with sample data, incident links, disclosures, keyboard and touch chart controls, 320px layout and demo navigation. After merge confirm the production SHA, status HTML and JSON, then check pilot health. Track follow-ups in [IDEAS.md](IDEAS.md).

## Infrastructure · PR #6 deployed

Samples are evenly spaced. Repeated reads keep both views still. The visible console polls every five seconds. Agents normally report every 30 seconds. Demo reports are simulated.

Node 24 build and all nine tests passed. Local Chrome verified polling and three OS commands in Light and Graphite with simulated reports. Vercel served merge 4c6a5c9 and the pilot guide, demo, status page and health checks passed.

## Ownership and local setup

- React and TypeScript own the UI. Express serves the server-rendered public pages and checks admin and workspace visit access via the API before sending privileged HTML. Keep its gateway allowlist narrow and the direct Express import in `src/index.mjs` for Vercel detection.
- Zustand stores theme and sidebar preferences. Graphite is the dashboard default. Published pages use their own theme. Follow [SKILLS.md](SKILLS.md) for state ownership and build conventions.
- The [API repository](https://github.com/shady-labs/downbad-infra) owns authorization, PostgreSQL, monitoring, agents, webhooks and scheduled work. Use the Node API on port 4388 for the complete dashboard until Go has route parity. Trust the exact local web origin. The in-memory demo needs no API.
- Repeat the authenticated God Mode browser check when changing admin routes.

## Cross-platform agent installation

Infrastructure → Add server suggests an OS based on the browser. Choose the actual target machine. On the `windows-agent-service` branch Windows setup explains administrator consent and installs an automatic service for native host metrics and private checks. macOS uses Terminal and keeps optional Docker discovery. Linux keeps its Docker installer. Each command embeds a reversible, private enrollment payload. Never log it or include one in a screenshot.

The Windows installer pins `agent-v1.1.0` and its x64 and ARM64 checksums in `src/ui/workspace/installation.ts`. macOS keeps its `agent-v1.0.0` pins. The staged Windows x64 build started as a service, sent a valid metrics report to a loopback receiver and uninstalled successfully. Boot and sign-out checks are follow-up work. Publish both matching Windows assets to GitHub before deploying this web change. Type checking, the production bundle and all 12 web tests passed. The generated command parsed in PowerShell and rejected a non-administrator shell before downloading.

## Shipping changes

Follow the [pull request workflow](README.md#pull-request-workflow) for every change, including docs. Branch from current `master`, update this handoff before each push and open a PR targeting `master`. Direct pushes, force pushes and deletion of `master` are blocked even for admins. No reviewer approval is required. Run local checks and inspect the Vercel preview before merging.

Check the preview at /demo. After merge, verify the production homepage and demo through the pilot hostname. Confirm the live deployment matches the merge commit. GitHub deletes eligible same-repository source branches automatically. After merge, switch to `master`, pull with `--ff-only` and prune stale remote references with `git fetch --prune`.

GitHub Actions is available again. Vercel builds exclude the full test suite. Keep credentials out of previews. Without an isolated API origin, preview API and privileged pages return 503.

## Native Git deployments

Vercel builds merges into `master` for production in `team-shady/cockblock`. Other branches get preview URLs.

## Live pilot routing

Use [pninefive.xyz](https://pninefive.xyz) for the website, dashboard, guides, /mcp and /v1. Keep the original Vercel router for earlier clients, passkeys and the scheduler. The API project remains the direct destination for provider webhooks and internal jobs. Do not change the original RP ID or give previews production origins. After deploying, check the original RP’s `/.well-known/webauthn` for the single pninefive origin and test both passkey paths before retiring any compatibility routes.

The existing Supabase database and the single 30-second Cron job are unchanged. Cron still posts to the pilot's /internal/tick. Keep the original pilot origin for passkeys. The restricted database connection, CA and worker token are configured on the production API. Never put them in previews. After a release check /health for both services online, /app, /demo, /status/pilot and /install.sh. Verify the worker heartbeat advances.

For a service regression restore its previous working team deployment. For a routing failure promote the last compatible combined deployment from the personal project's history after checking schema compatibility. Keep one scheduler. The router source is in [the web repository](https://github.com/shady-labs/downbad-interface/blob/master/deploy/pilot/config.json). To rebuild it, copy only that file to .vercel/output/config.json in an empty directory linked to the personal pilot, set .vercel/output/builds.json to `{"target":"production"}`, stage with `vercel deploy --prebuilt --prod --skip-domain`, test the candidate, then promote it. No router deployment is needed for normal releases.

## Sign-in on deployment aliases

Set OVERLINE_APP_ORIGIN on the production frontend to the same public origin used by the API for passkeys. Direct /admin links send signed-out users to the canonical /app?admin-login URL. Direct /app links switch to that origin before starting a session. Keep demos and local development independent. Verify the redirect from both hosts and check that the passkey challenge uses the pilot hostname. Keep API origin validation enabled.

# Repository rules

Keep this folder to current rules, unresolved direction and release operations.
No screenshots, audit dumps, duplicated guides or completed handoff archives.
Put acceptance evidence on the issue or PR; Git history keeps earlier files.

## Flow is the governing rule

Use the same process for minor and major work: identify the entry, state owner,
model or I/O boundary, and view before editing. A normal action reads forward:
entry → feature/controller → validated model or request → resulting view. A view
sends a named action to its owner; it does not mutate another feature's state.
One transition must not require coordinating several unrelated setters.

Dependencies point downward in one rendering hierarchy: `entries` → `landing` or
`pages` → `components` → `ui` → `shared`. Entries pick and hydrate a page, pages
own a screen's state, composed components render one reused piece, small UI
holds controls, and shared logic owns data/state contracts.
`tests/architecture.test.ts` enforces the order. Shared logic imports no views;
small UI imports no pages or composed components. Composition may choose a login
screen or feature, but a leaf never imports its parent. No import cycles,
barrel/re-export detours, duplicate sources of truth, or model types borrowed
from rendering files. Put the exported entry before its private steps when that
lets a reader follow the pipeline without jumping back.

State ownership is explicit: Zustand for genuinely shared app preferences, a
scoped reducer for coordinated feature transitions, local React state for
transient controls, and the cancellable resource hook for server snapshots. Do
not put every form in a global store or duplicate URL/server data there. Never
persist credentials, grants, codes, proofs or installer state.

Extract a function/component only for a coherent independent responsibility or
real reuse. A library is an owned folder of related code, not a new dependency
or speculative layer. Reuse existing feature folders first. Do not create
external files, scratch scripts, audit archives or parallel rule sets. Claude
and Codex both follow this file; neither gets a different implementation policy.

## Code

- Write maintained code in strict TypeScript (`.ts` / `.tsx`) only. No
  JavaScript or MJS source. Browser and server bundles are generated JavaScript,
  ignored by Git; the renderer uses `.js`, not `.mjs`.
- No explicit or implicit `any`. Treat untrusted input as `unknown`, validate
  it, and narrow it. Do not hide errors with casts or non-null assertions.
- Application-owned types and state use explicit `null` for absence or a
  discriminated union for lifecycle states. Do not introduce `T | undefined` or
  optional application fields to avoid modelling a state. Normalize missing
  external/API values at the boundary; do not change wire contracts blindly.
- Keep calculations and transformations pure. Isolate network requests, storage,
  timers and DOM effects. Prefer immutable updates and small named functions
  over classes, mutation and generic factories.
- Keep React state with its owner. Use a reducer for related transitions; use
  the existing Zustand store for genuinely shared state. Derive values instead
  of synchronizing duplicate state through effects. Cancel obsolete reads and
  refresh affected resources after writes.
- Use the existing typed HTTP client, resource hook, controls and charts. Do not
  create a parallel implementation. Shared code must not import feature code.
- Keep related code together. Add a file or folder only for a distinct
  responsibility that makes navigation easier. No singleton folders, speculative
  layers, catch-all utilities or global constants dumps. Name values for their
  feature.
- Delete superseded implementations and imports in the same change. Keep the
  diff scoped to the requested outcome. Do not add dependencies without a
  concrete need.

## Loading and rendering

The dashboard must feel instant on a slow phone with a large workspace. Measure
before and after a change that touches loading; do not guess.

- **Load in parallel, never in a chain.** Each page gets `modulepreload` links
  for every chunk it hydrates with, generated from the build metafile. New
  entries or lazy pages go in that map in `scripts/build.ts`, not in
  hand-written tags. A request every visit makes first, like the dashboard
  session, is preloaded from the HTML; the preload must match the request
  client's fetch exactly or the browser fetches twice.
- **Lazy by section, eager by intent.** Dashboard sections are lazy chunks made
  with `section()` in `Dashboard.tsx`. The open section starts loading with the
  session check; the rest load when the browser is idle, except on Save-Data or
  3G-or-slower links, where they load when opened. Lazy-load a dialog or heavy
  view only when it is off the first screen.
- **One read per resource.** Always read through the workspace request client:
  identical GETs share one network request and a write starts fresh reads. Never
  add a component-level cache, a second fetch for data a parent already has, or
  a raw `fetch`.
- **Poll at the data's own pace.** Pick the interval from how often the source
  changes (agents report every 30 seconds, so servers poll every 10). The
  resource hook already pauses in hidden tabs, waits while a dialog is open when
  asked, and backs off after failures. Never add `setInterval` polling or a
  second timer for the same resource.
- **Render only what changed.** An unchanged poll keeps its previous object;
  derive with `useMemo` from it instead of copying into state. `Chart` skips
  redraws when its points are unchanged. Use `memo` only for a measured, heavy
  subtree with stable props, never by default.
- **Cache what is public and shared.** The public radar snapshot may be shared
  at the edge for a few seconds. Workspace data is never cached outside the tab.
- **Fingerprint every page file.** Each script and stylesheet a page links to
  has a content hash and is cached for a year; HTML is `no-store`. Link files
  with `asset('name.js')` from `src/shared/assets.ts`, never a literal
  `/assets/` path. Only URLs other sites or mail clients hold (logo, email and
  preview images, font licence) keep a fixed name. A tab left open across a
  deploy reloads once when a chunk is gone (`reloadForNewVersion`).
- **Keep bundles honest.** Shared modules stay small and free of feature code so
  a chunk does not drag in another section. No new dependency for something a
  few lines can do.
- **Stay inside the lab budgets** adopted in #52, measured at 4× CPU on
  synthetic data: cold LCP ≤ 300 ms on public pages and ≤ 600 ms on the
  dashboard; a repeat visit transfers ≤ 5 KB; first-load JS ≤ 100 KB gzip on
  public pages and ≤ 200 KB on the dashboard; a click ≤ 100 ms; at most one long
  task per load; radar 90d switch median ≤ 60 ms; at 100 monitors a server
  switch ≤ 100 ms, a status range switch ≤ 150 ms and a scroll frame ≤ 100 ms.
  The benchmarks print `Budget review` for a miss and never fail CI.

## Interface

- Use Tailwind utilities in JSX first, with existing tokens and ordered
  breakpoints. Add CSS only when normal utilities cannot express the
  requirement; keep any exception narrowly scoped and explain why. No new global
  page styles or repeated declarations.
- Keep the cartridge palette: plum-tinted Night (`graphite`) and paper Light,
  never pure black or neutral grey. Backgrounds carry only the faint whisper
  dots; the sign-in console keeps its grid and dashboard sidebar and cards a
  fine paper grain (`grain.png`). Preserve Geist Mono, pixel artwork and
  yellow/purple/coral signal colors; sea-glass teal (`--teal`) is the one
  non-health color, for inline links, maintenance and monitoring pills and
  comparison series. In Light, gold ink is marigold `--graph`, never olive. Pair
  color with text. Missing readings stay blank.
- Give each screen a clear task and next action. Remove repeated instructions,
  decorative cards, redundant labels and generic filler. Explain consequences
  where the user decides.
- Keep loading, empty, stale, partial, failed and successful states accurate. A
  page refresh is not a new observation. Pairing or approval is not a first
  report.
- Check changed interactions in both themes, by keyboard, on phones including
  320px and at 200% text. Preserve focus return and avoid clipping inside cards.
  Use synthetic data; keep captures temporary and out of Git.

## Boundaries

- Node 24, Express 5, React 19 and esbuild remain the stack. `src/index.ts`
  starts Express; `src/server/site.ts` registers routes;
  `src/entries/render.tsx` renders HTML; `main.tsx` hydrates the browser. The Go
  API owns authorization, PostgreSQL, monitoring and ingestion.
- `src/landing/` is the public site: landing page, `radar/`, `docs/` and the
  changelog. `src/pages/` owns app screens: `login`, `dashboard`, `guard-mode`,
  status and Delhi. Keep screen code, styles and images together.
  `src/components/` holds reused composed components; `src/ui/` holds small
  controls and feedback; `src/shared/` holds contracts, state and domain logic.
  `src/entries/` wires rendering and hydration. Keep private admin routes and
  API identifiers compatible.
- Public `/docs` and machine-readable guides come from React and
  `src/landing/docs/guides.ts`. They are application code, separate from these
  instructions. Keep stable section IDs and `/llms.txt` links.
- Keep public URLs, legacy hashes, passkey origins, cookies, package IDs,
  service names, installer paths and signed source identifiers compatible. Use
  lowercase pninefive and radar and `https://pninefive.xyz` for new customer
  links.
- Never persist or log credentials, codes, proofs, callback URLs or fragments.
  Clear callback codes before rendering. Bearer requests omit ambient
  credentials and reject redirects. Keep diagnostics on an explicit allowlist.
- Only the signed-in granting user approves a current proposal. Revalidate
  workspace, records and exact target before writes. Never fall back to the
  first selection for destructive actions. Preserve approval through sign-in and
  stop stale reads when workspace changes.
- Machine setup and assistant authorization are separate. Confirm the intended
  host, coverage and remote OS before inspection or installation. Keep cloud
  inventory local; never send it to storage, commands, assistants or APIs.
  Combined enrollment shows the exact host, endpoint and workspace for one
  Connect & monitor decision. Preserve server-only setup; never infer an
  endpoint or issue a second monitor write from approval.
- GitHub installation grants no pninefive account or workspace access. Require
  an explicit service and production target; retain manual setup. Test
  member/nonmember scope, two workspaces, missing deployment metadata, immutable
  approved template bytes, temporary-target rejection and the first scheduled
  result when changing imports.
- Keep `/delhi` local and `/delhi/pilot` isolated: fixed first-party health
  target, separate consent and cookie, private single-use fragments stripped
  before requests, signed releases and a 24-hour default trial. Ongoing hosting
  needs explicit terms acceptance and a separate local installation decision.
  Preserve legacy clients, pause ownership and withdrawal. No live invitations
  or analytics during checks; pairing does not prove installation or traffic.
- Delhi customer comparisons require DNS admission, separate host consent,
  workspace owner opt-in and per-monitor selection. A renewed signed review link
  can review customer scope, sign out or prove the paired device once to link a
  verified account. Clear its fragment before requests. Comparison readings
  cannot enter primary history or change alerts. Keep evidence provisional.
- Lifecycle settings stay on the dashboard session; the build header travels
  only on agent reports. Never interpolate host data, credentials or arbitrary
  URLs into update commands. Verify releases and signed manifests before
  rotating pins.

## Checks

- Install once with `npm ci --ignore-scripts` when dependencies or the lockfile
  require it. Start with `npm start`; `/demo` works without a backend.
- Run `npm run setup` once to enable the versioned pre-push hook. Use
  `npm run format` while editing; `npm run check` must pass before every push
  and in CI. It runs formatting, typecheck, build, architecture and regressions
  once; do not wrap it in repeated build/test commands. Keep Prettier pinned and
  exclude generated output, runtime artwork and signed fixtures from formatting.
- During iteration run the affected tests only (see Choosing a test). At
  delivery, `npm test` already builds and typechecks: do not run those commands
  again without a relevant change or failure. CI uses the same full gate.
- A regression test must protect an observable failure, security boundary or
  compatibility requirement. Consolidate duplicate setup and assertions. No
  tests for prose, file renames or implementation trivia. Remove obsolete checks
  when their behavior is gone; benchmarks answer performance questions only.
- A change that touches loading runs the relevant benchmark and reviews any
  `Budget review` line against the lab budgets above.
- Browser rehearsals are opt-in for the changed journey:
  `scripts/rehearse/monitoring.ts` and `scripts/rehearse/github-import.ts`.
  Benchmarks are `scripts/bench/routes.ts` and `scripts/bench/radar.ts`. Build
  first, use disposable local services, and do not run them all on every task.
  They need Chrome and Playwright, which is not a dependency: install it with
  `npm install --no-save --package-lock=false --ignore-scripts playwright@1.61.1`
  or point `PLAYWRIGHT_MODULE` at an existing copy.
- Keep scratch scripts, captures and generated data in a temporary directory.
  The architecture test fails on an undocumented untracked file and names it.
- Deployment filtering alone uses `bash .github/test-deployment.sh`. Release
  tools and the Windows installer fixture are for their named tasks. Follow
  [releasing.md](releasing.md) for an authorized release. No production
  credentials in test jobs.
- Report what passed, failed or was skipped once. Distinguish local fixtures,
  browser review, merged code and verified production. Do not claim that a
  passing build establishes UI quality.

### Choosing a test

Run one file with `node --test tests/<file>.test.ts`, or one test with
`node --test --test-reporter=spec --test-name-pattern='<words from its name>' tests/<file>.test.ts`.
The spec reporter lists each test it ran. If it lists only the file name, the
pattern matched nothing; a passing exit code alone does not prove a test ran.
Build first (`node scripts/build.ts`) when the test reads built assets.

| Change in                                                       | Test file                                                    |
| --------------------------------------------------------------- | ------------------------------------------------------------ |
| Imports, layers, new files, built page scripts                  | `architecture.test.ts`                                       |
| Express routes, HTML, preloads, headers, cookies, sign-in pages | `server.test.ts`                                             |
| Dashboard sections, demo, monitors, servers, alerts, charts     | `workspace.test.ts`                                          |
| Chart time labels and redraws                                   | `chart-time.test.ts`                                         |
| Alert rule edits                                                | `alert-edits.test.ts`                                        |
| Agent report health and service advice                          | `report-health.test.ts`                                      |
| HTTP check timings                                              | `http-timings.test.ts`                                       |
| Public status pages and radar rendering                         | `status-pages.test.ts`, `status-host.test.ts`                |
| Machine setup, enrollment and assistant connections             | `connections.test.ts`, `installers.test.ts`                  |
| Passkeys                                                        | `passkeys.test.ts`                                           |
| GitHub import                                                   | `github-import.test.ts`                                      |
| Delhi field guide and pilot, guard mode                         | `delhi.test.ts`, `delhi-pilot.test.ts`, `guard-mode.test.ts` |
| Analytics loading                                               | `analytics.test.ts`                                          |
| Reload after a deploy                                           | `version-reload.test.ts`                                     |

## Delivery

- State the requested outcome and observable acceptance criteria before editing.
  Make the smallest complete change; do not turn a cleanup into an architecture
  rewrite. Review the final diff before saying done.
- Reuse a live board and PR read within the same task; do not repeat it for
  every local edit. Before new implementation, check overlap and current master
  while preserving local work. Status and roadmap requests require a live read
  of both Project 1 views, full item coverage, relevant issues/comments and open
  PR Parallel work sections across all four repos. Recheck regional monitoring
  #125 while open; never infer an empty backlog from failed access.
- For sprint delivery, read every included epic, native sub-issue, acceptance
  criterion and dependency; group compatible outcomes, keep Later unscheduled
  and track owners and API-first release order. Work in parallel only when
  authorized and avoid shared-file conflicts.
- Before an authorized push, update this file’s current-work note, root README
  and Unreleased where relevant. Keep one current Parallel work section in the
  PR with evidence, blockers, next owner, companions and merge order. Put
  detailed acceptance evidence there rather than duplicating it in the repo.
- Reconcile current master and siblings before merging. Wait for current CI and
  explicit authorization. No direct master pushes. Verify rollout, record
  evidence and reconcile issue/board status after authorized delivery. Keep
  partial issues and epics open until their full scope is verified. Never put
  private project data in public updates.

## Current work · Sidebar groups · 1 Jan 2027

The sidebar lists pages in collapsible groups: Monitoring, Incident response,
Telemetry and Settings. A closed group still shows its open page. Logs and an
Errors group are added once the API collects them. Scheduled jobs is the
Monitors section at `#monitors?kind=jobs`; Servers is `#infrastructure`, and its
route keeps its name. Only search opens a dialog. Integrations is a sidebar
group of four pages in the one `#developers` section: AI agents (MCP, skills,
connected assistants), API & CLI (keys, CLI and its logins, explorer, config as
code, deployments), Widgets (every widget, one row per server, opening the same
builder as Servers → Embed) and Activity (assistant changes and API calls).
`integrations/pages.ts` maps every existing `#developers?…` link to one page.
Settings (`#settings`) is one row above the profile: Account (sign-in, times,
the rare legacy claim) and Organization (`#members`). The project switcher sits
under the logo at the top of the rail: projects grouped by workspace, then New
project (owners and admins) and New workspace. The profile row shows the person
and holds God Mode for administrators, the theme (Night, System and Light as
icon segments; System follows the device, and the menu stays open on a choice),
Documentation and sign out. Collapsed, every rail icon names itself in a tooltip
to its right, and groups part on a short rule. The open page is teal text beside
a yellow icon. The main column starts level with the rail header (the breadcrumb
is a 2rem row on the collapse button's line) and reads at the rail's scale: 13px
body, 24px title, 14px item names. Card rows fill the width; never leave a tile
at half width. New monitors default to a daily check. Account lists sign-in
methods as compact rows with actions on the right; removals confirm in the row.
Pages carry no tool row above the title. The sidebar and cards carry a fine
random paper grain from a 256px grey tile behind their contents: soft light in
Night, yellow fibres in Light, fainter on cards. The ⌘ in the search keycap is
drawn at the K's cap height. The frosted search is the one glass surface. The
rail never scrolls or shows a scrollbar: only the page list scrolls when the
window is short, with a fade at the cut edge. It is 16.5rem wide and can be
dragged between 14rem and 24rem (arrow keys on the edge, double-click resets);
the width is saved per browser. Open, the logo is static and the rail icon
collapses it. Collapsed, the logo is the expand button and turns into the same
rail icon after a short rest. Motion answers an action: the rail eases, groups
unfold, a new page fades in and the theme cross-fades; reduced motion gets the
end state. The dark theme is shown as Night; its stored value stays `graphite`.

UI parts come from shadcn: owned source in `src/ui/shadcn/` on Radix, restyled
through shadcn's token names in `tailwind.css`, which point at the cartridge
tokens. Signed-in screens (dashboard, sign-in, God Mode) build every control
from it: Button, Input, Textarea, NativeSelect, Checkbox, RadioGroup, Label,
Switch, ToggleGroup, Tabs, Collapsible (with its `DisclosureTrigger`),
Accordion, Dialog, DropdownMenu, Tooltip, Card, Alert, Badge, Table and Spinner.
Statuses render through `StatusBadge`; titled record lists through `DataTable`.
There are no hand-built controls left there; do not add one. Buttons have three
roles and no outline: primary (yellow fill, one per view), secondary (surface
fill) and tertiary (transparent, teal text). Teal marks selection (filters,
tabs, segmented choices, the selected row, time ranges), information and
tertiary actions; purple keeps meaning attention. A page's actions sit on the
title's row, on the right, through `.page-title`. The rail stays low profile:
rows never fill, hover and the open page bring text to full ink and light the
icon yellow, and only the account row is raised. Raised things cast one hard
pixel shade from `--shadow-base`: cards 4px, menus and dialogs their own offset,
filled buttons and selected segments the `shadow-pixel-*` utilities in
`tailwind.css`, tinted by `pixel-tint-*` (the button's yellow, the selection's
teal) and sunk by `pixel-press`. Use those utilities; never a blurred shadow or
glow. Counts in page descriptions read in their signal colour
(`text-destructive`, `text-attention`, `text-healthy-ink`, a darker marigold on
paper), and every page title ends in one yellow pixel. Pick a select by need:
NativeSelect, because Radix Select injects a `<style>` tag the CSP refuses.
DropdownMenu is non-modal for the same reason. Native dialogs sit in the top
layer, so a Tooltip inside one passes `container`. Tailwind has no default theme
here, so a shadcn class whose token is missing from `tailwind.css` silently
renders nothing: add the token (text, weight, leading and radius steps are
there). CSS that places a button targets `[data-slot='button']`. Public pages,
the framed widget and the Delhi guide keep their own markup: the home page is at
93 KB of its 100 KB budget and `cn` (tailwind-merge) alone would break it, so
shared modules they import (Loading, Chart's range picker, ThemeToggle,
layout.tsx, ErrorBoundary) never import shadcn. Fetch a component with the
shadcn CLI in a scratch folder, then adapt it: relative `.ts` imports, inline
icons from `icons.tsx` in place of lucide, cartridge tokens, no `dark:` or
animate-in utilities. First-load JS: dashboard 182 KB (was 137 KB before the
full migration), God Mode 164 KB, home 93 KB.

Notifications, toasts, command palette icons and a fuller organization page are
the next changes. No API change. Rollback: revert the PR.

## Current work · Workspaces and projects · 1 Jan 2027

Part of
[organizations #173](https://github.com/shady-labs/downbad-interface/issues/173).
The dashboard calls the API's organization a **workspace** and its workspace a
**project**; wire names, routes, the `X-Downbad-Workspace` header and `#members`
stay. The API (downbad-infra#219, deployed) creates and renames projects (10 per
workspace, owners and admins) and workspaces (5 owned per person). The switcher
groups projects under each workspace with New project and New workspace; both
dialogs create, then select the new project through
`/app/auth/workspace/select`. People & projects lists projects (rename) and
people: admin is full access, member is chosen projects. The demo shows two
sample workspaces and sends nothing. Rollback: revert the web PR; the API keeps
older dashboards working.

## Current work · Community Probes launch · 1 Jan 2027

[Trial and account offers #223](https://github.com/shady-labs/downbad-infra/issues/223)
revises
[public launch #211](https://github.com/shady-labs/downbad-interface/issues/211).
One public entry, signed worker, account confirmation and verified device proof
start a 24-hour first-party trial. At cutoff, pause for up to a day of review.
Approval honors explicit prior consent or waits for confirmation. Retesting
needs host confirmation. Preserve existing pending applications and pilot
permissions. Show Online only after a recent successful ongoing report. Probe
build and observed transfer are unavailable in trial summaries. Reserved KiB is
an estimate.

Clear fragments before requests and keep offer IDs or proof only in memory
during sign-in. Opening a link only reads the account-scoped offer. The signed
device review cookie may accompany the account session only at the exact host
offers endpoint. Keep the original pilot cookie isolated. Never capture or log
links. Resend the same pending ID and bind every decision to the exact scope. A
new scope needs a new offer.

Deploy the compatible API first, then verify signed platform releases and update
web pins together. Enrollment and review use `probe-v0.5.0` for Windows,
`probe-linux-v0.3.0` for Linux and `probe-macos-v0.2.0` for macOS. Older
foreground builds can finish a trial but need a compatible build to resume.
Rehearse wrong account, sign-in return, legacy sessions, trial cutoff, retest,
prior consent, scope changes, email delivery and withdrawal on isolated
fixtures. Verify closed intake and zero customer dispatch after release. A live
invitation,
[customer beta](https://github.com/shady-labs/downbad-infra/issues/209) and
[coverage publication](https://github.com/shady-labs/downbad-interface/issues/135)
each require a separate decision.

| Path                                         | Purpose                                       | Why this owner                                                                   |
| -------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------- |
| `src/landing/radar/Radar.tsx`                | Volunteer entry on the main radar             | Discovery uses the current page without adding any reads                         |
| `src/pages/delhi/CommunityLanding.tsx`       | Public landing and guide header               | Reuses the Delhi layout and artwork without loading setup or auth code           |
| `src/pages/delhi/CommunityProbe.tsx`         | Contributor setup, pairing and status         | Owns the passkey return and the public cohort journey outside the invite session |
| `src/pages/delhi/communityEnrollment.ts`     | Community API signals and response validation | Keeps the account session and private invitation protocol separate               |
| `src/entries/community-probes.tsx`           | Clear fragments and route probe actions       | Consumes the same-origin worker link before loading app state                    |
| `src/pages/guard-mode/ProbeApplications.tsx` | Manage contributor applications               | Keeps platform review separate from Delhi pilot controls                         |
| `src/pages/delhi/HostOffer.tsx`              | Verify account and decide on offers           | Keeps offer review independent from public pairing and its access gate           |
| `src/pages/delhi/offerLink.ts`               | Validate offer and proof fragments            | The public pair parser accepts only a worker locator                             |
| `src/shared/probeOffers.ts`                  | Validate endpoint, frequency and lifecycle    | Admin and host share the same offer contract                                     |
| `src/pages/guard-mode/OfferPanel.tsx`        | Delivery and host decision controls           | The Delhi panel manages one invitation, this panel manages multiple accounts     |
| `src/pages/guard-mode/offers.ts`             | Bind sends and resends to eligible hosts      | Includes private mail status absent from the public host model                   |
| `src/pages/guard-mode/trials.ts`             | Validate trial window, budget and outcomes    | Private review summaries are absent from public status                           |
| `tests/community-offers.test.ts`             | Exercise trial stages and offer lifecycle     | Checks account and review-cookie routing together across frontend and gateway    |

## Current work · Platform scrollbars

The shared stylesheet applies the pixel track and thumb to document and panel
scrolling in Light and Graphite. Browsers with standard scrollbar styling use
the matching theme colors. Forced-colors mode keeps system scrollbars.

The platform-wide styling shipped in #208. The auto-hide follow-up keeps the
track width fixed and respects reduced motion. Browser review covers 12 routes
at desktop and phone widths, keyboard scrolling and forced colors.

| Path                        | Purpose                                               | Why this owner                                                                                |
| --------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `src/shared/scrollbar.css`  | Theme native scrollbars across web surfaces           | The Delhi guide and pilot have an independent theme bundle and share the same scrollbar rules |
| `src/entries/scrollbars.ts` | Reveals the native scrollbar on scroll and edge hover | Static pages, dashboard panels and widget frames share an independent browser entry           |

Scroll and edge hover now reveal the scrollbar without changing its dimensions.
Only the paint fades. Reduced-motion settings skip the fade. Local web checks
passed all 192 tests. Chrome confirmed the visible fade, native drag and
unchanged gutter width. Production rollout is pending CI and merge.

## Current work · Delhi customer beta · 1 Jan 2027

New offers use the verified linked account only. Keep existing pilot status and
withdrawal available. No manual email composer.

The legacy review email opens pilot controls. Without a pilot browser session,
this link opens offer review recovery directly. The paired machine's selected
platform determines the command. It downloads the pinned signed release into a
temporary folder, checks its SHA-256 and runs review with the original user's
identity. Keep release tag and checksum pins together. An older service
supervisor can keep running while the compatible release handles review.
Invitation and pairing links keep their setup flow.

The Delhi pilot links to signed Windows, Linux and macOS releases after
verifying their assets and publisher signatures. The platform choice is local to
the guide. Keep the existing pairing and first-party scope. macOS uses a login
service with manual verified updates. The release owner verifies the deployed
download URLs. Keep customer dispatch closed pending
[#209](https://github.com/shady-labs/downbad-infra/issues/209).

[Delhi #204](https://github.com/shady-labs/downbad-infra/issues/204) adds an
invite-only comparison. Guard Mode verifies the workspace and endpoint DNS
proof, then offers the workload to the existing paired host. The host page
reviews, declines or withdraws that scope. Workspace owners separately opt in
and select Delhi under a monitor’s additional locations. The API owns all
authorization, expiry, job scheduling and the release gate.

Deploy the API before this web contract and verify the signed worker separately.
Test the first-party and review-only sessions on isolated fixtures, then review
production readiness with matched regional evidence and host consent. Put
release checks and unresolved decisions on the epic and companion PRs.

### Files

| Path                                      | Purpose                                                                             | Why this owner                                                                                              |
| ----------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/pages/guard-mode/CustomerProbes.tsx` | DNS admission form and customer scope offer for administrators                      | The existing pilot controls retain pairing and first-party state; admission owns a separate DNS proof draft |
| `src/shared/community.ts`                 | Validates approved endpoints and consent shape and checks owner monitor eligibility | Guard Mode, pilot controls and Monitors share the same public-safe endpoint boundary                        |

## Current work · Managed probe selection · 1 Jan 2027

[Managed probes #205](https://github.com/shady-labs/downbad-infra/issues/205)
adds Auto and pinned primary choices, observed check locations and a view for
comparing selected locations. The Go API owns placement and capacity. The
monitor editor keeps location settings together. History uses one cancellable
regional request per time range and retains the legacy endpoints when the API
has not advertised the new contract. Additional locations are diagnostic.
Missing coverage does not establish uptime or recovery.

Check the API before enabling the web control. Verify both themes and narrow
layouts on a disposable session, then confirm the deployed revision and
scheduled results.
[Delhi #204](https://github.com/shady-labs/downbad-infra/issues/204) remains a
separate launch.

## Current work · Intrusion detection planning · 30 Dec 2026

[Security decisions](../IDEAS.md) records the evidence behind the
[security board](https://github.com/orgs/shady-labs/projects/1/views/5). Start
with API consent and synthetic budgets. Pair the
[private inbox](https://github.com/shady-labs/downbad-interface/issues/54) with
the
[Linux and Docker pilot](https://github.com/shady-labs/downbad-agent/issues/17).
The web owner should prototype one case and one gap after the contract is
agreed. Keep website findings separate. No new collection, route or release in
this change.
[Independent review](https://github.com/shady-labs/downbad-infra/issues/201) and
approval are pending before any live trial.

## Current work · Organizations · 30 Dec 2026

[Teams #174](https://github.com/shady-labs/downbad-interface/issues/174) is the
web half of
[organizations #173](https://github.com/shady-labs/downbad-interface/issues/173).
The API (downbad-infra #191–#195) owns roles, invitations, removal, member
projects and history; the dashboard only shows what a role allows and sends the
role it displayed, so a stale screen gets a conflict. The `#invite=` token is
taken from the address bar when the dashboard module loads, kept in memory
through sign-in and never stored. People & projects is a lazy dashboard section
at `#members`, reached from the sidebar; the demo shows a sample team and sends
nothing. Docs add `#teams`, which also feeds `/docs/teams.md` and `/llms.txt`.
Release after the API PR is deployed. Rollback: revert this PR; the API keeps
working for older clients.

## Current work · UX revamp · 30 Dec 2026

[UX revamp epic #175](https://github.com/shady-labs/downbad-interface/issues/175)
takes the useful parts of the 29-screen Light comparison in three PRs: public
pages, dashboard lists, then forms and state. No generated illustrations; the
homepage keeps its live check. Public pages: radar blips mean bearing and
response time and ping under the sweep, whose rotation origin is fixed; missing
pages reuse the sign-in error tiles. Dashboard lists: Monitors leads with the
worst check, filters by status and labels its columns; Infrastructure already
led with readings, so it is unchanged. Organization and project support is a
separate API-first epic (#173). Theme: Graphite becomes cartridge plum and Light
becomes paper, both tinted toward the yellow/purple signals; the page dots fade
to a 24px whisper and the loader is a pixel pulse instead of the chomping bot.
Theme names and saved preferences are unchanged. Signals: yellow healthy, purple
attention, coral down on every pill and chart; healthy Monitors rows carry no
pill and open as a whole row. Rollback: revert each PR.

## Current work · Embeddable stats widget · 31 Dec 2026

[Widget #202](https://github.com/shady-labs/downbad-interface/issues/202) is the
web half of
[downbad-infra #210](https://github.com/shady-labs/downbad-infra/issues/210)
(API PR downbad-infra#211). A workspace publishes one server's chosen readings
for other sites to frame at `/widget/<id>`. The API owns the stored widget, its
unguessable public ID and the filtered `/widget/{id}/data` read; the page holds
no API key, host name, IP or other server. Only that route may be framed: its
`frame-ancestors` comes from the widget's allowed origins (or `*` for any site),
and every other route still sends `frame-ancestors 'none'` and
`X-Frame-Options: DENY`. The builder is a lazy dialog under Infrastructure →
Embed and previews from the server's latest reports; the demo keeps sample
widgets in memory and sends nothing. Docs add `#widgets`, which also feeds
`/docs/widgets.md` and `/llms.txt`. An off-by-default Machine specs option adds
OS family, CPU architecture, cores and total memory and disk (`specs`, never
kernel, uptime or host name). Release after the API PR is deployed; the first
embed is the owner's portfolio. Rollback: revert this PR; the API keeps working
without it.

## Current work · Email sign-in · 1 Jan 2027

Email is a second sign-in method beside passkeys; there is no password. The API
(downbad-infra, `feat/email-sign-in`) owns addresses, one-time links and their
delivery; release it first. Either sign-in tab sends `/app/auth/email/request`,
which answers the same for every address: a verified address gets a sign-in
link, a new one a signup link. The link opens `/app#email-sign-in=<proof>`; the
proof leaves the address bar before render and is used only when the person
chooses to continue, so mail scanners consume nothing. Links work once for 15
minutes. Passkeys & email adds, changes or removes the address; the last sign-in
method cannot be removed. After the first email sign-in without a passkey, the
link page offers one passkey save, which the API allows only within 15 minutes
of signing in. Admin access and setup flows stay passkey-only. Shipped in #212.
Rollback: revert that PR; email sessions keep working until they expire.

## Current work · GitHub sign-in · 1 Jan 2027

GitHub is a third sign-in method, from a separate OAuth App with no scopes and
unrelated to the GitHub import App. The API (downbad-infra,
`feat/github-sign-in`) owns the state, PKCE, code exchange and account links;
release it first, then set its two login env vars. Continue with GitHub appears
only when the session says `githubSignIn`. GitHub returns to
`/app?sign-in=github`; `main.tsx` takes the code and state and clears them
before rendering, and the import callback ignores that return. A new GitHub
identity creates an account (workspace and username); accounts are never matched
by email, so an existing account connects GitHub under Passkeys & email. The
last sign-in method can't be disconnected. Admin access stays passkey-only.
Rollback: revert this PR; GitHub sessions keep working until they expire.

## File additions for this change

| Path                                           | Purpose                                                          | Why an existing owner cannot hold it                                         |
| ---------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `IDEAS.md`                                     | Cross-repository security research and pilot decisions           | The short web roadmap omits source reviews and experiment details            |
| `tests/delhi-review-command.test.ts`           | Shell and checksum tests for probe review                        | Windows CI runs it without the web build                                     |
| `src/pages/dashboard/members/`                 | Organization members, invitations and history (#174)             | A new dashboard feature; no existing section owns people or roles            |
| `src/pages/dashboard/members/Members.tsx`      | Members section: roles, projects, invitations, history           | Lazy section chunk at `#members`, off the first screen                       |
| `src/pages/dashboard/members/Invitation.tsx`   | Invitation review and accept page                                | Shown before sign-in from `#invite=`; separate chunk from the dashboard      |
| `src/pages/dashboard/members/model.ts`         | Pure role permissions, history lines and token parsing           | Shared by both views and tested without rendering                            |
| `src/pages/widget/`                            | Framed system stats widget page (#202)                           | The only page other sites may frame; no existing screen is public and framed |
| `src/pages/widget/Widget.tsx`                  | Widget page: refreshes one widget, shows unavailable             | Owns the framed page's polling and revoked state                             |
| `src/entries/widget.tsx`                       | Standalone entry for the framed widget                           | Keeps main.js and the dashboard out of other sites' frames                   |
| `src/components/WidgetCard.tsx`                | Renders a widget's readings and charts                           | Reused by the framed page and the dashboard builder preview                  |
| `src/shared/widget.ts`                         | Widget validation, embed code and frame-ancestors                | Shared by the server route, the framed page and the builder                  |
| `src/pages/dashboard/infrastructure/Embed.tsx` | Widget builder: create, edit, embed code, delete                 | Lazy dialog opened from a selected server, off the first screen              |
| `src/pages/login/EmailLink.tsx`                | Email sign-in link page: check, then sign in, sign up or confirm | Shown from `#email-sign-in=` before the dashboard loads; its own lazy chunk  |
| `src/pages/login/emailLink.ts`                 | Email link token, response validation and requests               | Shared by the sign-in form, the link page and the Passkeys & email dialog    |
| `src/pages/login/GitHubReturn.tsx`             | GitHub sign-in return: finish, create account or connected       | Shown from `/app?sign-in=github` before the dashboard loads; own lazy chunk  |
| `src/pages/login/githubSignIn.ts`              | GitHub sign-in requests and response validation                  | Shared by the sign-in form, the return page and the Passkeys & email dialog  |
| `src/pages/login/SuggestPasskey.tsx`           | One skippable first-passkey offer after email or GitHub sign-in  | Reused by both return pages; neither owns the other                          |
| `src/ui/shadcn/`                               | Owned shadcn components in the cartridge palette                 | Radix behaviour with our tokens; copied source we edit, not a styled package |
| `src/ui/shadcn/cn.ts`                          | shadcn class joiner (clsx and tailwind-merge)                    | Every shadcn component merges caller classes the same way                    |
| `src/ui/shadcn/button.tsx`                     | Button variants: primary, secondary, ghost, danger, plain        | Every signed-in screen; public pages keep .button for their JS budget        |
| `src/ui/shadcn/collapsible.tsx`                | Open and closed regions, such as sidebar groups                  | Radix handles aria-expanded and focus; reused by later accordions            |
| `src/ui/shadcn/dialog.tsx`                     | Dialog: shadcn's API on the native dialog element                | Every signed-in dialog; public pages never load it                           |
| `src/ui/shadcn/switch.tsx`                     | shadcn Switch on Radix: an on/off control                        | On/off settings such as automatic updates                                    |
| `src/ui/shadcn/input.tsx`                      | Input, Textarea, checkbox and NativeSelect fields                | Native fields with one inset style for every signed-in form                  |
| `src/ui/shadcn/icons.tsx`                      | Check and chevron glyphs shadcn takes from lucide                | No icon package; every shadcn part draws the same strokes                    |
| `src/ui/shadcn/checkbox.tsx`                   | shadcn Checkbox on Radix                                         | Every signed-in checkbox; submits with forms like a native one               |
| `src/ui/shadcn/radio-group.tsx`                | shadcn RadioGroup on Radix                                       | Role and embed choices; arrow keys and form submission                       |
| `src/ui/shadcn/label.tsx`                      | shadcn Label                                                     | Pairs every signed-in control with its text                                  |
| `src/ui/shadcn/toggle-group.tsx`               | shadcn ToggleGroup for segmented choices                         | Filters, ranges and pickers that were aria-pressed button rows               |
| `src/ui/shadcn/tabs.tsx`                       | shadcn Tabs                                                      | Choices that switch which panel shows                                        |
| `src/ui/shadcn/accordion.tsx`                  | shadcn Accordion                                                 | Runs of sibling disclosures, such as God Mode reports                        |
| `src/ui/shadcn/dropdown-menu.tsx`              | shadcn DropdownMenu, non-modal                                   | Profile menu and row actions; CSP-safe without scroll lock                   |
| `src/ui/shadcn/tooltip.tsx`                    | shadcn Tooltip with a dialog container                           | Exact times on ages; works inside native dialogs                             |
| `src/ui/shadcn/card.tsx`                       | shadcn Card parts                                                | Every signed-in panel; keeps the card class for the grain                    |
| `src/ui/shadcn/alert.tsx`                      | shadcn Alert with signal variants                                | Notices, warnings and errors on signed-in screens                            |
| `src/ui/shadcn/badge.tsx`                      | shadcn Badge with signal variants                                | Statuses and counts; StatusBadge maps states onto it                         |
| `src/ui/shadcn/table.tsx`                      | shadcn Table parts                                               | Record lists; the container sizes the phone row layout                       |
| `src/ui/shadcn/spinner.tsx`                    | shadcn Spinner, drawn inline                                     | Inline busy states beside their text                                         |
| `src/components/StatusBadge.tsx`               | Monitoring state to Badge variant                                | Shared by every section that shows a status; feedback.tsx stays public-safe  |
| `src/components/DataTable.tsx`                 | Titled record list from Card and Table                           | Shared by every section's lists; layout.tsx stays public-safe                |
| `src/components/AccessState.tsx`               | Signed-in access failure screen with a way back to sign-in       | Dashboard, setup and God Mode share it; feedback.tsx stays free of Button    |
| `src/pages/dashboard/Settings.tsx`             | Account settings: sign-in, times and the legacy project claim    | Lazy section at `#settings`; no existing section owns your own account       |
| `src/pages/dashboard/grain.png`                | 256px random paper grain tile for the sidebar and cards          | Runtime artwork; CSP blocks `data:` images, so it ships as a hashed file     |
| `src/pages/dashboard/integrations/pages.ts`    | Maps `#developers?…` links to the four Integrations pages        | Shared by the sidebar and the Integrations section; no view imports it back  |
| `src/pages/dashboard/integrations/Widgets.tsx` | Widgets page: every widget, one row per server                   | Integrations owns the page; the builder stays with Servers and is reused     |
| `src/assets/pninefive.svg`                     | Tab icon and status-page mark: the short p95 wordmark            | `down-bad.svg` keeps its fixed URL for mail clients and other sites          |

## Current work · Linux signed probe updates · 30 Dec 2026

Companion agent work adds a separate architecture-bound Linux release feed,
fixed supervisor, daily check reservation and rollback. Existing services remain
opted out until local upgrade and updates-on. New-host terms disclose GitHub IP
visibility and the separate 1 MiB discovery/12 MiB download allowance. The pilot
retains its existing terms and device-proof contract, while local opt-in
authorizes the additional update behavior for existing hosts. No API, storage
schema or credential changes.

Web checks pass all 173 tests. Agent synthetic tests cover downloads, tampering,
downgrade refusal, process swap, cached restart, rollback and update
cancellation. Live host verification and protected Linux publication remain
pending. The existing master-only signing environment and required reviewer
remain unchanged. Owner: PR author for hosted checks, authorized deployment and
the protected release handoff. Project board read remains unavailable due to
read:project scope.

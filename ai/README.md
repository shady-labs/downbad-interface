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
- **Keep bundles honest.** Shared modules stay small and free of feature code so
  a chunk does not drag in another section. No new dependency for something a
  few lines can do.

## Interface

- Use Tailwind utilities in JSX first, with existing tokens and ordered
  breakpoints. Add CSS only when normal utilities cannot express the
  requirement; keep any exception narrowly scoped and explain why. No new global
  page styles or repeated declarations.
- Preserve the dotted Light and Graphite backgrounds, Geist Mono, pixel artwork
  and yellow/purple/coral signal colors. Pair color with text. Missing readings
  stay blank.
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
- Keep `/delhi` local and `/delhi/pilot` isolated: fixed health target, separate
  consent and cookie, private single-use fragments stripped before requests,
  signed releases and a 24-hour default trial. Ongoing hosting needs explicit
  terms acceptance and a separate local Windows installation decision. Preserve
  legacy clients, pause ownership and withdrawal. No live invitations or
  analytics during checks; pairing does not prove installation or traffic.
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
- During iteration run the affected tests only. At delivery, `npm test` already
  builds and typechecks: do not run those commands again without a relevant
  change or failure. CI uses the same full gate.
- A regression test must protect an observable failure, security boundary or
  compatibility requirement. Consolidate duplicate setup and assertions. No
  tests for prose, file renames or implementation trivia. Remove obsolete checks
  when their behavior is gone; benchmarks answer performance questions only.
- Browser rehearsals are opt-in for the changed journey:
  `scripts/rehearse/monitoring.ts` and `scripts/rehearse/github-import.ts`.
  Benchmarks are `scripts/bench/routes.ts` and `scripts/bench/radar.ts`. Build
  first, use disposable local services, and do not run them all on every task.
- Deployment filtering alone uses `bash .github/test-deployment.sh`. Release
  tools and the Windows installer fixture are for their named tasks. Follow
  [releasing.md](releasing.md) for an authorized release. No production
  credentials in test jobs.
- Report what passed, failed or was skipped once. Distinguish local fixtures,
  browser review, merged code and verified production. Do not claim that a
  passing build establishes UI quality.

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

## Current work · Layout cleanup and page load · 30 Dec 2026

Covers
[cleanup epic #157](https://github.com/shady-labs/downbad-interface/issues/157)
and part of
[performance epic #45](https://github.com/shady-labs/downbad-interface/issues/45).
Neither is complete.

- **Layout:** the public site moves to `src/landing/` (landing page, `radar/`,
  `docs/` with the Markdown guides, changelog). Scripts are grouped into
  `rehearse/`, `bench/` and `release/`. Fixtures live in `tests/fixtures/` and
  images sit beside their page. Routes, asset URLs and the Tailwind output are
  unchanged; the Tailwind file is byte-identical to master.
- **Round trips:** the build records each page's chunks from the esbuild
  metafile and the renderer emits `modulepreload` links. The homepage preloads
  17 chunks and the demo 29 of 35; the remaining six belong to the dashboard
  section chosen from the URL hash after load.
- **Radar:** a successful anonymous `/v1/radar` response is cacheable at the
  edge for 5 seconds plus 5 stale (`radarSharedSeconds`). Failures, requests
  with credentials and responses with cookies stay `no-store`. The client
  ignores clock skew under 15 seconds so a shared snapshot doesn't shift
  countdowns.
- **Dashboard:** the request client shares identical GETs (in flight or within 2
  seconds) and clears them on any write. Sections preload with the session check
  and the rest at idle, skipped on Save-Data or 3G-or-slower links (35 instead
  of 43 scripts on the demo). Polling backs off after failures (up to a minute);
  servers poll every 10 seconds instead of 5. Unchanged polls keep their
  previous object and `Chart` skips unchanged redraws. On a 150 ms, 1.6 Mbps
  profile with a fixture API, Monitors renders in about 3.6 s instead of 4.1 s.
  The first-open journeys measured had no duplicate reads to remove; sharing
  applies when panels overlap.
- **Session preload:** `/app` and `/connect` add
  `<link rel="preload" as="fetch" crossorigin="anonymous">` for
  `/app/auth/session`. Chrome reuses it: one request reaches the API, starting
  at about 170 ms instead of about 3.1 s, and sign-in appears in about 3.15 s
  instead of 3.47 s on the same profile. Safari and Firefox are unchecked; if a
  browser doesn't match the preload it makes one extra session request.
- **Checks:** formatting, Node 24 typecheck, build and 169 tests pass, including
  new tests for preloads, radar caching and shared reads. The monitoring
  rehearsal passes in both themes at 1366, 390 and 320 px and 200% text. Browser
  check of landing, radar, docs, changelog, Delhi and demo in Graphite and
  Light, desktop and 375px.
- **Not done:** edge caching is unverified until a Vercel deployment (check
  `x-vercel-cache: HIT` on `/v1/radar`). Radar payload size (#49), large
  dashboard stress tests (#51) and the testing audit in #157 remain open.
- **Rollback:** revert the PR as a unit.

## File additions for this change

Moves and renames from the layout cleanup. No new code owners.

| Path                                      | Purpose                                              | Why an existing owner cannot hold it                                                             |
| ----------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `src/landing/`                            | Public site: landing page, radar, docs and changelog | Separates the public site from app screens in `src/pages/`; routes unchanged                     |
| `src/landing/radar/`                      | Public radar views and timing                        | Moved from `src/pages/radar/`; only the public site uses it                                      |
| `src/landing/docs/`                       | React docs page and Markdown guides together         | Moved from `src/pages/Docs.tsx` and `src/server/guides.ts` so both docs sources sit side by side |
| `src/landing/AgentSetup.tsx`              | Landing assistant prompts                            | Moved from `src/pages/landing/`                                                                  |
| `src/landing/Changelog.tsx`               | Public changelog page                                | Moved from `src/pages/`                                                                          |
| `src/landing/FeatureArt.tsx`              | Landing feature artwork                              | Moved from `src/pages/landing/`                                                                  |
| `src/landing/Landing.tsx`                 | Landing page                                         | Moved from `src/pages/landing/`                                                                  |
| `src/landing/SetupIcon.tsx`               | Landing setup icons                                  | Moved from `src/pages/landing/`                                                                  |
| `src/landing/landing.css`                 | Landing styles                                       | Moved from `src/pages/landing/`                                                                  |
| `src/landing/radar/Radar.tsx`             | Radar page and hero                                  | Moved from `src/pages/radar/`                                                                    |
| `src/landing/radar/RadarChart.tsx`        | Radar chart                                          | Moved from `src/pages/radar/`                                                                    |
| `src/landing/radar/radarHistory.ts`       | Radar history slots                                  | Moved from `src/pages/radar/`                                                                    |
| `src/landing/radar/radarTime.ts`          | Radar timing                                         | Moved from `src/pages/radar/`                                                                    |
| `src/landing/docs/Docs.tsx`               | React `/docs` page                                   | Moved from `src/pages/`                                                                          |
| `src/landing/docs/guides.ts`              | Markdown guides for `/llms.txt`                      | Moved from `src/server/`; the server still serves them                                           |
| `src/assets/email/`                       | Versioned email images                               | Groups the fixed-URL email artwork apart from runtime assets                                     |
| `src/assets/email/email-bot-v1.png`       | Email header artwork                                 | Moved from `src/assets/`; URL unchanged                                                          |
| `src/assets/email/email-logo-v1.png`      | Email logo                                           | Moved from `src/assets/`; URL unchanged                                                          |
| `src/pages/delhi/delhi-guide.png`         | Delhi guide preview image                            | Moved from `src/assets/` beside its only page; URL unchanged                                     |
| `scripts/rehearse/`                       | Opt-in browser and Windows rehearsals                | Groups the former `scripts/check-*` files                                                        |
| `scripts/rehearse/monitoring.ts`          | Monitoring browser rehearsal                         | Renamed from `scripts/check-monitoring.ts`                                                       |
| `scripts/rehearse/github-import.ts`       | GitHub import browser rehearsal                      | Renamed from `scripts/check-github-import.ts`                                                    |
| `scripts/rehearse/windows-enrollment.ps1` | Windows enrollment CI check                          | Renamed from `scripts/check-machine.ps1`                                                         |
| `scripts/bench/`                          | Opt-in benchmarks                                    | Groups the former `scripts/benchmark-*` files                                                    |
| `scripts/bench/routes.ts`                 | Route benchmark                                      | Renamed from `scripts/benchmark-routes.ts`                                                       |
| `scripts/bench/radar.ts`                  | Radar benchmark                                      | Renamed from `scripts/benchmark-radar.ts`                                                        |
| `scripts/release/`                        | Production release checks                            | Groups release-only tools apart from build and rehearsals                                        |
| `scripts/release/check-production.sh`     | Production preflight                                 | Moved from `scripts/`                                                                            |
| `scripts/release/smoke.ts`                | Post-release smoke check                             | Moved from `scripts/`                                                                            |
| `tests/fixtures/`                         | Fixed test inputs                                    | One home for fixtures instead of per-topic folders in `tests/`                                   |
| `tests/fixtures/releases/`                | Signed release fixture                               | Moved from `tests/releases/`; bytes unchanged                                                    |
| `tests/fixtures/releases/SHA256SUMS`      | Signed checksums fixture                             | Moved; bytes unchanged                                                                           |
| `tests/fixtures/releases/SHA256SUMS.sig`  | Checksums signature fixture                          | Moved; bytes unchanged                                                                           |
| `tests/report-health.test.ts`             | Report health tests                                  | Renamed from `reportHealth.test.ts` to match the other test names                                |

## Current work · Linux Delhi hosting · 30 Dec 2026

Companion agent work adds Linux x64/ARM64 source builds and explicit interactive
SSH pairing. The pilot screen owns the selected target; browser OS hints only
gate Windows downloads. Consent, pairing and local controls show Linux commands,
and Linux ongoing consent explains the separately confirmed systemd user service
and manual updates. No API/schema change or new public binary pin. Source
rollback preserves device identity.

Typecheck, formatting, build and all 171 tests passed locally (loopback fixture
permissions required). Native Linux x64 probe tests and agent race checks passed
in the companion change. Browser visual review and production enrollment remain
pending; live enrollment uses the coordinator-provided private invitation. The
project board was unavailable because the token lacks read:project. Accessible
issues and open PRs were checked. Next owner: PR author for CI/deployment and
the coordinator for browser sign-in and a live accepted reading.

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

Dependencies point downward: entries compose pages, pages use composed
components, components use small UI, and shared logic owns data/state contracts.
Shared logic imports no views; small UI imports no pages or composed components.
Composition may choose a login screen or feature, but a leaf never imports its
parent. No import cycles, barrel/re-export detours, duplicate sources of truth,
or model types borrowed from rendering files. Put the exported entry before its
private steps when that lets a reader follow the pipeline without jumping back.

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
- `src/pages/` owns screens: `landing`, `login`, `dashboard`, `guard-mode`,
  radar, status and Delhi. Keep screen code and styles together.
  `src/components/` holds reused composed components; `src/ui/` holds small
  controls and feedback; `src/shared/` holds contracts, state and domain logic.
  `src/entries/` wires rendering and hydration. Keep private admin routes and
  API identifiers compatible.
- Public `/docs` and machine-readable guides come from React and
  `src/server/guides.ts`. They are application code, separate from these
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
  `scripts/check-monitoring.ts` and `scripts/check-github-import.ts`. Benchmarks
  are `scripts/benchmark-routes.ts` and `scripts/benchmark-radar.ts`. Build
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

## Current work · 29 Dec 2026

Local-only follow-up on `refactor/repository-layout`; do not commit, push,
update the existing PR or publish this work without a new instruction. The
previously pushed layout remains unchanged on GitHub.

Remove the alert/editor and CLI/tool dependency cycles. Keep access logic free
of rendering and chart contracts independent of UI. One typed dashboard reducer
owns route, dialog, command, menu and notice transitions; workspace remounts
reset its transient state. Resource state now has explicit loading/ready/failed
variants, atomic timestamps and retained snapshots after failed refreshes. A
confirmed null response stays distinct from having no accepted snapshot. Zustand
retains shared preferences, not credentials or copies of server snapshots.
Runtime behavior and current compatibility paths must remain intact. The full
local gate passed with 165 tests, and the existing monitoring and GitHub import
rehearsals passed in both themes, including 320px and 200% text. Monitoring now
verifies quick-action navigation, one synthetic email-rule receipt with the
exact audience, and the shared CLI snippet. Native Windows and hosted CI have
not been run for this unpublished follow-up.

The existing architecture suite now checks the actual TypeScript AST, complete
source dependency graph, layer direction, explicit `any`, missing imports and
opaque dynamic imports. The existing pre-push hook requires a clean committed
tree, validates the actual incoming branch range, and runs `npm run check`; CI
runs the same gate against the event's review base. No new checker script,
folder or dependency is needed.

## File additions for this change

Every new path must have an exact row with its purpose and why an existing owner
cannot contain it. Folder rows end in `/`; a folder justification does not
replace individual file reasons. Update this table for the current push, not as
a growing historical ledger. Renames need a reason too. The architecture suite
compares local tracked/untracked paths to the review base; the push hook
supplies the remote's previous SHA (or the master merge base for a new branch).

| Path                                           | Purpose                                                                                | Why an existing owner cannot contain it                                                                                                       |
| ---------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/pages/dashboard/state.ts`                 | Pure dashboard state and named atomic transitions.                                     | Keeping coordinated transitions among JSX handlers obscured their order and allowed partial resets; the component now reads one tested model. |
| `src/pages/dashboard/alerts/EmailRuleForm.tsx` | Leaf email form, recipient entry and saved-rule receipt reused by editor and settings. | Keeping the form in its settings parent forced the editor and settings to import each other; neither parent may own their shared leaf.        |
| `src/shared/access.ts`                         | Rename the access/session lifetime module after removing rendering.                    | The existing `.tsx` owner mixed hooks and a view; its pure hook module is now TypeScript and the existing feedback module owns the view.      |
| `src/shared/connection.ts`                     | Shared connection identity and grant validation, moved without changing the contract.  | Login must not import a dashboard screen's private module; both consumers now use the existing shared layer.                                  |

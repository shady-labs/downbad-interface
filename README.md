# pninefive web

Website, dashboard and public status pages for
[pninefive](https://pninefive.xyz). Express serves the React app and same-origin
gateway; the monitoring API and database run separately.

Page and panel scrollbars appear during scrolling or near-edge hover, then fade
after inactivity. Their gutter stays reserved. Forced-colors mode uses system
scrollbars.

[Security roadmap](IDEAS.md) · Proposed private intrusion detection for Linux
and Docker, separate from website checks.

When regional monitoring is available, edit a website monitor to choose Auto or
pin a primary location. Use **Additional locations** to compare probe results in
the same monitor history. The primary controls normal alert decisions. See
[the regional roadmap](ai/roadmap.md#current-questions) for rollout and the
separate opt-in New Delhi beta.

An admitted workspace owner can opt in under **Monitors**. Add New Delhi to the
approved endpoint under **Additional locations**. Guard Mode manages DNS
admission. Enter the host’s email and confirm to send the review link and
instructions. An existing pending offer has a **Send review email** action. The
paired host can review the offer from
[pilot controls](https://pninefive.xyz/delhi/pilot). If the browser session has
expired, **Review your probe offer** gives the paired host a copyable command.
It downloads and checks a signed review binary for the selected Windows, Linux
or macOS build before opening a fresh review link. Run it in the account that
originally paired the probe. New hosts start from their private invitation.

[Community probes](https://pninefive.xyz/community-probes) uses signed Windows,
Linux and macOS workers to check pninefive's own health endpoint. Choose
**Contribute a probe** on radar. Sign in and confirm the code from the worker,
then wait for a maintainer to review the application. The trial lasts up to 24
hours from pairing. Reopen the worker on the same computer if you close it
during that time.

The probe page shows the review decision and accepted checks. Use it to
withdraw, pause, resume or remove a pairing. Ongoing hosting needs volunteer and
operator approval plus a local installation decision. Invited testers can sign
in on the closed setup page. Public intake follows the
[launch checklist](https://github.com/shady-labs/downbad-interface/issues/211).
Customer checks stay off for this launch.

## Run locally

Use Node 24:

```sh
npm ci --ignore-scripts
npm run setup
npm start
```

Open [the demo](http://localhost:3000/demo) for synthetic data without a
backend. [Docs](http://localhost:3000/docs),
[changelog](http://localhost:3000/changelog) and
[Delhi](http://localhost:3000/delhi) also render locally. The demo also shows a
sample team under People & projects in the sidebar. Homepage radar and
authenticated features require the API, defaulting to `http://127.0.0.1:4388`
through `OVERLINE_API_ORIGIN`.

## Source

- `src/index.ts` starts Express. `src/server/` serves pages, assets, installers
  and permitted API traffic; it does not own monitoring or database logic.
- `src/landing/` is the public site: the landing page, `radar/`, `docs/` (the
  React page and the Markdown guides for `/llms.txt`) and the changelog. Routes
  are unchanged.
- `src/pages/` owns the app screens: `login/`, `dashboard/`, `guard-mode/`,
  customer `status/` pages, the framed `widget/` page and the Delhi pilot. A
  page's images and styles sit in its folder.
- `src/components/` holds reused composed components; `src/ui/` holds small
  controls and feedback. `src/shared/` holds contracts, state and domain
  helpers. Page styles stay with their owners; reused styles stay with shared
  components.
- `src/entries/` connects server rendering and browser hydration. `src/assets/`
  holds shared artwork and fonts; `assets/email/` keeps the versioned email
  images at their fixed URLs.
- `scripts/build.ts` builds. `scripts/rehearse/` holds opt-in browser and
  Windows rehearsals, `scripts/bench/` the benchmarks and `scripts/release/` the
  production checks. `tests/<area>.test.ts` holds regression coverage, shared
  helpers live in `tests/helpers.ts` and fixed inputs in `tests/fixtures/`.
- `ai/` contains three current references: [rules](ai/README.md),
  [direction](ai/roadmap.md) and [release operations](ai/releasing.md).
  Completed reviews and screenshots belong in issue/PR evidence and Git history.

Edit TypeScript source. `public/assets/` and `dist/` are generated, ignored
output; page files are fingerprinted and `dist/assets.json` maps their names;
the build clears stale output before regenerating it. `npm test` already builds
and typechecks, so a local check does not need all three commands repeated.

## Dashboard checks

After the build, run the relevant rehearsal with Chrome and Playwright
available. Set `PLAYWRIGHT_MODULE` to the installed module path if it is outside
this checkout.

- `node scripts/rehearse/monitoring.ts` checks monitoring setup, mobile menu
  focus and alert creation with disposable data.
- `node scripts/rehearse/github-import.ts` checks repository access, revision
  changes, review, reload and the first result with a simulated provider.

Both use local fixtures. Keep real account consent and physical phone checks
separate. See [the import guide](https://pninefive.xyz/docs#github) for the
signed-in flow.

## Formatting and checks

`npm run format` formats source, CSS, Markdown and configuration with the pinned
Prettier version. `npm run format:check` verifies it without writing. The
repository's pre-push hook runs the full `npm run check` gate after the one-time
`npm run setup`; CI also requires it. Generated output, runtime artwork and
signed release fixtures are excluded from formatting. See
[Prettier's CLI](https://prettier.io/docs/cli).

`npm test` runs typecheck, production build and all regression cases once. CI
uses that same command instead of rebuilding separately. Optional browser and
benchmark scripts cover different scenarios; run the relevant one when needed.
The benchmarks print `Budget review` for an advisory lab budget miss against the
budgets in [the repository rules](ai/README.md).

For one test, run
`node --test --test-reporter=spec --test-name-pattern='<name>' tests/<file>.test.ts`
and check that the output lists the test, not only the file: a filter that
matches nothing still exits successfully. The rules' Choosing a test table maps
each area to its file.

`npm run check` adds formatting and architecture review to that pipeline. The
source graph must be acyclic: entries compose pages, pages use composed
components, components use small UI, and shared logic never imports a view. The
gate parses real TypeScript imports, including type-only and dynamic ones. It
also checks the purpose/reuse table in [the repository rules](ai/README.md) for
added files and folders. The push hook checks the actual incoming range,
requires a clean committed tree and checks the current review branch only.

Zustand owns shared preferences. A scoped reducer owns coordinated dashboard
transitions; local controls keep transient React state. Server snapshots stay
with the cancellable resource hook. Each flow has one owner rather than a second
global copy of the same data.

### Delhi probe hosting

The [private Delhi guide](https://pninefive.xyz/delhi/pilot) offers verified
downloads for Windows x64, Linux x64/ARM64 and macOS Intel/Apple silicon. Choose
the host architecture independently of the browser. Trials stay in the
foreground for up to 24 hours. Ongoing hosting requires explicit consent and
local approval for a Windows service, Linux systemd user service or macOS login
service. Windows and Linux can receive signed worker updates. macOS updates are
verified and installed locally.

Use `status`, `pause`, `resume` and `remove` on the paired host. An upgrade
keeps the existing pairing. The first-party pilot continues while customer
dispatch is closed.

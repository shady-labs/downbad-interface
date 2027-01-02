# Changelog

## Unreleased

- Dashboard pages read at the sidebar's size: smaller titles, tighter cards and
  tables, and the breadcrumb on the collapse button's line. Server charts,
  status pages and integrations fill whole rows instead of half-width tiles.
- Switch projects from the top of the sidebar; the profile menu keeps theme,
  documentation and sign out. The collapsed sidebar names each icon on hover and
  the open page reads in teal beside a yellow icon.
- New monitors check once a day by default; choose a shorter interval when a
  check needs it.
- Account lists email, GitHub and passkeys as compact rows. Saved passkeys fold
  away, rename in place and removals ask once more.

- Sign-in, email link, GitHub return and Guard Mode notices show their text on
  one line again instead of one character per line.
- Start the first-party probe trial at verified pairing. Pause at 24 hours for
  God Mode review. Hosts can confirm another trial or ongoing hosting without
  pairing again. Public intake remains gated.
- Give each customer check offer its own account-bound link. Existing pilot
  hosts can link a verified account once. Show email delivery separately from
  acceptance, decline or withdrawal. Customer dispatch stays closed.

- Keep existing Delhi review links and signed recovery commands. New offers
  always use the linked account instead of a typed email address.

- Servers opens on a card for each machine with its CPU, memory, disk and last
  report; a card opens that server's own page. Dashboard pages show a breadcrumb
  above the title, and tables no longer print an Actions header.
- Use a temporary, checksum-verified review binary on Windows, Linux and macOS
  so older probe launchers can stay in service.

- The dashboard sidebar groups pages by area: Monitoring (Monitors, Scheduled
  jobs), Incident response (Alerts, Status pages), Telemetry (Servers) and
  Settings (Integrations, Organization). Groups fold away and keep showing the
  page you're on, the theme switch is always at the bottom, and your profile
  opens in place with workspaces, projects, invitations and sign out.
  Infrastructure is now called Servers.
- Signed-in screens use one set of shadcn controls: buttons, dialogs and form
  fields share the cartridge styles, disabled buttons dim, and selects show the
  browser's arrow. On narrow phones with large text the page action moves under
  the title instead of covering it.
- The sidebar is wider and can be dragged to the width you like; it keeps that
  width. It no longer shows a scrollbar: only the page list scrolls in a short
  window. Collapsed, the logo opens it again. Opening and closing the sidebar,
  folding a group, opening a page and switching theme now animate smoothly. The
  dark theme is now called Night.
- Integrations is its own sidebar group: AI agents, API & CLI, Widgets (every
  widget in one place) and Activity (assistant changes and API calls). Settings
  has its own page for Account (sign-in methods, times, claiming a legacy
  project) and Organization. The profile menu switches projects and workspaces
  and holds God Mode, a Night, System or Light theme choice, Documentation and
  sign out, so pages start with their title. The sidebar has a fine paper grain,
  yellow in Light, and cards carry a fainter one.
- One pixel shade runs through the app: cards, menus, dialogs, tooltips,
  notices, filled buttons and the selected choice cast a hard offset shadow
  tinted by their own colour, and buttons sink into it when pressed. Page
  descriptions colour their counts by signal, and every title ends in a yellow
  pixel.
- Demo: the banner drops its outline, and its sign-up link is a tertiary Create
  account, matching the Options dialog and the sign-in page. The outage notice
  with View alerts and View incident sits in a teal notice with space above the
  page title instead of touching it.
- Delhi guide: loads the shared theme, so Night is plum and Light is paper
  instead of neutral grey. Eyebrows drop uppercase, the two hero links have room
  between them, and the hero names macOS alongside Windows and Linux.
- Community probes: Contribute a probe and the probe download show as the yellow
  button again (the page loads the Delhi styles, which had no rule for a link
  styled as a button), and the theme button shows its icon. Panels drop their
  outline, primary buttons get the pixel shadow, and the probe facts read as a
  bulleted list.
- Members: the selected radio shows a round dot again (a global button padding
  squeezed it into a bar, also in the widget builder). Choice group titles such
  as Access and Projects match field labels instead of the browser's larger
  default. The invite form no longer says a passkey is needed to accept.
- Changelog page: entries for email sign-in (1 Jan) and this branch's clearer
  pages and controls; team invitations no longer say a passkey is needed.
- Docs: Set up your workspace now follows the current sign-in order: Email me a
  link first, Continue with GitHub when offered, then a passkey. It names
  Settings → Account → Sign-in methods where the email address lives.
- Radar pass: the monitor list, detail chart and period comparison drop their
  outlines and keep the pixel shadow, and the detail chart loses its inner
  rules. A service's state in the detail header carries the same colour dot as
  the list. Down and degraded dots use the theme's coral and purple, so they
  keep their contrast on paper.
- Landing page pass: buttons, the live check card and the demo tiles use the
  dashboard's pixel shadows instead of outlines, and the demo tiles become
  separate cards with a gap. Selected ranges and the Dashboard / AI assistant
  switch are teal instead of yellow, so yellow stays the one primary action. The
  header's sign in link matches the secondary buttons.
- Status history colours: an interval turns coral only when more than a tenth of
  its checks failed. A few failed checks colour it purple, with the count in its
  tooltip, so a service at 99.7% no longer shows as a solid coral block. This
  matches how older daily history was already coloured.
- Public status page pass: cards drop their outlines and shaded title bands for
  the dashboard's pixel shadow, and the overall status banner takes a shadow in
  its own colour. The range switch sits inside the card's padding, the header
  label reads "Service status" in sentence case, and service histories say "1
  interval" instead of "1 intervals".
- Sign-in pass: the Sign in and Create account tabs mark the open one with a
  teal underline and bold text, without the stray pixel shadow beside it. "Just
  looking? Try the demo" is a tertiary teal link instead of a boxed purple
  badge.
- Scheduled jobs pass: a job opened from Scheduled jobs links back to Scheduled
  jobs and keeps that sidebar entry marked. A missed heartbeat reads "Overdue
  since" in coral instead of a next due time in the past, and intervals read
  "every hour" instead of "3600s".
- Settings pass: page headers with two actions, such as Organization's Rename
  workspace and Invite, no longer stack one button on top of the other. The
  settings sub-navigation marks the open page by text and icon colour only, like
  the sidebar. Account groups email, GitHub and passkeys under Sign-in methods
  with small section labels, warns in the attention colour when one method is
  the only way in, and keeps Save a passkey at its own width. Project names read
  bold like people's names, and the last person has no trailing divider.
- Activity pass: the approvals heading, policy line, workspace line and Refresh
  move into the first list's header, the collapsed Activity history wrapper is
  gone, successful tool calls read Succeeded in the healthy colour, and an empty
  history says no assistant has used the project yet.
- Widgets pass: New widget opens straight into the form when a server has no
  widget, and Cancel closes it, instead of a dialog holding a second New widget
  button. New widget and Manage sit beside each server's name, the privacy note
  and the 20-widget count sit under the list title, form groups lose their
  boxes, and a widget with no allowed site says so in the attention colour.
- API & CLI pass: Create API key, Record deployment and the audit Refresh sit on
  their list's title row with the notes that explain them, instead of loose rows
  above and below. Revoke sits beside each key's name, the deployment command
  sits inside its card, the key dialog's read permissions are a quiet panel
  instead of a box, and each empty list says what is missing.
- AI agents pass: View servers, Browse skills and Review connections are
  tertiary, and Refresh tool use keeps its own width. The optional skills
  disclosure is one line with its action. Connected assistants and Signed-in
  CLIs explain how to connect under their title and say plainly when nothing is
  connected. Inactive tabs no longer show the browser's grey button face, and
  button links inside setup cards lose the stray underline.
- Status pages pass: one primary per view (Preview steps back while an incident
  is open), Add service sits on the Services title row, the page row casts its
  shade, and list rows put their name and actions on one line with names in
  bold. Navigation actions such as View monitor and View timeline are tertiary.
  The incident page uses the teal segmented switch, detail views keep their card
  shade, an automatic incident shows no empty Cancel, and update states read in
  their signal colour.
- The pixel shade is a lit plum edge on Night, lighter than any surface, and a
  deeper paper step on Light. The sidebar is low profile: no filled rows, hover
  and the open page only brighten the text and light the icon yellow, search is
  a plain row with ⌘ and K keycaps, Settings has room above the account, and the
  account is a raised secondary button. Menus use the surface tone instead of a
  lighter sheet.
- Alerts pass: with email delivery off, a new alert opens the webhook form
  instead of an Email/Webhook choice with nothing chosen and no form. The email
  notice is a quiet line, a saved rule's receipt reads in the healthy colour and
  rule names read as titles. Every delete or remove confirmation in the app uses
  the coral danger button, dialogs lose the gap under their buttons, and a
  dialog opened from a menu returns focus to the menu's button when it closes.
- Monitors and Servers pass: the problem callout takes its signal colour, filter
  counts and the latest reading are coloured by state, network traffic reads in
  teal instead of a purple that meant attention, a server's Review alerts sits
  on its name's row, and the last outlined panels lose their borders for the
  pixel shade.
- Page actions sit on the same row as the title, on the right. Buttons come in
  three roles: yellow primary, filled secondary and transparent teal tertiary.
  Selected filters, tabs, time ranges and rows are teal, and cards and controls
  lose their outlines. The sidebar is denser with 32px rows.
- Every control on signed-in screens is now a shadcn component: checkboxes,
  radios, switches, segmented choices, tabs, expandable sections, menus,
  tooltips, cards, notices, badges and tables. The profile menu opens beside the
  collapsed sidebar, and "Show inactive" is a switch.
- Light uses a warmer marigold gold for bars, the logo and marks instead of
  olive. A new sea-glass teal marks links in text, maintenance and monitoring
  states, and additional check locations beside the primary.
- Link Community Probes from radar. Show how to sign in for an invited trial,
  when trial capacity is full, and how to see a decision or withdraw. Reviewers
  can decline a pending application separately from revoking a probe.

- A workspace now holds several projects. Switch between your own and shared
  workspaces from the top of the sidebar, create a project or a new workspace
  (up to 5 you own), and rename them under People & projects. Admins have full
  access; members open only the projects chosen for them.

- The dashboard sidebar groups the workspace, Search, Add monitoring, sections
  and your account; the account menu holds theme, times, documentation and sign
  out. Monitors lists the worst check first with a status summary and says when
  a failing monitor notifies no one. A new monitor opens with its first-check
  timing and Create alert. Infrastructure lists every server with CPU, memory,
  disk and last report, and network charts scale to a rounded ceiling. Status
  Pages leads with one action. Phones keep the title and action on one row and
  open the menu over the page.

- The sign-in page leads with email and GitHub; passkeys are the second option.
  Passkey help appears after a passkey attempt fails, and passkey signup opens
  on request. The demo link is easier to spot, and browser tabs show the p95
  icon.
- Sign in or create an account with GitHub. Existing accounts connect GitHub
  under Workspace & account → Passkeys & email; accounts are never matched by
  email. pninefive reads only your public GitHub ID and username. Administrator
  access still needs a passkey.
- Sign in or create an account with a one-time link sent to your email, as an
  alternative to a passkey. Add, change or remove your sign-in email under
  Workspace & account → Passkeys & email. Administrator access still needs a
  passkey.

- Add the Community Probes guide, host confirmation, review and activity screens
  for a limited first-party cohort. Public applications remain closed pending
  cohort review.

- Provide pinned, signed Delhi probe downloads for Windows, Linux and macOS with
  platform-specific setup and update instructions.

- Add separate Delhi beta controls for administrators, paired hosts and admitted
  workspace owners. A customer can explicitly add Delhi as a comparison. The
  managed primary still controls alerts.

- Use the themed pixel scrollbar on public pages and throughout the app. Reveal
  it during scrolling or near-edge hover, then fade it without shifting content.

- Show the recorded location of HTTP checks. Where enabled, choose Auto or pin a
  primary region and compare additional locations in one history view.

- Widgets can show machine specs (#202): an off-by-default Machine specs option
  adds the OS family, CPU architecture, cores, total memory and total disk from
  the latest report, and `/widget/{id}/data` carries them as `specs`. Kernel,
  uptime and host name stay private. Needs the downbad-infra specs change.

- Embed a live system stats widget for one server on any website (#202). In
  Infrastructure, choose Embed to pick readings, a time range and the sites
  allowed to show it, preview it and copy the iframe code. Only `/widget/<id>`
  may be framed, and only by those sites; every other page still refuses. The
  widget shows no host name, IP or API key. Needs downbad-infra#211 deployed.

- Record the managed probe selection and opt-in Delhi customer beta plans.

- Document the private intrusion detection pilot and its review criteria. No new
  collection, permissions or notifications.

- Members is a full dashboard page instead of a narrow dialog. Members &
  invitations in the sidebar opens it and stays highlighted while you are there,
  Workspace & account links to it, and it has one Members heading with Invite
  beside it, then People, Invitations and History. Every action and role rule is
  unchanged. Role choices show as normal radio buttons.
- Crisper history bars in the light theme: solid gold blocks on paper instead of
  pale yellow with an outline, with empty cells still visible. Monitors drops
  its mostly empty Status column; a check that is down, slow or overdue shows
  its status above the latest reading. The demo banner takes two lines on
  phones, and the light sign-in panel's grid is quieter.
- Every public page shares the home header: docs, changelog and the missing-page
  screen now have radar, docs and changelog links, the theme switch and sign in.
  The docs index groups its guides into Start and Automate, includes Work as a
  team and fits in a few lines on phones. Sign-in names the form once and starts
  at the top on phones. At 320px with 200% text, port numbers in the docs stay
  whole and nothing scrolls sideways.
- One rule per idea across the dashboard. Infrastructure, Alerts and Status
  Pages show a status word only when something is wrong (Down, High usage,
  Paused), as Monitors does; alert rules pause and resume. Table headers are in
  sentence case, every date reads like "30 Dec 2026" and every exact time like
  "30 Dec 2026, 14:54:03 UTC", the demo banner is the only demo notice, and
  Infrastructure has one yellow button. Times: UTC / Local under Workspace &
  account shows every date and exact time in your own time zone instead, and the
  choice is remembered. Missing pages say the error code in their sentence.
- Clicking a Monitors row's check time shows the exact time again instead of
  opening the check. radar's scope no longer covers its counts on phones, the
  agent line in Infrastructure keeps "Last agent report" on one line, and the
  public changelog describes the 30 Dec look.
- Members & invitations now has its own sidebar entry, and the public changelog
  explains that existing workspaces already belong to your own organization.
- Easier reading on the home page: body text is larger, the headline fits on two
  lines on wider screens, and section headings drop their trailing dot and
  label. radar shows Live beside its counts instead of above its heading.
- Work as a team. Members & invitations in the sidebar (also under Workspace &
  account) lists who is in your organization with their role, and owners and
  admins invite people by email, resend or revoke invitations, choose a member's
  projects, change roles and remove people. Removing someone ends their sessions
  and keys for those projects; monitors and history stay. Invitation links open
  a review page that shows the organization, inviter and role before anything is
  shared, and keep working through sign-in. The workspace switcher groups
  projects by organization, and the docs have a new Work as a team guide.
- Signal colors mean one thing everywhere: yellow is healthy, purple needs
  attention and coral is down, on status pills too. Monitors shows a status word
  only when a check is not healthy, and the whole row opens the check. Missing
  radar uptime is left blank.
- The radar scope sweeps like a real one: a single beam with a fading trail,
  round pings that ripple as it passes, and each check's latest reading, or
  "down", rising in its signal color.
- A calmer cartridge palette: the dark theme is a deep plum-tinted night instead
  of black and grey, the light theme is warm paper with plum ink, and the page
  dots fade to a quiet whisper. The loader is now a small pixel heartbeat.
- Monitors opens with the check that needs attention first: what is down, then
  slow, then overdue, with its latest evidence and a link to inspect it. Filter
  the list by status, and see each check's probe region and column names on
  wider screens.
- radar's scope now turns around its centre. Each monitor sits on its own
  bearing, nearer the centre when it answers faster, and flashes as the beam
  passes. Hover a square for its name and latest response time.
- Missing pages and radar monitors get a proper page with site links and the
  sign-in error tiles, in both themes, instead of unstyled text.
- Map each area to its test file and show a filtered test run that proves the
  test ran. The architecture check names untracked files and reviews every
  commit on an unpushed branch.
- Print advisory lab budgets from the route benchmark so a loading change is
  checked against the numbers adopted in the performance review.
- Keep large workspaces responsive: switching servers no longer reloads every
  server, and status pages with many services skip drawing rows that are off
  screen. Server switches stay at 50 ms with 100 servers on a slowed phone CPU.
- Give links to the home page, radar, docs and changelog a description and a
  preview image. Customers' status pages get a description but no pninefive
  artwork.
- Put every Light grey on one warm hue, keeping each shade's lightness so
  contrast is unchanged. Graphite has a pure black background and untinted
  greys. Mobile pages no longer resize when the browser toolbar moves, headings
  balance their lines, short animations run at 25 fps or more and the Monitors
  summary names how many checks are down.
- Explain Linux signed automatic worker updates, GitHub transfer limits and
  local updates-on/updates-off controls. Keep existing installations opted out
  until the supervisor is upgraded and updates are explicitly enabled.

- Keep Linux ongoing service controls separate from foreground trial
  instructions: pause persists, resume starts the service, and removal disables
  it. Avoid suggesting Ctrl+C stops a background service.

- Add explicit Linux x64/ARM64 target selection to Delhi enrollment, SSH pairing
  instructions and Linux local controls. Explain explicitly approved systemd
  user services and manual Linux updates; reviewed source builds stay separate
  from signed public downloads.

- Make repeat visits nearly free. Every script and stylesheet now has a content
  hash in its name, so browsers keep it instead of downloading 60–97 KB again on
  each visit; a repeat visit on a slow phone paints three to four times sooner.
  A tab left open across a release reloads once to pick up the new files instead
  of showing an error.
- Load pages faster. Each page now lists every script it needs up front, so the
  browser fetches them together instead of discovering them one round trip at a
  time. The edge shares the public radar snapshot for five seconds instead of
  sending every visitor's poll to the API.
- Open dashboard sections sooner. The section you land on loads alongside the
  session check and the others load in the background, so switching is instant.
  On slow or data-saving connections the others load only when opened. Panels
  reading the same list share one request, polling backs off while the API is
  failing, server lists refresh every 10 seconds instead of every 5, and charts
  redraw only when their readings change.
- Start the dashboard's session check together with its scripts instead of after
  them, saving about one round trip on every dashboard load.
- Give the public site its own folder, `src/landing/`, with the radar, docs and
  changelog. Group scripts into `rehearse/`, `bench/` and `release/`, keep test
  inputs in `tests/fixtures/` and keep images beside the page that uses them.
  Routes and asset URLs are unchanged.

- Keep the mobile workspace menu open when you dismiss a dialog. Escape returns
  focus to the button that opened it. Press Escape again to close the menu.
- When a repository changes while you navigate back through GitHub setup, ask
  for a fresh review. Explain which checks keep running after disconnect.
- Keep dashboard navigation in one transition model and track stale snapshots
  separately from empty results. Check module boundaries before pushing.

- Organize screens under landing, login, dashboard and guard-mode, with reusable
  components and small UI controls separate from domain logic. Consolidate CSS,
  monitoring helpers and related test files while retaining existing routes and
  all regression cases. Require pinned Prettier formatting in CI and the local
  pre-push hook, and run typecheck/build once per test invocation.

- Remove saved review screenshots and completed delivery archives. Keep three
  current references under `ai/`, retain the compact source layout, and define
  TypeScript, explicit state, functional code and Tailwind-first rules. Clear
  stale generated build output and use a `.js` renderer bundle instead of
  `.mjs`.

- The homepage now has three setup cards. Open the dashboard even before the
  page finishes loading or switch to AI assistant to copy a prompt. The
  [manual PC guide](https://pninefive.xyz/docs#manual-setup) remains available.

- The Delhi guide keeps its illustrated skyline and timing tools. Invited hosts
  can skip the test and open their private invite directly on the Windows PC.
  Installer guidance now matches agent v1.6.1 and CLI v1.1.6.

- Choose the target before setup. See server reports and uptime checks
  separately, with clearer timing, location and visibility.
- Edit existing alerts without re-enabling a paused rule. Review recipients and
  server scope before saving.
- Find open incidents faster, see how much history a service has and distinguish
  examples from measured radar readings.
- Return to GitHub setup with Back. Keep or discard a status draft explicitly.
  Review browser access and API keys separately.

- GitHub setup now animates the active step and shows the first reading
  automatically. Returning to the tab checks immediately. Reduced motion keeps
  the stripes still.

- GitHub import suggests the production URL and adds the health path. Edit the
  suggestion or choose between domains without connecting Vercel.

- Open GitHub import to signed-in workspace members. Verify the reviewed Next.js
  health route at the permanent URL without Vercel tokens, environment changes
  or deployment reporting.

- Keep GitHub setup progress live during Vercel deployment and late production
  events, including while manual verification is available.

- Show actual GitHub setup milestones. Direct imports skip pull request stages.
  Pauses, failures and the first reading have separate labels.

- Add the GitHub import pilot with repository search, per-service setup, PR
  review, resumable progress and the first production reading.

- Show fresh traffic for configured network interfaces and separate unavailable
  readings from idle links. Clarify Windows browser ownership and reduce
  requests on radar, status and Monitors.

- Restore the pninefive wordmark in the top-left corner of the sign-in and
  create-account screens. It links back to the homepage by click, tap or
  keyboard.

- Skip documentation and test deployments before requesting a production build.
  Check production before manual retries and test deployment decisions on every
  PR.

- Default New Delhi invites to a 24-hour trial. God Mode can skip the trial or
  offer ongoing hosting. With host consent, a Windows service runs after
  restarts and checks for signed updates.

- Publish [pilot status](https://status.pninefive.xyz/) and record the radar,
  regional probe, API and email cutovers. Keep existing status links available.

- Show the measured address on first-party radar details. Isolate the public
  status hostname from dashboard sessions, customer routes and analytics.

- Guide invited Windows hosts from a one-time link through local file
  verification, automatic pairing and the first reading. God Mode now shows
  trial status and controls.

- Skip the setup prompt on old-key sign-in once the account has a pninefive.xyz
  passkey. You can still add a backup manually.

- Add a separate
  [invitation and activity page](https://github.com/shady-labs/downbad-interface/blob/3523336eccf44749a97f50af3851f5d59fc289d8/docs/delhi-pilot.md)
  for a private New Delhi trial. Invited hosts can review costs and privacy,
  approve a specific PC, set hours, pause, revoke or delete. The public guide
  still works without pairing.

- Use the full-width [Delhi field guide](https://pninefive.xyz/delhi) on desktop
  or phone. Pick your OS, try sample data or paste three timings for a local
  block chart and a private summary. Printing includes both commands and leaves
  out your results.

- Explain when the browser returns no new passkey, even after device approval.
  Keep the session open for retry.

- Document the
  [New Delhi community probe pilot](https://github.com/shady-labs/downbad-interface/issues/132).
  The guide still runs only manual checks.

- Shorten sign-in help and remove unavailable sign-in buttons. Retry a cancelled
  save without signing out, recognize an existing key and request fresh
  verification when needed. Keep the current session on cancellation.

- Find old passkeys under **Can’t use your passkey?**. The primary action always
  signs in here. God Mode → Users shows verified migration progress and the last
  old-key sign-in since tracking began.

- Document the
  [technical rebrand plan](https://github.com/shady-labs/downbad-interface/issues/125),
  starting with checks for the public pninefive domain. Existing URLs and
  installation commands remain unchanged.

- Save a pninefive.xyz passkey after signing in with your old one. Keep both
  credentials and finish later from your account settings.

- Count visits to public product pages with Vercel Web Analytics. Exclude
  private flows and customer status pages, and remove query strings and
  fragments from page URLs.

- Offer a passkey window when the browser declines the direct sign-in prompt.
  Keep the user on pninefive.xyz with the same account and workspace.

- [Agent v1.5.2](https://pninefive.xyz/source/agent/releases/tag/v1.5.2) and CLI
  v1.1.4 start new approvals on [pninefive.xyz](https://pninefive.xyz). Existing
  installations keep their names, history and credentials. See the
  [compatibility plan](https://github.com/shady-labs/downbad-interface/blob/3523336eccf44749a97f50af3851f5d59fc289d8/docs/compatibility.md).

- Check Windows enrollment against the signed release manifest on every
  installer update.

- Use [pninefive.xyz](https://pninefive.xyz) for pages, setup prompts, guides,
  REST, MCP and the two fixed CLI installer paths. Keep the pilot router online
  for related-origin sign-in and earlier clients. Share
  [gateway history](https://pninefive.xyz/radar/pninefive) and use the pninefive
  favicon. Old bookmarks and the original radar feed ID still work.

- Use the three-colour arcade wordmark in both themes and replace the collapsed
  sidebar initials with `p[95]`.

- Use pninefive on the landing page, radar, sign-in screens, dashboard, public
  status pages and assistant guides.
  [Epic #116](https://github.com/shady-labs/downbad-interface/issues/116).

- See DNS, TCP, TLS and time to first byte under HTTP timings and in the latest
  checks copied for AI when the probe recorded them.
- Infrastructure explains delayed reports and incomplete collectors. Missing
  network readings leave gaps. Short intervals show seconds and monitor
  deployment markers use UTC.
- Monitor this PC guides you to Install manually. Phone dashboards reclaim the
  sidebar space, and controls and tooltips wrap at enlarged text sizes.
- radar reserves room for results during loading. Range changes reuse localized
  date formats and unchanged charts skip repeat work during refresh.

- GitHub CI runs on every PR. Vercel automatically deploys `master` to
  production and limits branch previews to `preview/*`.

- Landing page redesign in the sign-in window's style: heavy mono heading with
  offset shadows, a purple rule beside the intro, scanlines, a short spec strip
  and tighter feature tiles. The FAQ is gone, header and footer links are
  lowercase, and the theme toggle is an icon. The logo mark is removed
  everywhere; the wordmark ends in a small cursor block, and the collapsed
  dashboard rail shows `db`.

- Codebase overhaul, part 1: the Express server, build and release check are now
  TypeScript under `src/server` and `scripts`. Node 24 runs them directly. The
  21 unit test files are merged into 6 strict TypeScript files (87 tests). The
  unused Playwright rehearsal scripts and email-art exporter are removed. No
  visible change.
- Codebase overhaul, part 2: UI files are grouped by feature (`src/ui/entries`,
  `pages/home`, `pages/radar`, and
  `workspace/{monitors,infrastructure,alerts,status-pages,integrations,account,connect,demo,diagnostics}`),
  with consistent file names and explicit import extensions. No visible change.
- Codebase overhaul, part 3: stricter types (`noUncheckedIndexedAccess`, so list
  and map lookups are checked) and 99 CSS rules for 31 unused classes removed.
  No visible change.
- Codebase overhaul, part 4: Tailwind v4 utilities are available in JSX, themed
  with the Light and Graphite tokens, with no preflight or default palette. No
  visible change.
- Codebase overhaul, part 5: about 135 single-use classes across the home,
  radar, sign-in, connect, dashboard rail, monitors, infrastructure, alerts,
  status pages, developer tools and admin screens now use Tailwind utilities,
  leaving roughly 600 fewer lines of CSS. Shared primitives, tokens, SVG,
  animation and contextual rules stay in CSS. No visible change.

- Rebuild the sign-in Tetris so every piece moves and rotates cell by cell on
  the grid, carries its status code inside one block from spawn to landing,
  shows a landing ghost, fades behind the headline and uses fixed colours per
  code.

- Redesign account entry with sign-in first, icon-only theme switching, quieter
  recovery/demo links and reserved Google/GitHub options. Contain app scrolling
  inside panels and add a left-side console grid with pausable, decorative
  falling error codes.

- Add an explicit Monitor this PC task with a user-led Infrastructure handoff,
  private Windows enrollment and separate service/first-report verification.
  Prioritize existing-product UX ahead of security expansion in the roadmap.

- Keep server selection, email forms, diagnostic actions and connected client
  controls inside narrow cards at 200% text. Explain how often a new uptime
  check runs when switching workspaces.

- Keep setup on the intended host, preserve explicit ports and paths, show one
  duplicate review and distinguish retries, outage decisions and reporting gaps.
- Focus the new alert receipt, verify workspace and recipient before email
  consent and support stopping alerts from one workspace. Preserve posting
  drafts and review current history before publishing.
- Simplify onboarding, public history, quick actions and assistant setup.
  Clarify access duration, last successful calls, rejected proposals and stale
  admin data. Track
  [agent v1.5.1](https://github.com/shady-labs/downbad-agent/releases/tag/v1.5.1).

- New website and port checks created from Infrastructure inherit the server
  name. Linking an existing monitor keeps its name.

- Platform administrators can search reports, filter findings and open
  individual screenshots from the Reports tab. Each request checks access.

- Device uptime uses existing agent reports automatically. Choose Website uptime
  for a public URL or Port uptime for a TCP service. Only port checks suggest
  the outgoing IP. Existing monitors stay unchanged.

- Choose server health, uptime or both before picking a machine. Track first
  report, link and check independently.
- Add checks on a dedicated page or from a specific server. Review matching
  endpoints and existing connections, edit in place and preserve the selected
  resource through navigation.
- Review scoped rules before creating alerts. Confirm test recipients, inspect
  delivery and replace a rule with explicit recovery guidance.
- Preview public history before publishing. Keep incident drafts separate in the
  open workspace and distinguish measured uptime from incident impact.
- Keep the assistant client through setup, review proposed changes by name,
  label passkeys and open the selected resource from admin. See the
  [44 audit checks](https://github.com/shady-labs/downbad-interface/blob/3523336eccf44749a97f50af3851f5d59fc289d8/docs/ux-review).

- Bookmark monitor details and compare recent checks with linked servers.
  Preview a new incident or update in **Post status**, then return to the
  timeline. Automatic incidents stay read-only.

- Select one verified HTTP check location and explain slow responses in details
  and Copy for AI. See
  [HTTP locations](https://github.com/shady-labs/downbad-infra/issues/125).

- On opening, reopening or pushing to a PR, warn when the handoff, README or
  changelog lacks an update.

- Add a shared PR handoff for ongoing work, pending checks and decisions across
  repos.

- Link the team briefing to the live delivery board and flag the pending India
  probe decision.

- Provide stable logo and pixel bot artwork for transactional emails,
  independent of web bundle hashes.

- Use Create alert for email and webhooks, add first-alert shortcuts and support
  verified email in God Mode.

- Set up optional email alerts from the first report or Alerts. Verify
  recipients, choose individual or workspace-wide sources, tune thresholds, test
  a rule and review delivery attempts. Try the isolated demo without sending
  mail.

- Use signed agent v1.5.0 downloads for all six desktop and server targets.
  Review a suggested public endpoint in the browser or enter it there if Windows
  elevation cleared the suggestion.

- Cover assistant outage and retry by keyboard during the onboarding regression
  checks.

- Choose Both during enrollment to link a private uptime check automatically
  after the first server report. Reuse a compatible check without changing its
  schedule. The existing-server shortcut works without a reinstall.

- Choose a website, server, cloud VM, Docker host or assistant from Add
  monitoring. Resume enrollment through sign-up or sign-in and verify the first
  host report.
- Link existing monitors and servers privately. Compare uptime failures with
  nearby host readings and keep each resource independent.

- Manage signed stable agent updates per machine. Enable existing installations
  with a verified command, inspect outcomes, schedule a daily UTC window, pin a
  release or switch to manual.
- Preserve the optional agent version and installation type when forwarding
  machine reports. Existing reporters remain compatible.

- Pin verified agent v1.4.0 downloads for Windows, macOS and Linux. Check the
  legacy Linux enrollment helper against the signed installer from the same
  release.
- Start with a website, machine or status page. Add a backup passkey and review
  assistant access separately.
- Keep server removal tied to one machine and require confirmation before
  replacing a monitor target.
- Show actual coverage, overdue checks, first reports, delivery outcomes and
  incomplete inventories. Separate incident impact from progress.
- Simplify mobile navigation, setup, history, administration and integrations.
  Keep the dotted background and lowercase radar label.
- Cancel late gateway response bodies after browser navigation.

- Use signed v1.3.0 agent downloads for browser verification. Keep SSH and
  Windows fallback codes private.

- Add /connect for machine approval and progress. AI & Integrations keeps
  optional MCP access separate.

- The native agent requests the default browser during enrollment. Keep the
  private terminal open for the code, progress and retry guidance.

- Assistants should offer native Approve and Decline choices when supported and
  ask in chat otherwise. Users still handle OS and browser approvals.

- Use agent v1.2.0 for native browser enrollment on Windows, macOS and Linux.
  Windows no longer needs a downloaded PowerShell script. Linux retains Docker.

- Enable the setup buttons once they can respond to the first click.

- Connect a Windows, macOS or Linux machine from a short prompt. Approve once in
  your browser and let the helper install and confirm the first report without
  MCP.

- Add **Monitor this PC** to Set up with AI. The Windows guide explains browser
  permission, private PowerShell enrollment and how to verify the first report.

- Fix clipped navigation labels and wrapped menus in the collapsed desktop
  sidebar. Use the new toggle by the logo to switch between icons and full
  labels.

- Show a yellow count for pending assistant proposals in the workspace sidebar.
  Choose Approvals to review them directly.

- Add workspace consent, connected clients and revocation for separate CLI and
  MCP sessions. Review assistant activity and individual proposals in
  Developers.
- Check signed CLI availability, provide OS-specific commands and keep the HTML
  and Markdown setup guides aligned. Forward workspace assertions and
  correlation IDs for bearer clients without session cookies.

- Clear dashboard access and pending controls on workspace changes, revoked
  sessions and admin exit. Refresh developer tests when keys change across tabs.

- Summarize sprint progress by epic and expand individual tasks on request or
  when they need attention.

- Document
  [sprint delivery](https://github.com/shady-labs/downbad-interface/blob/3523336eccf44749a97f50af3851f5d59fc289d8/AGENTS.md#sprint-delivery)
  with cross-repository epics, dependencies and verification before closing
  issues.

- Document the
  [naming overlap and product differences](ai/roadmap.md#product-name-and-differentiation)
  for launch planning.

- Restore GitHub Actions checks on pull requests and master.

- Publish the [proposed roadmap](ai/roadmap.md#proposed-roadmap) for Sprints
  4.4–9.5 with release checks and
  [team discussion questions](ai/roadmap.md#questions-for-the-team).

- Add Developers, CLI and MCP setup, Markdown guides, agent prompt examples,
  redacted diagnostics and deployment markers with before/after latency.

- Show a pixel bot on slow page and panel loads in Light and Graphite. Reduced
  motion keeps it still.

- Share lightweight stack inspection across charts. Add monitor percentiles,
  tiered infrastructure history, separate network directions, persistent
  Infrastructure style and public uptime windows with automatic refresh.

- Default to Live and show range-specific historical graphs with interval
  coverage and hover, touch and keyboard inspection.

- Drive the homepage hero with the live gateway. Show check ages and due times,
  animate new readings and cancel abandoned radar requests.

- Show whether a monitor is private, on the status page, on public radar or on
  both. Share theme loading and polling, split app styles and type-check the
  demo.

- Document React component placement, typed requests, theme conventions and the
  API boundary in AGENTS.md alongside the shared branch, verification and
  release workflow.

- Add live checks to the homepage, /radar and individual service histories with
  check counts, latency and observed uptime. Lowercase down bad throughout the
  UI and documentation.

- Windows setup installs **down bad Agent** as a service that starts at boot and
  runs after sign-out. The setup and docs explain administrator consent, what
  the agent reports and where operators can inspect, stop or remove it. Linux
  keeps its Docker setup.

## Health colors

- Yellow means normal, purple means warning and coral marks critical readings.
  The newest stack keeps its color in both themes. Critical readings have a
  subtle glow.
- Blocks and Line share CPU, RAM and disk thresholds of 70% and 90%. Throughput
  is neutral. Monitor and public charts reflect check outcomes.

## Shared block graphs · PR #9

- Infrastructure defaults to 24 samples with a yellow newest stack, purple CPU
  and disk history and yellow memory and network history. Time filters remain
  below the graphs.
- Monitor results, public uptime, homepage previews and sign-in artwork share
  the same block design. Warning colors distinguish failures.

## Infrastructure graphs · PR #8

- The default graph now packs ten-row stacks edge to edge, even with few
  reports. Neutral history and a yellow latest reading replace solid purple
  bars. Reduced motion disables the drop effect.

## Public status pages

- See the current UTC snapshot, operational counts and active incidents before
  the service list. Paused monitors prevent an all-clear.
- Select a title to share an incident. Read the newest update first and expand
  past timelines on demand.

## Infrastructure charts · PR #6

- Infrastructure now shows one solid bar per report. Bars and lines stay still
  between reports. Choose a one-, five- or ten-minute window ending at the
  latest sample.
- The visible console checks for reports every five seconds. The agent reporting
  interval stays at 30 seconds by default.

## Earlier releases

### Infrastructure

- Choose Windows, macOS or Linux in Add server for the matching install command.
  Server telemetry identifies the reporting OS.
- Switch servers with keyboard-accessible tabs, inspect resource charts and
  expand Docker or private checks.

### Workspace

- Shared inputs, keyboard-accessible dropdowns and collapsible workspace tools
  simplify navigation.
- Purple telemetry accents carry through cards, tables, section headings and
  incident panels in Light and Graphite.

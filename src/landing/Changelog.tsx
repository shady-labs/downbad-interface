export function Changelog() {
  return (
    <>
      <p>{'What’s new in pninefive'}</p>
      <section>
        <h2>2 Jan 2027 · Clearer pages and controls</h2>
        <p>
          Each page has one main action, with secondary and quieter actions
          beside it. Cards and buttons drop their outlines for a small pixel
          shadow, and the current tab, filter or range is marked in teal. Choose
          Night, System or Light from your profile menu at the bottom of the
          sidebar.
        </p>
        <p>
          Status history turns coral only when most checks in an interval
          failed; a few failures show purple. Scheduled jobs show when a missed
          heartbeat became overdue.
        </p>
      </section>
      <section>
        <h2>1 Jan 2027 · Sign in with your email</h2>
        <p>
          Enter your email on either sign-in tab and choose Email me a link. The
          link works once for 15 minutes: a new address creates an account, one
          you have added signs you in. There is still no password. Add or change
          your address under Settings → Account → Sign-in methods; the last way
          to sign in can’t be removed. Administrator access still needs a
          passkey. <a href="/docs#account">Set up your workspace</a>.
        </p>
      </section>
      <section>
        <h2>31 Dec 2026 · Show server stats on your website</h2>
        <p>
          Embed a live widget with one server’s CPU, memory, disk or network
          readings on your own site. In Infrastructure, select the server,
          choose Embed and pick the readings, time range and the sites allowed
          to show it, then paste the code. The widget never shows the host name
          or IP address, and turning it off stops it everywhere. Tick Machine
          specs to add the OS, CPU type, cores, memory and disk.{' '}
          <a href="/docs#widgets">Show server stats on your website</a>.
        </p>
      </section>
      <section>
        <h2>30 Dec 2026 · Work as a team</h2>
        <p>
          Invite teammates to your organization. Open Members &amp; invitations
          in the sidebar, choose Invite, enter their email and pick Admin or
          Member. Members open only the projects you choose. Each link works
          once, expires in 7 days and shares nothing until they sign in and
          accept.
        </p>
        <p>
          Existing workspaces already belong to your own organization, with you
          as owner, so there is nothing to claim. Owners change roles; owners
          and admins choose a member’s projects and see recent history. Removing
          someone ends their sessions and keys there; monitors and history stay.{' '}
          <a href="/docs#teams">Work as a team</a>.
        </p>
      </section>
      <section>
        <h2>30 Dec 2026 · A calmer look</h2>
        <p>
          Graphite is now a deep plum night instead of black and grey, and Light
          is warm paper with plum ink. The page dots fade to a whisper, and the
          loader is a small pixel heartbeat. Your theme choice is kept.
        </p>
        <p>
          Each signal colour means one thing everywhere: yellow is healthy,
          purple needs attention and coral is down. Monitors shows a status word
          only when a check is not healthy, and clicking anywhere on a row opens
          the check.
        </p>
        <p>
          The <a href="/radar">radar</a> scope sweeps with a single beam. Each
          ping ripples as the beam passes and its latest reading rises in its
          signal colour. The home page has larger text and a two-line headline.
        </p>
      </section>
      <section>
        <h2>29 Dec 2026 · Monitoring and setup</h2>
        <p>
          Review the endpoint and scope before saving. GitHub import shows the
          production URL and updates progress automatically. No Vercel token is
          needed.
        </p>
        <p>
          Server owners can see the latest metrics above linked checks. Paused
          alert rules stay paused during edits.
        </p>
      </section>
      <details>
        <summary>Monitoring changes · 29 Dec 2026</summary>
        <section>
          <h2>See traffic by network interface</h2>
          <p>
            Choose up to eight adapters on your server. Open Network interfaces
            in Infrastructure to see traffic in each direction. Add a known link
            speed to see how much you’re using. Adapter names stay on your
            machine. <a href="/docs#network-interfaces">Set up an interface</a>.
          </p>
        </section>

        <section>
          <h2>See what radar checks</h2>
          <p>
            Open a pninefive monitor on <a href="/radar">radar</a> to see the
            address being checked. Each address has its own history.
          </p>
        </section>
      </details>
      <section>
        <h2>27 Dec 2026 · Moving to pninefive.xyz</h2>
        <p>
          Returning users can use their original passkey under Can’t use your
          passkey? Save a new passkey if prompted. Existing agents keep
          reporting.
        </p>
        <details>
          <summary>Earlier sign-in and release notes</summary>
          <section>
            <h2>Sign in directly on pninefive.xyz</h2>
            <p>
              Once you save a pninefive.xyz passkey, signing in with your old
              key skips setup on every device. You can still add another key
              under Workspace &amp; account → Passkeys.
            </p>
          </section>
          <section>
            <h2>New sign-ins open pninefive.xyz</h2>
            <p>
              Agent v1.5.2 and CLI v1.1.4 use the new address. Existing agents
              keep reporting without another setup. Your CLI commands and saved
              connections still work.{' '}
              <a href="/docs#servers">See setup instructions</a>.
            </p>
          </section>
          <section>
            <h2>down bad is now pninefive</h2>
            <p>
              Our new home is <a href="/">pninefive.xyz</a>. Your monitors,
              alerts and installed agents keep working. You can still use your
              existing passkey on the original sign-in page.
            </p>
          </section>
        </details>
      </section>
      <details>
        <summary>Previous releases</summary>
        <section>
          <h2>Check the right service</h2>
          <p>
            New checks use your server name. You can rename one later in
            Monitors. Review a matching endpoint before linking, keep your
            custom port when switching protocols and see retry progress
            separately from downtime.
          </p>
          <p>
            Alert tests now have a delivery receipt. Recipients can review the
            workspace before verifying and stop its alerts from an email.
            Publishing a status page asks for a fresh review if its content
            changed.
          </p>
        </section>
        <section>
          <h2>Add uptime from a server</h2>
          <p>
            Device uptime uses agent reports automatically. To monitor a public
            service, choose{' '}
            <a href="/app#infrastructure?uptime=1">Add uptime check</a>, then
            Website uptime for a URL or Port uptime for a TCP service. Existing
            monitors stay unchanged.
          </p>
        </section>
        <section>
          <h2>Keep monitoring and access decisions separate</h2>
          <p>
            From a server, choose{' '}
            <a href="/app#infrastructure?uptime=1">Add uptime check</a> to
            create or review a link. For assistant read access, follow the{' '}
            <a href="/app#developers?mcp">client setup</a>. Manage script
            credentials separately under{' '}
            <a href="/app#developers?api">API keys</a>.
          </p>
        </section>
        <section>
          <h2>Send the right alerts to your inbox</h2>
          <p>
            Where email is configured, choose one server or monitor, verify
            recipients and tune what triggers an alert. Test deliveries from
            Alerts or <a href="/demo#alerts">try a simulation</a>.{' '}
            <a href="/docs#alerts">Read the guide →</a>
          </p>
        </section>
        <section>
          <h2>Review the endpoint your assistant picked</h2>
          <p>
            Agent v1.5.0 can prefill a public URL or TCP endpoint for your
            approval on Windows, macOS and Linux. Check the host, workspace and
            endpoint, then choose Connect &amp; monitor. Already reporting? Use
            Add uptime check on your existing server.{' '}
            <a href="/docs#servers">See setup instructions →</a>
          </p>
        </section>
        <section>
          <h2>One approval for server health and uptime</h2>
          <p>
            Choose Server + public check during enrollment and review the
            endpoint. Connect &amp; monitor links a private uptime check
            automatically once the server reports. Already connected? Use Add
            uptime check on your server.{' '}
            <a href="/docs#servers">How it works →</a>
          </p>
        </section>
        <section>
          <h2>See uptime and server health together</h2>
          <p>
            Choose Add monitoring to start with a website, a server, a cloud VM
            or Docker. New here? Create your account from the approval page and
            return to the same request. Once the server reports, link an uptime
            check to compare failures with recent CPU and memory readings.{' '}
            <a href="/docs#servers">Connect a server →</a>
          </p>
        </section>
        <section>
          <h2>Manage agent updates</h2>
          <p>
            Agent v1.4.0 · New machines install signed stable updates
            automatically. For older machines, run one verified command from
            Infrastructure → Agent updates. Review the running version, schedule
            updates or switch to manual.{' '}
            <a href="/docs#servers">See update options →</a>
          </p>
        </section>
        <section>
          <h2>Updated machine downloads</h2>
          <p>
            Agent v1.3.2 · Windows, macOS and Linux downloads now use Go 1.27.5.
            Existing machines keep their installed version.{' '}
            <a href="/docs#servers">Review setup →</a>
          </p>
        </section>
        <section>
          <h2>Workspace setup and backup access</h2>
          <p>Dec 26, 2026 · Dashboard · Optional</p>
          <p>
            Start with a website, machine or status page. Add a backup passkey
            under Workspace &amp; account before replacing your device.{' '}
            <a href="/docs#account">See setup steps →</a>
          </p>
        </section>
        <section>
          <h2>Check machine setup progress</h2>
          <p>
            Agent v1.3.1 · New installs include clearer Windows errors and retry
            temporary connection failures. Existing agents stay on their
            installed version.
          </p>
          <p>
            Incomplete Docker and private checks now show gaps in coverage.{' '}
            <a href="/docs#servers">Review machine setup →</a>
          </p>
        </section>
        <section>
          <h2>Connect a machine</h2>
          <p>
            Dec 26, 2026 · Agent v1.3.0 · Existing installs need no changes.{' '}
            <a href="/docs#servers">Machine guide →</a>
          </p>
          <p>
            Review the machine and workspace in your browser. Compatible desktop
            installers can verify locally. Use a private code on remote hosts.
            After the first report, open Infrastructure or connect an AI
            assistant separately.
          </p>
        </section>
        <section>
          <h2>Browser connections</h2>
          <p>
            Connect the latest CLI or a local MCP client to one workspace.
            Review permissions, revoke connections and inspect assistant
            activity from <a href="/app#developers">Integrations</a>. API &amp;
            CLI → CLI checks installer availability for your platform.
          </p>
        </section>
        <section>
          <h2>Assistant setup</h2>
          <p>
            Connect a coding assistant with scoped read access, manage
            monitoring from the CLI and compare deployments with checks. Try the{' '}
            <a href="/#ai">interactive example</a> or open{' '}
            <a href="/app#developers">Integrations</a>.
          </p>
        </section>
        <section>
          <h2>Monitor analytics and server history</h2>
          <p>
            Inspect individual stacks across down bad. Monitor details include
            P95 and P99 latency. Infrastructure separates incoming and outgoing
            traffic and stores numeric trends for up to 90 days. Public status
            pages refresh in place and support four uptime windows.
          </p>
        </section>
        <section>
          <h2>radar history</h2>
          <p>
            Start with the latest 24 checks or switch to hourly, six-hour and
            daily history. Inspect a stack for latency, uptime and check count.
          </p>
        </section>
        <section>
          <h2>Live gateway</h2>
          <p>
            The homepage graph follows the real down bad gateway. The radar page
            shows how old each reading is and when the next check is due.
          </p>
        </section>
        <section>
          <h2>Monitor visibility</h2>
          <p>
            Look under each monitor name to see whether it is private, on the
            status page, on public radar or on both.
          </p>
        </section>
        <section>
          <h2>down bad radar</h2>
          <p>
            Follow ten live endpoints on <a href="/radar">radar</a>. Compare
            uptime across four time windows, then open a service to see the last
            24 checks and recent outages.
          </p>
        </section>
        <section>
          <h2>Stacked graphs</h2>
          <p>
            Infrastructure opens with the last 24 samples. Each stack keeps its
            health color. Yellow means normal, purple means warning and coral
            means critical. Network rates stay gray. Monitor history and public
            uptime use the same blocks, with warning colors for interruptions.
          </p>
        </section>
        <section>
          <h2>Public incident timelines</h2>
          <p>
            See active incidents first, share an incident by its title and
            expand past updates. Service charts still show 90 days of uptime in
            UTC.
          </p>
        </section>
        <section>
          <h2>Windows and macOS agents</h2>
          <p>
            Choose your target OS in{' '}
            <a href="/app#infrastructure">Infrastructure</a>. Copy a PowerShell,
            Mac Terminal or Linux shell command. Windows runs a service at boot.
            macOS starts at login. All platforms support private checks. Docker
            inventory is available on Linux and macOS.{' '}
            <a href="/docs#servers">Installation guide ↗</a>
          </p>
        </section>
        <section>
          <h2>{'Explore down bad without signing up'}</h2>
          <p>
            {'Switch themes on the '}
            <a href={'/'}>{'homepage'}</a>
            {' or open the '}
            <a href={'/demo'}>{'interactive demo'}</a>
            {
              '. Simulate an API outage, follow the alert and preview a status page. The demo runs locally in your browser and resets on reload.'
            }
          </p>
        </section>
        <section>
          <h2>{'Docker, private checks and server alerts'}</h2>
          <p>
            {'Open '}
            <a href={'/app#infrastructure'}>{'Infrastructure'}</a>
            {' and choose '}
            <strong>{'Add server'}</strong>
            {
              ' to enable Docker discovery and set up private HTTP, HTTPS or TCP checks. Results appear alongside your resource charts.'
            }
          </p>
          <p>
            {'In '}
            <a href={'/app#alerts'}>{'Alerts'}</a>
            {', choose '}
            <strong>{'All servers'}</strong>
            {
              ' for webhook notifications about high usage, offline servers, failed checks, container problems and recovery.'
            }
          </p>
          <p>
            {'Existing agents keep reporting host metrics. '}
            <a href={'/docs#private'}>{'Install the updated agent'}</a>
            {
              ' to see containers and private checks. Docker discovery requires cron.'
            }
          </p>
        </section>
        <section>
          <h2>{'Install the agent with one command'}</h2>
          <p>
            {'Choose '}
            <strong>{'Add server'}</strong>
            {' in '}
            <a href={'/app#infrastructure'}>{'Infrastructure'}</a>
            {
              ' and paste the command into your Linux terminal. Each install code works once and expires after 15 minutes. '
            }
            <a href={'/docs#servers'}>{'Setup guide →'}</a>
          </p>
        </section>
        <section>
          <h2>{'Linux server monitoring'}</h2>
          <p>
            {'Connect a Linux VPS from '}
            <a href={'/app#infrastructure'}>{'Infrastructure'}</a>
            {
              '. The new agent reports CPU, memory, disk and network activity every 30 seconds. Select a server to inspect its recent history, uptime and kernel version.'
            }
          </p>
          <p>
            {
              'High usage and offline badges help you spot servers that need attention. '
            }
            <a href={'/docs#servers'}>{'Connect your first server →'}</a>
          </p>
        </section>
        <section>
          <h2>{'Faster navigation and uptime charts'}</h2>
          <p>
            {'Use '}
            <kbd>{'⌘ K'}</kbd>
            {' or '}
            <kbd>{'Ctrl K'}</kbd>
            {
              ' for quick actions. Collapse the sidebar on desktop or switch sections from the bottom navigation on mobile. Monitoring now shows recent check traces and public pages include interactive 90-day uptime charts.'
            }
          </p>
        </section>
        <section>
          <h2>{'Standalone status pages'}</h2>
          <p>
            {
              'Publish manual components, incidents and maintenance updates. You can also link monitors to automate status changes. Choose Light or Graphite independently for your workspace and public page. '
            }
            <a href={'/docs#status'}>{'Set up a page →'}</a>
          </p>
        </section>
      </details>
    </>
  );
}

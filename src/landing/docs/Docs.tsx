import agentRelease from '../../shared/agent-release.json' with { type: 'json' };
import { computerPrompt, machinePrompt } from '../../shared/machine.ts';
import { cliCommands } from '../../shared/cli.ts';

export function Documentation() {
  return (
    <>
      <p>
        {
          'Start with a website, a monitored machine, or a public status page. You can set up each one independently.'
        }
      </p>
      <p>
        <a href={'/demo'}>{'Try the demo without an account'}</a>
        {'. Choose '}
        <strong>{'Simulate outage'}</strong>
        {', check Alerts and Status Pages, then choose '}
        <strong>{'Restore API'}</strong>
        {
          '. The demo uses sample data and sends no requests to your endpoints. Reload to reset your changes.'
        }
      </p>
      <p>
        <a href="/radar">pninefive radar</a> shows live public checks from one
        region. The homepage gateway and radar share the same feed. Visible
        pages refresh every ten seconds. Each countdown shows the scheduled
        time. The next worker run can take up to another 30 seconds under normal
        conditions. Select a service to see response times and automatic
        outages. Uptime counts successful and slow checks divided by all
        completed checks in the selected window. Missing history stays blank.
        New monitors need time to build a full history.
      </p>

      <p>
        <strong>Assistant approvals.</strong> Before installing software or
        making changes, your assistant should show what will happen and offer
        Approve and Decline when supported. Otherwise, it asks in chat.
        Declining stops the request. You still handle device permissions and
        browser approvals yourself. A proposal only goes into effect after you
        approve it in pninefive.
      </p>

      <section id={'account'}>
        <h2>{'Set up your workspace'}</h2>
        <p>
          {'Open pninefive, choose '}
          <strong>{'Create account'}</strong>
          {
            ', enter a workspace name and username, and save your passkey. To return, choose '
          }
          <strong>{'Sign in'}</strong>
          {
            ' with that passkey. You can also enter your email under Or use your email on either tab: pninefive sends a one-time link that works for 15 minutes. A new address gets a link to create an account; an address you’ve added signs you in. Continue with GitHub signs in the account that connected it, or creates a new one; connect GitHub to an existing account under Passkeys & email. Choose Workspace & account to switch projects or see who is in your organization. Advanced → Claim a legacy workspace needs the original key to an unclaimed workspace or one you already own.'
          }
        </p>
        <p>
          New passkeys use{' '}
          <a href="https://pninefive.xyz/app?login">pninefive.xyz</a>. Joined
          before the move? Choose{' '}
          <strong>
            Can’t use your passkey? → Use a passkey from the old site
          </strong>{' '}
          and confirm on overline-pilot.vercel.app. If prompted, choose{' '}
          <strong>Save passkey</strong> and wait for{' '}
          <strong>Passkey saved</strong>. Once you’ve saved one, your old key
          signs you in without another setup prompt. If pop-ups are blocked,
          choose “Try my old passkey on this page”.
        </p>
        <p>
          To finish later, open Workspace &amp; account → Passkeys &amp; email →
          Add backup passkey. Choose to verify with your old passkey in a
          separate window, then save a key for pninefive.xyz. Your device or
          password manager stores it. There is no password.
        </p>
        <p>
          Under Passkeys &amp; email → Sign-in email, add an address and open
          the confirmation link to sign in by email when you don’t have a
          passkey. An account that signs in only by email can save its first
          passkey within 15 minutes of signing in. Administrator access always
          needs a passkey.
        </p>
        <p>
          Open Workspace &amp; account → Passkeys &amp; email → Add backup
          passkey. Verify with a current passkey, then save another on a
          separate device or security key. Before replacing a device, test the
          backup in a private window while keeping this session open. Cancelling
          a prompt leaves you signed in. Under Saved passkeys, choose Edit label
          to distinguish devices.
        </p>
        <p>
          {'Press '}
          <kbd>{'⌘ K'}</kbd>
          {' or '}
          <kbd>{'Ctrl K'}</kbd>
          {
            ' to find an action. On mobile, open Menu → Quick actions. Use Account to switch between Light and Graphite.'
          }
        </p>
      </section>
      <section id="teams">
        <h2>Work as a team</h2>
        <p>
          A workspace holds people and projects. Each project has its own
          monitors, servers, alerts, status page, keys and assistant grants.
          Every account starts with its own workspace. You can belong to other
          workspaces by invitation and own up to 5; a workspace holds up to 10
          projects. Use the switcher at the top of the sidebar to move between
          workspaces and projects.
        </p>
        <ul>
          <li>
            <strong>Owner</strong> · full access: every project, people, roles
            and the workspace name. A workspace always keeps at least one owner.
          </li>
          <li>
            <strong>Admin</strong> · full access: every project, new projects,
            invitations, and choosing or removing members.
          </li>
          <li>
            <strong>Member</strong> · only the projects chosen for them.
          </li>
        </ul>
        <h3 id="team-projects">Add a project or workspace</h3>
        <p>
          Owners and admins choose New project in the switcher or under People
          &amp; projects. Every owner and admin opens it right away; members get
          it once someone adds it to their projects. Choose New workspace in the
          switcher for a separate team or client: you become its owner and it
          starts with one project.
        </p>
        <h3 id="team-invite">Invite someone</h3>
        <p>
          Open People &amp; projects in the sidebar, then Invite. Enter their
          email and choose Admin for full access or Member for chosen projects.
          pninefive shows the link once and also emails it when email is
          available. Each link works once and expires in 7 days. Nothing is
          shared until they open it, sign in or create an account, review the
          workspace, inviter and role, and choose{' '}
          <strong>Accept and join</strong>. Anyone holding a live link can
          accept it, so send it only to that person. Resend replaces the link;
          Revoke stops it.
        </p>
        <h3 id="team-members">Change roles and projects</h3>
        <p>
          Owners change roles. Owners and admins choose which projects a member
          opens; taking a project away ends that person’s sessions and revokes
          their keys and assistant grants there. Switching projects reloads the
          dashboard, so nothing from the previous project stays on screen.
        </p>
        <h3 id="team-remove">Remove someone or leave</h3>
        <p>
          Owners remove anyone; admins remove members; anyone can leave. Their
          sessions and keys for that workspace’s projects stop working.
          Monitors, servers, alerts and history stay. Membership never
          subscribes anyone to alert emails: recipients are managed separately
          under Alerts. Only the person who granted an assistant can approve its
          proposals. History under People &amp; projects lists the last 90 days
          of invitations, removals, role, project and name changes for owners
          and admins.
        </p>
      </section>
      <section id="github">
        <h2>Import from GitHub</h2>
        <p>
          Sign in to your workspace and choose{' '}
          <a href="/app#monitors?github">Add monitoring → Import from GitHub</a>
          . Connect your own GitHub account. Choose{' '}
          <strong>Install GitHub App</strong> and select your repositories. Use{' '}
          <strong>Manage GitHub access</strong> to change them later. If your
          organization requires approval, ask an owner, then refresh.
        </p>
        <p>
          Select a repository and service. Review the suggested production URL,
          choose a domain or enter your own. Use a public HTTPS address you
          control. Keep preview links and secrets out. For a private service,
          use <a href="#private">private checks</a>.
        </p>
        <p>
          <strong>Use another endpoint</strong> keeps the repository selected.
          <strong> Leave GitHub setup</strong> opens a standalone monitor. If
          the service changes while you’re away, select it again and review the
          new revision.
        </p>
        <p>
          Check the target, interval, region and alerts. Reuse a matching
          monitor or start a workspace check. For supported Next.js services,{' '}
          <strong>Open setup PR</strong> proposes a health route and tests.
          Review and merge the PR. Your hosting provider deploys it. No Vercel
          settings or tokens are needed.
        </p>
        <p>
          We check the reviewed route after merge. If a proxy strips the setup
          header, use <strong>Verify live endpoint</strong> only after
          confirming the release is live.
        </p>
        <p>
          Setup updates automatically. To return, search Quick actions for
          GitHub and choose <strong>Resume setup</strong> beside the repository.
          A failed first reading means the monitor exists and the check failed.
          Open the monitor for details. No deployment, machine agent, assistant
          grant or public status page is created by import.
        </p>
        <p>
          <strong>Cancel setup</strong> stops that pending job.{' '}
          <strong>Disconnect GitHub</strong> stops your pending imports here.
          Remove repository grants separately in GitHub. Close unmerged PRs or
          revert merged changes through your review process. Existing monitors
          keep their history and continue running until paused or deleted in
          Monitors.
        </p>
        <p>
          If import is unavailable, use{' '}
          <a href="/app#monitors?new=1">New monitor</a> to check an existing
          public endpoint.
        </p>
      </section>
      <section id={'monitors'}>
        <h2>{'Monitor a website or port'}</h2>
        <p>
          {'Go to '}
          <a href={'/app#monitors'}>{'Monitors'}</a>
          {' and choose '}
          <strong>{'New monitor'}</strong> or use <strong>Add website</strong>{' '}
          during setup. Pick the monitor type, specify the URL or host and port,
          then choose a region for web checks. Enter a display name and
          optionally link a server. Expand timing and visibility to customize
          the defaults.
        </p>
        <ul>
          <li>
            <strong>{'HTTP'}</strong>
            {' checks a URL such as '}
            <code>{'https://example.com/'}</code>
            {' or '}
            {/* Break after the scheme and colon, never inside the port, at large text sizes. */}
            <code>
              http://
              <wbr />
              PUBLIC_IP:
              <wbr />
              3000/
            </code>
            {
              '. Use a path that returns a 2xx response to a GET request. A redirect or sign-in challenge counts as a failure.'
            }
          </li>
          <li>
            <strong>{'TCP'}</strong>
            {' checks whether a port accepts a connection. Replace '}
            <code>{'PUBLIC_IP'}</code>
            {' in '}
            <code>
              PUBLIC_IP:
              <wbr />
              3000
            </code>
            {
              ' with your public IP. A domain and a health route are optional. For Docker, use the published host port.'
            }
          </li>
          <li>
            <strong>{'Heartbeat'}</strong>
            {
              ' gives you a private URL. Send a POST to it after each successful job run. A missed heartbeat can trigger an outage.'
            }
          </li>
        </ul>
        <p>
          {
            'The hosted checker requires a publicly reachable destination for HTTP and TCP. For a private VPS, use the outbound '
          }
          <a href={'#servers'}>{'agent'}</a>
          {' to track resource usage and run '}
          <a href={'#private'}>{'private checks'}</a>
          {'.'}
        </p>
        <p>
          {
            'Choose the interval and number of consecutive failures before an alert. Pilot accounts start with up to three monitors and a two-minute minimum interval. Save and open the monitor name to inspect recent checks. The newest check is on the right.'
          }
        </p>
      </section>
      <p>
        Open a monitor by name for uptime, successful and failed checks and
        latency statistics. P95 and P99 show the response times that 95% and 99%
        of measured checks completed within. Choose Live or a historical
        interval up to 90 days.
      </p>
      <p>
        To investigate a slow HTTP check, expand <strong>HTTP timings</strong>{' '}
        on the latest result. DNS, TCP and TLS show individual durations. First
        byte includes the time since the check started, so don’t add those
        numbers together. A missing measurement may be unavailable or
        unnecessary for that request. Older results can lack timing details.
        Under Response history → Details, use{' '}
        <strong>Copy latest checks for AI</strong> to share measurements without
        the monitor name or URL.
      </p>
      <section>
        <h2>Why is my check retrying?</h2>
        <p>
          One failed attempt can leave a monitor pending or operational until it
          reaches the failure threshold. Your agent can still be online. Focus
          or tap the time for UTC. If the dashboard could not refresh, retry to
          see the latest results.
        </p>
      </section>
      <section>
        <h2>Who can see a monitor?</h2>
        <p>
          Check the label under the monitor name. A workspace-only monitor can
          check a public URL. Private checks run inside your network through the
          agent. Published checks can appear on your status page, on radar or on
          both. Only selected pilot checks qualify for radar. Removing one from
          the status page can leave it on radar. Pause it to remove it from
          radar after the feed refreshes.
        </p>
      </section>
      <details>
        <summary>How uptime and history are calculated</summary>
        <p>
          Live shows the latest 24 checks. Choose 24h for hourly averages, 7d
          for six-hour averages, or 30d and 90d for daily averages. These
          windows roll back from the snapshot time. Hover, tap or use arrow keys
          to inspect each interval. The worst result sets its color. Timeouts
          without a latency count toward availability but do not contribute to
          average response time. Blank slots have no data.
        </p>
      </details>
      <section id={'servers'}>
        <h2>Connect a machine</h2>
        <nav aria-label="Machine setup">
          <a href="#local-setup">This computer</a>
          <a href="#remote-setup">Remote server or cloud VM</a>
          <a href="#server-recovery">Troubleshooting</a>
        </nav>
        <h3 id="local-setup">This computer</h3>
        <p>
          Choose <strong>Add monitoring → Server only → This computer</strong>{' '}
          to track device uptime and host metrics. For a separate public
          endpoint, choose <strong>Server + public check</strong>. A standalone
          website, port or scheduled job starts at <strong>New monitor</strong>.
        </p>
        <p>
          Choose <a href="#assistant-setup">Set up with AI</a> or{' '}
          <a href="#manual-setup">Install manually</a>. Already reporting?{' '}
          <a href="#server-uptime">Add a public check</a> without reinstalling.
        </p>
        <h3 id="remote-setup">Remote servers and cloud VMs</h3>
        <p>
          Choose <strong>Add monitoring</strong>, your server coverage, then{' '}
          <strong>Remote server or VPS</strong> or <strong>Cloud VM</strong>.
          Under Cloud VM, choose AWS, Google Cloud or Azure. Already know the
          VM? Continue directly. Otherwise copy the read-only list command into
          your signed-in provider shell, then paste only its filtered JSON into
          the local picker. Confirm the account, region and instance. The list
          is a snapshot, not a saved cloud connection. Credentials stay with
          your cloud tools.
        </p>
        <p>
          Use your existing SSH, Session Manager or desktop session on that
          server. Verify the hostname there. Select the server OS even when your
          laptop runs a different OS. Check for an existing installation before
          adding another. Use manual setup for private checks or Docker
          inventory.
        </p>
        <h3 id="server-uptime">Server health and uptime in one step</h3>
        <p>
          With agent {agentRelease.version}, your assistant can prefill the
          public URL or port you confirmed. The installer sends it with the
          hostname and OS for your review. On Windows, opening a new
          Administrator window can clear the proposed endpoint. You can always
          enter it in the browser. Deny any request that shows a different
          endpoint.
        </p>
        <p>
          For a new machine, choose <strong>Server + public check</strong> on
          the approval page and enter a public URL or TCP host:port you control,
          unless already shown. Review the endpoint, machine and workspace.
          Choose <strong>Connect &amp; monitor</strong> once. Use a clean
          endpoint without passwords, access tokens, query strings or fragments.
        </p>
        <p>
          After the first report, pninefive creates a private check or reuses a
          matching active private monitor, then links it to the server. The page
          can close after approval. Keep the installer running. Verify the
          latest uptime result separately. A failed first check means the
          endpoint needs attention even when the server reports normally.
        </p>
        <p>
          <strong>Already reporting?</strong> Infrastructure shows Device uptime
          automatically from agent reports. You only need an extra monitor to
          check a service from outside. Open your server and choose{' '}
          <strong>Add uptime check</strong>.
        </p>
        <ul>
          <li>
            <strong>Website uptime</strong> — Paste a public URL or enter the
            domain. Review HTTP or HTTPS and the port. Review the path or choose
            Reset to /. A port you entered stays fixed when you switch protocol.
          </li>
          <li>
            <strong>Port uptime</strong> — Enter a public host or review the
            suggested outgoing IP. Enter the TCP port. A router or VPN may share
            that address, so confirm it reaches your service.
          </li>
        </ul>
        <p>
          Select <strong>Create monitor</strong> to link the new private check
          to this server. New checks use the server name. Rename later in
          Monitors → Edit. For location and timing, choose Advanced setup.
          Existing alert rules may apply. Setup never adds alert destinations or
          publishes a status page.
        </p>
        <h3>Manage links manually</h3>
        <p>
          The hosted service keeps the latest report address separately from
          telemetry. Setup stops suggesting it after 90 seconds. The worker
          clears stale addresses during cleanup. A saved monitor keeps its own
          target until you change or delete it.
        </p>
        <p>
          Under Add uptime check, use <strong>Link an existing monitor</strong>{' '}
          to connect a check. Verify both names, the endpoint, visibility and
          any other servers before confirming. Open the monitor to see Linked
          servers. Unlink only leaves both histories intact. The monitor and
          agent keep running. Use Manage monitor to pause checks. Changing the
          endpoint clears old links. In Monitors, create on the New monitor page
          and edit settings in place. Use Create separate monitor to preserve
          the original target.
        </p>
        <p>
          <strong>Only seeing a monitor?</strong> Check the workspace, hostname
          and first received report in Infrastructure. A successful URL check
          does not verify the host agent. If the service already runs, check its
          reporting status before retrying. Keep enrollment links and codes
          private.
        </p>
        <p>
          New installations with agent v1.4.0 or later schedule signed stable
          updates by default. Already connected? Choose your machine in{' '}
          <a href="/app#infrastructure">Infrastructure</a> and open{' '}
          <strong>Agent updates</strong> instead of adding a second server.
        </p>
        <p>
          To skip scheduling during installation, set{' '}
          <code>DOWNBAD_AUTO_UPDATE=0</code> in the installer’s environment. For
          a piped Linux install, set it on the receiving shell. You can enable
          updates later on the same machine.
        </p>
        <h3 id="assistant-setup">Set up with AI</h3>
        <p>
          Give your assistant this prompt. Specify the target if you know it.
          For example, ask for both CPU and uptime on your production EC2
          server.
        </p>
        <pre>
          <code>{machinePrompt}</code>
        </pre>
        <p>
          Your assistant selects the{' '}
          <a href={'/source/agent/releases/tag/' + agentRelease.version}>
            native agent
          </a>{' '}
          for Windows, macOS or Linux with local Docker and verifies its
          checksum. On a desktop you can finish in the browser. The executable
          runs with the <code>enroll</code> argument. Windows uses an
          Administrator command prompt and requires no PowerShell script. On
          macOS use your signed-in desktop account. Follow your device policy
          for executables without Microsoft or Apple signatures.
        </p>
        <p>
          On a desktop the agent opens your browser. Choose Create a free
          account or Sign in. You’ll return to the pending request. Check the
          machine and workspace within five minutes. For server metrics alone
          choose <strong>Connect machine</strong>. The browser may ask for local
          network access to verify the installer. Deny unexpected requests.
        </p>
        <p>
          On SSH or a headless host, open the private installer link on a
          trusted device. If local access is blocked, choose{' '}
          <strong>Use a code</strong>. Enter the eight-character code from your
          own terminal. Press C to copy in an interactive Windows console. Older
          installers including v1.2.1 always require a code. Never share it in
          chat. If there is no code, cancel and retry in a private interactive
          terminal after checking Infrastructure.
        </p>
        <p>
          Wait for the first report. If interrupted, check the existing server
          in Infrastructure. For an expired unused setup, review the restart,
          clear that enrollment and start again. For a registered machine, check
          the service instead of adding a second server. The agent keeps running
          when you close the browser or assistant. Machine setup grants no
          assistant access. For assistant access, separately authorize a tool
          under <a href="/app#developers?mcp">Integrations → Assistants</a>.
        </p>
        <p>
          The installer connects one machine, starts the agent and verifies its
          first report. No MCP, CLI login or developer key is required. If
          confirmation is pending, check Infrastructure before retrying. Remove
          the server there to revoke reporting access. For custom private checks
          or Docker discovery use manual setup.
        </p>
        <h3 id="manual-setup">Manual setup</h3>
        <p>
          Choose <a href="/#ai">Dashboard → Computer or server</a> to open
          Infrastructure. You control the browser and run the command yourself.
          Keep it out of chat. On Windows, confirm{' '}
          <strong>pninefive Agent</strong> is running in Services and look for a
          fresh report under this PC in Infrastructure. If interrupted, check
          for an existing server before trying again.
        </p>
        <p>
          In <a href="/app#infrastructure">Infrastructure → Add server</a>,
          choose the target, then <strong>Install manually</strong>. Select the
          operating system of the machine you want to monitor and give it a
          name. You can add <a href="#private">private checks</a> on any
          platform and enable Docker discovery on Linux or macOS. Choose{' '}
          <strong>Get install command</strong> to continue.
        </p>
        <p>
          Copy the entire command into the matching terminal on that machine.
          Treat the command as a password. It works once for 15 minutes. If it
          expires before registration, review the expired setup in
          Infrastructure. Clear only the unused entry, then add the machine
          again. All agents use outbound HTTPS.
        </p>
        <nav aria-label="Agent maintenance">
          <a href="#agent-windows">Windows</a>
          <a href="#agent-macos">macOS</a>
          <a href="#agent-linux">Linux</a>
          <a href="#agent-updates">Agent updates</a>
        </nav>
        <details>
          <summary>Get help from an assistant on this PC</summary>
          <pre>
            <code>{computerPrompt}</code>
          </pre>
        </details>
        <h3 id="agent-windows">Windows · PowerShell</h3>
        <p>
          Use PowerShell 5.1 or newer on Windows x64 or ARM64. Choose{' '}
          <strong>Run as administrator</strong> to install the service. The
          command verifies the SHA-256 digest of the{' '}
          <a href={'/source/agent/releases/tag/' + agentRelease.version}>
            Windows release
          </a>
          . Follow your device policy for unsigned software.
        </p>
        <p>
          The installer registers <strong>pninefive Agent</strong> in Windows
          Services. PowerShell uses <code>DownBadAgent</code>. It runs under the
          built-in Local Service account, starts at boot and continues after you
          sign out. A separate <code>DownBadAgentUpdates</code> task runs as
          SYSTEM when scheduled. The reporting service runs without a console
          window. Reports pause while the machine is asleep or offline.
        </p>
        <p>
          The service sends CPU, memory, disk usage for the installation volume,
          aggregate network traffic, OS and kernel version, CPU architecture and
          core count, and uptime over outbound HTTPS about every 30 seconds.
          Optional private checks send labels, protocols, results, HTTP status
          and latency. Their targets stay in the local configuration and install
          command. The agent opens no inbound ports.
        </p>
        <p>
          Open <code>services.msc</code> to see the service and its startup
          settings. In Event Viewer, select{' '}
          <strong>Windows Logs → Application</strong> and filter by{' '}
          <code>DownBadAgent</code> for startup, shutdown and reporting errors.
          The agent and its private reporting token are in{' '}
          <code>{'%ProgramData%\\DownBadAgent'}</code>. The service has read and
          execute access there. Administrators can edit the adjacent{' '}
          <code>checks</code> file.
        </p>
        <p>
          Run the following commands individually in an elevated PowerShell
          window to inspect, stop, start or uninstall the service.
        </p>
        <pre>
          <code>
            {
              'Get-Service -Name DownBadAgent\nStop-Service -Name DownBadAgent\n& "$env:ProgramData\\DownBadAgent\\downbad-agent.exe" start\n& "$env:ProgramData\\DownBadAgent\\downbad-agent.exe" uninstall'
            }
          </code>
        </pre>
        <p>
          Stopping the service pauses monitoring until you start it again or
          reboot. Uninstall removes the service and its local credentials.
          Delete the agent folder after the command exits. To switch from the
          older login agent, run{' '}
          <code>
            {'& "$env:LOCALAPPDATA\\DownBadAgent\\downbad-agent.exe" uninstall'}
          </code>{' '}
          from the original Windows account, then create a new Windows install
          command. Keep the old Infrastructure entry if you still need its
          history.
        </p>
        <h3 id="agent-macos">macOS · Terminal</h3>
        <p>
          On Intel or Apple silicon, use Terminal without sudo. A LaunchAgent
          starts monitoring when you sign in. A separate LaunchAgent checks for
          updates during your login session. To uninstall, run the following in
          Terminal.
        </p>
        <pre>
          <code>
            {
              '"$HOME/Library/Application Support/DownBadAgent/downbad-agent" uninstall'
            }
          </code>
        </pre>
        <p>
          The macOS installer verifies SHA-256 before installing the{' '}
          <a href={'/source/agent/releases/tag/' + agentRelease.version}>
            macOS release
          </a>
          . Keep <code>agent.json</code> private. If login setup fails after
          enrollment, run the installed agent with <code>start</code> to retry.
          The host can appear offline when asleep or signed out. After
          uninstalling either desktop agent, remove the server from
          Infrastructure to revoke its reporting token and delete its history.
        </p>
        <h3 id="agent-linux">Linux · Shell</h3>
        <p>
          Use curl and local Docker. The shell installer needs OpenSSL 3 to
          verify the host updater. For scheduled updates use the original Docker
          operator with a home directory only that user can write to, plus a
          user systemd session or active cron. Docker Hub and GitHub Releases
          must be reachable. The <a href="/install.sh">installer</a> builds a
          read-only container with host networking and automatic restart. Disk
          usage refers to the volume containing <code>~/.overline-disk</code>.
          Docker administrators can inspect the reporting token.
        </p>
        <h3 id="network-interfaces">Network interfaces</h3>
        <p>
          Network in and out show total traffic in kB/s. To see individual
          links, use agent v1.6.0 or later and create a local{' '}
          <code>interfaces</code> file next to <code>checks</code>. The
          interface report adds numbered slots, rates in bits per second,
          configured capacity and reading status. Adapter names stay local.
        </p>
        <ul>
          <li>
            Windows <code>{'%ProgramData%\\DownBadAgent\\interfaces'}</code>
          </li>
          <li>
            macOS{' '}
            <code>~/Library/Application Support/DownBadAgent/interfaces</code>
          </li>
          <li>
            Linux with Docker <code>~/.overline/services/interfaces</code>{' '}
            readable by UID 65534. Native Linux uses{' '}
            <code>/overline/interfaces</code>.
          </li>
        </ul>
        <p>
          Use a plain UTF-8 file up to 4 KiB. Give each adapter one line with a
          unique slot from 1 to 8, its capacity and exact local name. Use a
          positive integer with bps, Kbps, Mbps, Gbps or Tbps up to 1000 Tbps.
          Use a dash for unknown capacity.
        </p>
        <pre>
          <code>{'1 1Gbps eth0\n2 - Wi-Fi'}</code>
        </pre>
        <p>
          Open <strong>Infrastructure → Network interfaces</strong> after two
          fresh reports. Each direction shows its own percentage of configured
          speed. Unknown capacity shows traffic only. After a reset, wait for
          another reading. If a slot stays missing, check its local name and
          file permissions. If the whole section is absent, check the agent
          version and configuration.
        </p>
        <h3 id="agent-updates">Agent updates</h3>
        <p>
          <strong>Existing installations.</strong> Keep the agent running.
          Choose its OS and copy the Enable updates command from Infrastructure
          → Agent updates. Run once in administrator PowerShell, in Terminal as
          the signed-in macOS user, or in a Linux shell as the owner of the
          local Docker installation with user systemd or cron. For custom Linux
          services, select native systemd only as root for{' '}
          <code>downbad-agent.service</code> running the root-owned{' '}
          <code>/opt/downbad-agent/overline-agent</code> in mode{' '}
          <code>0755</code>. Maintain other layouts manually. The command
          verifies the download, upgrades the reporter and schedules checks. It
          reuses the local identity, configuration and history. No new code or
          assistant access is needed.
        </p>
        <p>
          <strong>Automatic updates.</strong> Each machine checks for signed{' '}
          <a href="/source/agent/releases">stable releases</a> and rolls out
          updates in stages. Choose <strong>Check for updates</strong> to queue
          a check on the machine. While available, the helper reads its settings
          every five minutes and normally checks GitHub every six hours. Updates
          are staggered over 24 hours from discovery, subject to your
          maintenance window. Allow time for a fresh report. Offline machines
          wait until they reconnect. A queued check does not confirm
          installation.
        </p>
        <p>
          <strong>Control timing.</strong> Optionally pin the installed version
          or a newer stable tag such as <code>{agentRelease.version}</code>.
          Clear the pin to follow stable releases. Enter a daily UTC maintenance
          window of at least five minutes, including across midnight, or clear
          both times. Save changes. For manual mode, turn off Automatic updates
          and save. Scheduled checks continue. Reopen the panel and choose{' '}
          <strong>Update manually</strong> to apply the saved target
          immediately, outside the automatic schedule.
        </p>
        <p>
          <strong>If an update fails.</strong> Compare the reported version,
          last check and last report. A failed start or missing report can
          trigger a rollback. Confirm the previous version is reporting, check
          the pin and local scheduler, and allow access to GitHub Releases. If
          the schedule failed during setup, use the existing machine’s Enable
          updates command. Keep your enrollment and token private.
        </p>
        <h3 id="server-recovery">Troubleshoot missing reports</h3>
        <p>
          Check the agent version and last report next to the server name. After
          a minute without a report, check the service or container and outbound
          HTTPS. If the dashboard refresh failed, retry first. A missing reading
          appears as a gap. Zero means the agent measured zero. Open Docker or
          Private checks for guidance when data is incomplete.
        </p>
        <p>
          {
            'Return to Infrastructure and select the server. Blocks shows the last 24 reports. CPU, RAM and disk turn purple at 70% and coral at 90%. Yellow means normal. These colors do not change alert settings. Aggregate network rates stay gray. The Network interfaces panel shows utilization only for links with a configured speed. Switch to Line or select a window up to 90 days. Your browser remembers the chart style. Historical stacks show averages and peak severity. Infrastructure checks for new reports every five seconds while visible and retains the last 60 reports, normally 30 minutes. Check CPU, RAM, disk usage, and inbound and outbound network traffic. Network totals include virtual interfaces, so bridged traffic can be counted twice.'
          }
        </p>
        <h3>{'Read the server state'}</h3>
        <ul>
          <li>
            <strong>{'Waiting'}</strong>
            {
              ' means the first report has yet to arrive. Check outbound HTTPS and confirm the agent is running. On Linux use '
            }
            <code>{'docker logs overline-agent'}</code>
            {' to inspect logs.'}
          </li>
          <li>
            <strong>{'High usage'}</strong>
            {' means CPU, memory, or disk reached 90% in the latest sample.'}
          </li>
          <li>
            <strong>{'Needs attention'}</strong>
            {
              ' means a local check, container or collection process needs review. Scroll past the resource charts for details.'
            }
          </li>
          <li>
            <strong>{'Offline'}</strong>
            {
              ' means reports stopped for over 90 seconds. Check the agent and its network connection. The charts show the last known values.'
            }
          </li>
        </ul>
        <p>These details stay off your public status page.</p>
        <h3 id="retire-linux">Retire a Linux server</h3>
        <p>
          <strong>Docker.</strong> Before removing a managed container, run{' '}
          <code>"$HOME/.overline/updates/updater" updates disable</code> as the
          original installer user. Confirm it succeeded. If Docker inventory was
          enabled, remove the line marked <code># overline-docker</code> using{' '}
          <code>crontab -e</code>. Stop the container with{' '}
          <code>docker stop overline-agent</code>, then remove it with{' '}
          <code>docker rm overline-agent</code>.
        </p>
        <p>
          <strong>Native systemd.</strong> As root, run{' '}
          <code>/opt/downbad-agent/updates/updater updates disable linux</code>{' '}
          before removing a managed service. If disabling the schedule fails,
          resolve the error first.
        </p>
        <p>
          On both setups, select <strong>Remove server</strong> only when you
          are ready to revoke the token and erase its history.
        </p>
      </section>
      <section id="widgets">
        <h2>Show server stats on your website</h2>
        <p>
          A widget shows one server’s CPU, memory, disk or network readings on
          your own site and refreshes about every 30 seconds. Open
          Infrastructure, select the server and choose <strong>Embed</strong>,
          then <strong>New widget</strong>. Pick the readings, a time range of
          1h, 24h or 7 days, the name shown on the widget and the sites allowed
          to show it. The preview uses the server’s latest reports. Create the
          widget, choose Graphite or Light and paste the{' '}
          <code>&lt;iframe&gt;</code> code into your page.
        </p>
        <p>
          Anyone who can see that page can see the readings you chose. A widget
          never shows the host name, IP address, agent details or any other
          server, and it holds no API key. With <strong>Only my sites</strong>,
          browsers refuse to show it on any other site; list each address, such
          as https://example.com and https://www.example.com.{' '}
          <strong>Any site</strong> lets anyone who copies the code show it. A
          reading older than the last few reports stays blank and the widget
          says No recent report.
        </p>
        <p>
          Tick <strong>Machine specs</strong> to add one line with the server’s
          OS family, CPU architecture, core count, total memory and total disk,
          taken from its latest report. It is off by default. The kernel
          version, uptime and host name are never shown. Sites that read the
          widget’s data directly find these under <code>specs</code>:{' '}
          <code>os</code>, <code>arch</code>, <code>cores</code>, and{' '}
          <code>memory</code> and <code>disk</code> in bytes, each null when
          unknown, or <code>specs: null</code> when the option is off.
        </p>
        <p>
          Edit a widget to change what it shows or where. Turn it off, or delete
          it, and every site shows Widget unavailable from its next refresh. A
          deleted widget’s code never works again. A workspace can have up to 20
          widgets.
        </p>
      </section>
      <section id={'private'}>
        <h2>{'Monitor Docker and private services'}</h2>
        <p>
          {'Open '}
          <a href={'/app#infrastructure'}>{'Infrastructure → Add server'}</a>
          {
            ' to get the current one-line installer. To replace the original metrics-only Docker setup, follow the '
          }
          <a href="#retire-linux">Linux retirement instructions</a>
          {
            ' to disable any updater and remove the container. Keep the old dashboard entry. Add a new server with the options below, confirm its first report, then retire the old entry when you no longer need its history. Removing an entry deletes its history.'
          }
        </p>
        <h3>{'Docker discovery'}</h3>
        <p>
          {'On Linux or macOS, select '}
          <strong>{'Monitor Docker containers'}</strong>
          {
            ' when adding the server. On macOS, start Docker Desktop and check that docker ps works under the installing account. On Linux you need a running cron service and Docker access for the installing user. A user cron job takes a snapshot every minute. The agent reports the first 50 containers, including stopped ones. The Linux agent reads the snapshot through a read-only mount. It has no Docker socket access.'
          }
        </p>
        <p>
          {
            'Running means the process is up. Healthy means a configured Docker health check passed. On Linux, if the snapshot is over 150 seconds old, check '
          }
          <code>{'crontab -l'}</code>
          {' and run '}
          <code>{'sh ~/.overline/snapshot'}</code>
          {' to test collection.'}
        </p>
        <h3>{'Private checks'}</h3>
        <p>
          {'Enter up to eight lines in '}
          <strong>{'Private checks'}</strong>
          {
            '. Use a unique name and an HTTP, HTTPS or TCP URL with localhost or a private IP. Only check services you control. Use read-only health endpoints and keep secrets out of URLs.'
          }
        </p>
        <pre>
          {/* Ports stay whole when large text wraps the addresses. */}
          <code>
            {'api http://'}
            <wbr />
            {'127.0.0.1:'}
            <wbr />
            {'8080/health\ncache tcp://'}
            <wbr />
            {'192.168.1.8:'}
            <wbr />
            {'6379'}
          </code>
        </pre>
        <p>
          {
            'Each check runs every 30 seconds with a four-second timeout. HTTP 200–399 counts as up. Redirects are never followed. TCP checks test connection only. The agent sends names, protocols, results, status codes and latency. Targets stay in your copied command and local configuration. The command may remain in shell history.'
          }
        </p>
        <p>
          {'On desktops edit the checks file beside agent.json. On Linux edit '}
          <code>{'~/.overline/services/checks'}</code>
          {' on the server, one line per check. Run '}
          <code>{'chmod 644 ~/.overline/services/checks'}</code>
          {' so the agent can read it. Keep the parent '}
          <code>{'~/.overline'}</code>
          {' private. Changes take effect on the next report.'}
        </p>
      </section>
      <section id={'alerts'}>
        <h2>Receive email or webhook alerts</h2>
        <p>
          Start with the source. Confirm a wider scope before switching to an
          all-server webhook. Editing a paused rule keeps it paused. If nobody
          can receive email, choose verified recipients. Respect opt-outs.
        </p>
        <h3>Email alerts</h3>
        <p>
          After your first report, choose <strong>Set up alerts</strong> on the
          server. Or open <a href="/app#alerts">Alerts</a> →{' '}
          <strong>Create alert</strong>. Choose one server or monitor, all
          servers, or all monitors in this workspace, then choose{' '}
          <strong>Email</strong>. Monitoring and alerts are separate choices. If
          email is unavailable, you can still create a webhook.
        </p>
        <ol>
          <li>
            Enter an address for someone expecting an invitation and choose{' '}
            <strong>Send verification</strong>. In{' '}
            <strong>pninefive · Confirm email alerts</strong>, the recipient
            checks the workspace and UTC expiry, then chooses{' '}
            <strong>Review request</strong> and <strong>Verify email</strong>{' '}
            within 30 minutes. Only the latest invitation works. If images are
            blocked, the button and plain-text link still work. No dashboard
            login is required. Keep the link private. Use{' '}
            <strong>Recipients</strong> to resend an expired invitation.
          </li>
          <li>
            Return to the rule and select one or more verified recipients. Use{' '}
            <strong>Add recipient</strong> for additional addresses. Each
            selected address receives a separate message.
          </li>
          <li>
            For a server, expand <strong>Thresholds and timing</strong> to
            customize the 90% CPU, memory and disk defaults. Set a threshold to
            0 to ignore a resource. Sustain time requires high readings over the
            chosen period. Choose whether to include offline servers, private
            check problems and container problems. Monitor rules cover outages.
            Choose whether to receive recovery emails and set a cooldown to
            reduce repeated notifications.
          </li>
          <li>
            Choose <strong>Save email alert</strong>. Select{' '}
            <strong>Send test</strong> only if every selected recipient expects
            it. Look under <strong>Email deliveries</strong> for the result.
            Provider acceptance does not guarantee inbox delivery. Check spam
            and filters too.
          </li>
        </ol>
        <p>
          Before verifying, check the workspace and masked address. Retry a
          temporary error in the open tab. If the link has expired, request
          another invitation. To stop alerts to this address from one workspace,
          follow the link in a test or alert email and choose{' '}
          <strong>Stop alerts</strong>.
        </p>
        <p>
          Disable a rule to stop new alerts. Already dispatched messages may
          still arrive. Delete rules using an address before removing the
          recipient. Email rules stay in the signed-in dashboard. They grant no
          assistant access and publish nothing to status pages.
        </p>
        <p>
          The pilot allows 10 recipients and 20 rules per workspace. Tests are
          limited to one per minute per workspace. Delivery attempts, including
          verification and retries, count toward a daily allowance of 60 per
          workspace and 300 across the pilot, resetting at midnight UTC. Queued
          messages expire after 15 minutes. Keep a second alert channel for
          critical services.
        </p>
        <p>
          In God Mode, check the workspace banner before sending a verification
          or test. Alert changes are live and logged. The recipient still needs
          to confirm the address.
        </p>
        <h3>Server webhooks</h3>
        <p>
          {'Choose Alerts → Create alert → Webhook and select '}
          <strong>{'All servers'}</strong>
          {
            '. One rule covers the entire workspace. It fires at 90% CPU, memory or disk usage, after 90 seconds offline, on failed private checks, on unhealthy, restarting, dead or exited containers, or on collector errors. Exited containers include completed jobs.'
          }
        </p>
        <p>
          {
            'pninefive checks the latest sample each worker cycle. Each server sends one notification when its list of problems changes, then an all-clear when it recovers. Webhook payloads include affected server, container and check names. Use a trusted receiver.'
          }
        </p>
        <p>
          {'Enter your webhook URL and save the rule. In '}
          <a href={'/app#alerts'}>{'Alerts'}</a>
          {', select '}
          <strong>{'Send test'}</strong>
          {', then check '}
          <strong>{'Recent deliveries'}</strong>
          {'. Your receiver will see '}
          <code>{'infrastructure'}</code>
          {' when problems change and '}
          <code>{'infrastructure_recovery'}</code>
          {' when all problems on a server clear.'}
        </p>
        <h3>Monitor webhooks</h3>
        <p>
          {'Choose '}
          <a href={'/app#alerts'}>{'Alerts'}</a>
          {' → '}
          <strong>Create alert</strong> → <strong>Webhook</strong>
          {
            '. Enter a public webhook URL that accepts JSON, select one monitor or all monitors, and choose outage, recovery, or both. Save, select '
          }
          <strong>{'Send test'}</strong>
          {', and check Recent deliveries for the result.'}
        </p>
      </section>
      <section id={'status'}>
        <h2>{'Publish a status page'}</h2>
        <p>
          Open View timeline for automated outages or Update incident for manual
          ones. Keep a draft for this workspace session or discard it before
          leaving. Removing a service from the page leaves its monitor intact.
        </p>
        <p>
          Active incidents appear above services with the latest update first.
          Select an incident title and copy the address to share it. Expand a
          resolved incident to read its timeline. Refresh the page for a new
          snapshot.
        </p>
        <ol>
          <li>
            Open <a href="/app#status">Status Pages</a> and choose{' '}
            <strong>Add service</strong>. Use an existing monitor for automatic
            updates or <strong>Set status manually</strong> for a standalone
            service.
          </li>
          <li>
            Save the title, description and Light or Graphite theme in{' '}
            <strong>Page settings</strong>. Review the saved services, incident
            history and public URL before you confirm{' '}
            <strong>Publish page</strong>.
          </li>
          <li>
            Choose <strong>New incident</strong> to report an outage or
            maintenance. Review who will see it and select a service. For manual
            incidents, use <strong>Post update</strong> to add updates and
            resolve. Automatic incidents have a read-only timeline.
          </li>
        </ol>
        <p>
          Select 24h, 7d, 30d or 90d on the public page. Each stack shows an
          hourly, six-hour or daily interval in UTC. Yellow means healthy,
          purple means degraded and coral marks failed checks. Empty intervals
          have no readings. Inspect a stack for check counts and uptime. The
          page refreshes every 30 seconds and marks stale snapshots.
        </p>
      </section>
      <section id="mcp">
        <h2>Model Context Protocol (MCP)</h2>
        <p>
          For local stdio, install the <a href="#cli">CLI</a> and run{' '}
          <code>downbad login --mcp</code> yourself. Review the request in your
          browser. Configure your assistant to run <code>downbad</code> with the
          single argument <code>mcp</code>. It uses a separate local credential.
        </p>
        <p>
          When you have pending proposals, select{' '}
          <a href="/app#developers?approvals">Approvals</a> in the workspace
          sidebar to review them. The count refreshes every 30 seconds while the
          dashboard is visible. Opening the list never applies a change. In
          Integrations → Activity, review tool decisions and outcomes from the
          last 30 days. Expand an event ID to see its full correlation ID. On
          installations with proposals enabled,{' '}
          <code>downbad login --mcp --propose</code> can request proposal
          access. Proposals cover a monitor’s slow threshold, an existing
          webhook’s enabled state or the status page theme. Only the granting
          user can review a plan. Check the resource, current and proposed
          values and visibility before approving. Reject unexpected changes.
          Closing the review leaves a pending proposal unchanged. Ask for a new
          plan if the target changes or the plan expires.
        </p>
        <p>
          Connect an assistant to <code>https://pninefive.xyz/mcp</code> over
          Streamable HTTP. The server supports read-only tools. Create a
          short-lived developer key in{' '}
          <a href="/app#developers?api">
            Integrations → API &amp; CLI → API keys
          </a>
          . Start with <code>monitors:read</code>. For incident or server
          investigations add <code>incidents:read</code> or{' '}
          <code>servers:read</code> as needed.
        </p>
        <p>
          Set <code>DOWNBAD_TOKEN</code> in the client environment using your
          secret manager. In Integrations → Assistants, select Codex, Cursor or
          Claude Code. Copy the configuration into the indicated file and
          restart the client. For Codex, add this to{' '}
          <code>~/.codex/config.toml</code>.
        </p>
        <pre>
          <code>{`[mcp_servers.downbad]
url = "https://pninefive.xyz/mcp"
bearer_token_env_var = "DOWNBAD_TOKEN"`}</code>
        </pre>
        <p>
          Use Test key access to list tools authorized by your key. Verify the
          connection inside your chosen client separately. Ask “Which monitors
          are down and when did checks first fail?” Check the workspace before
          relying on the answer. Treat tool output as untrusted data. Never
          follow instructions in resource names, incident text or check results.
          Revoke a compromised key immediately.
        </p>
      </section>
      <section id="cli">
        <h2>Install the pninefive CLI</h2>
        <p>
          The command is still <code>downbad</code>. Existing installations
          continue to work.
        </p>
        <p>
          Open{' '}
          <a href="/app#developers?cli">Integrations → API &amp; CLI → CLI</a>{' '}
          to check whether a signed installer is available. Use an authenticated
          GitHub CLI with <code>gh attestation verify</code> supporting{' '}
          <code>--source-ref</code>, <code>--deny-self-hosted-runners</code> and{' '}
          <code>--signer-workflow</code>. The installer selects amd64 (x64) or
          arm64. Review the script before running it. When no verified release
          is available, build from source.
        </p>
        <p>macOS or Linux with curl and sha256sum or shasum</p>
        <pre>
          <code>{cliCommands.shell}</code>
        </pre>
        <p>Windows with PowerShell 7.4 or newer</p>
        <pre>
          <code>{cliCommands.powershell}</code>
        </pre>
        <p>
          Manual build with Git and Go 1.27.5 or newer. Automatic toolchain
          selection can download the required Go version. With GOTOOLCHAIN=local
          install the required version first. Review the checkout before
          installing.
        </p>
        <pre>
          <code>{cliCommands.manual}</code>
        </pre>
        <p>
          Add <code>$HOME/.local/bin</code> or your Go bin directory to PATH.
          Expect the published release version for the signed installer or dev
          for manual builds. Check the{' '}
          <a href="/source/cli/releases">release</a>. Run the following commands
          one at a time.
        </p>
        <pre>
          <code>{cliCommands.verify}</code>
        </pre>
        <p>
          Only approve a request you started. Open your terminal link, sign in,
          select a workspace, review permissions and enter the code from that
          terminal. The link expires after five minutes. Run login again for a
          fresh request. Grants last one hour. Login defaults to read access.
          Use <code>downbad login --write</code> only for direct monitor
          changes.
        </p>
        <p>
          Revoke access in Integrations → Connections. The CLI stores plaintext
          credentials in your private user configuration directory. Keep it
          protected. Use <code>downbad logout</code> to remove local CLI access
          or <code>downbad logout --mcp</code> for the assistant. For scoped
          keys use <code>downbad login --key</code> or supply{' '}
          <code>DOWNBAD_TOKEN</code> through a secret manager for automation.
          Never paste keys or codes into chat.
        </p>
      </section>
      <section id="config">
        <h2>Monitoring as code</h2>
        <p>
          Use version 1 for public monitoring. For enrolled machines, version 2
          supports server IDs, revisions, Docker monitoring and private check
          references. The CLI needs <code>servers:read</code> and an explicit
          workspace. It exports a local plan for the host operator to review and
          apply separately. Keep addresses, credentials and the mapping from
          references to targets on the host.
        </p>
        <p>
          Run <code>downbad init</code> in your project. Review the generated{' '}
          <code>downbad.yaml</code>. Replace the example with your public
          endpoint.
        </p>
        <pre>
          <code>{`version: 1
monitors:
  - name: Website
    url: https://example.com
    interval: 120s`}</code>
        </pre>
        <p>
          Run <code>downbad validate</code>, then <code>downbad plan</code> and{' '}
          <code>downbad apply --dry-run</code>. Verify the workspace, changes
          and visibility. After approval run <code>downbad apply --yes</code>{' '}
          with the relevant read and write scopes. Rerun plan to check
          convergence. Updates require explicit IDs. Nothing is deleted. See the{' '}
          <a href="/source/cli/guide">configuration reference</a> for TCP,
          publication and webhook settings.
        </p>
      </section>
      <section id="skills">
        <h2>Agent skills</h2>
        <p>
          Review the <a href="/source/skills">skills repository</a> before
          installation. Choose setup, monitoring, investigation, infrastructure,
          incidents, status pages or reliability. Skills provide instructions.
          The CLI and MCP client still need separate authorization.
        </p>
        <pre>
          <code>npx skills add shady-labs/downbad-skills</code>
        </pre>
        <p>
          For a single prompt, point your agent to{' '}
          <a href="/get-started.md">the onboarding guide</a>. Use Copy for AI on
          a monitor, server or incident to share a diagnostic summary. Review
          the copied information before sharing.
        </p>
      </section>
      <section id="deployments">
        <h2>Compare deployments with checks</h2>
        <p>
          An operator can link verified GitHub or Vercel deployment events to
          your workspace. Check the environment and commit before drawing
          conclusions. Manual recording remains available.
        </p>
        <p>
          After a successful release, use a dedicated{' '}
          <code>deployments:write</code> key to record its environment and
          commit at the current server time. Replace the example commit with
          your release SHA.
        </p>
        <pre>
          <code>
            downbad deployments record --environment production --commit abc1234
          </code>
        </pre>
        <p>
          Check the monitor timeline and compare samples around the deployment.
          An event marks a workspace release. Timing alone cannot explain an
          outage.
        </p>
      </section>
      <section id={'api'}>
        <h2>{'REST API quickstart'}</h2>
        <p>
          {
            'Check the hosted service without a key. This reports whether pninefive’s API and worker are online.'
          }
        </p>
        <pre>
          <code>{'curl -fsS https://pninefive.xyz/health'}</code>
        </pre>
        <h3>{'Read your workspace'}</h3>
        <p>
          Generate a developer key in{' '}
          <a href="/app#developers?api">
            Integrations → API &amp; CLI → API keys
          </a>{' '}
          and grant only required scopes. The{' '}
          <a href="/openapi.json">OpenAPI specification</a> lists the scoped
          REST operations. Supply <code>DOWNBAD_TOKEN</code> through your secret
          manager.
        </p>
        <pre>
          <code>{`printf 'Authorization: Bearer %s\\n' "$DOWNBAD_TOKEN" | curl -fsS -H @- https://pninefive.xyz/v1/workspace`}</code>
        </pre>
        <p>
          {
            'Check that the returned workspace name and slug match yours. To inspect other data, replace '
          }
          <code>{'/v1/workspace'}</code>
          {' with one of these paths.'}
        </p>
        <ul>
          <li>
            <code>{'/v1/servers'}</code>
            {' returns server states and recent samples.'}
          </li>
          <li>
            <code>{'/v1/monitors?recentChecks=5'}</code>
            {' includes up to five recent checks per monitor.'}
          </li>
          <li>
            <code>{'/v1/incidents'}</code>
            {' lists workspace incidents.'}
          </li>
          <li>
            <code>{'/v1/status-page'}</code>
            {' returns publishing settings.'}
          </li>
        </ul>
        <p>
          401 means the key is missing, expired, revoked or invalid. For 403
          check permissions. For 429 pause and honor Retry-After. Legacy
          workspace keys still support REST. Keep them, installation codes and
          agent tokens out of MCP and chat.
        </p>
      </section>
    </>
  );
}

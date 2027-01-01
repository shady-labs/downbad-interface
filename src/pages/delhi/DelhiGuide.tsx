import { DelhiSkyline } from './DelhiSkyline.tsx';
import { Brand } from '../../components/Brand.tsx';
import { brandName, publicOrigin } from '../../shared/brand.ts';
import { asset } from '../../shared/assets.ts';

const windows = String.raw`1..3 | ForEach-Object {
  $fmt = 'http=%{http_code} first=%{time_starttransfer} total=%{time_total}\n'
  curl.exe -q -sS --max-time 10 -o NUL -w $fmt https://pninefive.xyz/health
}`;
const unix = String.raw`for n in 1 2 3; do
  fmt='http=%{http_code} first=%{time_starttransfer} total=%{time_total}\n'
  curl -q -sS --max-time 10 -o /dev/null -w "$fmt" https://pninefive.xyz/health
done`;
const title = 'New Delhi probe guide · pninefive';
const description =
  'Try three simple timing checks from New Delhi and explore the community probe proposal. No account or installation needed.';

const icons = {
  theme:
    'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  print: 'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1',
  pin: 'M12 22S4 14 4 10a8 8 0 0 1 16 0c0 4-8 12-8 12zM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
  pulse: 'M1 13h6l3-9 4 16 3-10 2 3h4',
  check: 'M9 12l2 2 4-5M12 2l9 4v6q-1 7-9 10-8-3-9-10V6z',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
  play: 'M6 4l13 8-13 8z',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 1 1 8 0v4M12 15v2',
};
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}
export function DelhiGuide() {
  return (
    <html lang="en" data-theme="graphite">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>{title}</title>
        <meta name="robots" content="noindex,nofollow" />
        <meta name="description" content={description} />
        <link rel="canonical" href={publicOrigin + '/delhi'} />
        <meta property="og:url" content={publicOrigin + '/delhi'} />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:site_name" content={brandName} />
        <meta
          property="og:image"
          content={publicOrigin + '/assets/delhi-guide.png'}
        />
        <meta
          property="og:image:alt"
          content="New Delhi probe guide with a pixel illustration of India Gate"
        />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <link rel="icon" href="/assets/pninefive.svg" />
        <link rel="license" href="/assets/geist-mono-LICENSE.txt" />
        <link rel="stylesheet" href={asset('delhi-style.css')} />
        {/* The shared theme tints the guide plum and paper like the rest. */}
        <link rel="stylesheet" href={asset('theme.css')} />
        <script src={asset('theme-init.js')} />
        <script type="module" src={asset('scrollbars.js')} />
        <script type="module" src={asset('delhi.js')} />
      </head>
      <body data-surface="guide">
        <header>
          <div className="wrap bar">
            <Brand />
            <nav aria-label="Field guide">
              <a href="#p1">Quick test</a>
              <a href="#p2">Delhi pilot</a>
              <a href="#p3">Community</a>
            </nav>
            <div className="tools">
              <button id="theme" aria-label="Switch theme">
                <Icon name="theme" />
              </button>
              <button id="print">
                <Icon name="print" />
                Print<span> / PDF</span>
              </button>
            </div>
          </div>
        </header>
        <main>
          <section id="p1" aria-label="Quick test">
            <div className="hero">
              <div className="wrap intro">
                <div>
                  <div className="eyebrow">
                    <Icon name="pin" />
                    New Delhi / India <i /> 01 · Optional test
                  </div>
                  <h1>
                    delhi probe
                    <b>.</b>
                  </h1>
                  <p>
                    Invited to host? Open your private invite in a trusted
                    browser and choose Windows, Linux or macOS. The three timing
                    checks below are optional.
                  </p>
                  <a className="pilot-link" href="/delhi/pilot#invitation">
                    Pilot information →
                  </a>
                  <a className="pilot-link" href="/community-probes">
                    Community probes →
                  </a>
                  <div className="facts">
                    <span>
                      <Icon name="clock" />
                      ~30 seconds
                    </span>
                    <span>
                      <Icon name="pulse" />3 requests
                    </span>
                    <span>
                      <Icon name="check" />
                      No install
                    </span>
                  </div>
                </div>
                <DelhiSkyline />
              </div>
            </div>
            <div className="wrap work">
              <section className="step">
                <h2>
                  <small>A</small>Run the test
                </h2>
                <p>
                  On the Delhi PC, paste this in{' '}
                  <strong id="shell">PowerShell</strong>.
                </p>
                <div className="print-note">
                  Open the shell for your OS on the Delhi computer. Paste the
                  matching block and press Enter.
                </div>
                <div className="panel">
                  <div
                    className="switch"
                    role="group"
                    aria-label="Operating system"
                  >
                    {(['Windows', 'macOS', 'Linux'] as const).map((os) => (
                      <button
                        key={os}
                        data-os={os}
                        aria-pressed={os === 'Windows'}
                      >
                        {os}
                      </button>
                    ))}
                  </div>
                  {(['win', 'unix'] as const).map((id) => (
                    <div
                      className="command"
                      key={id}
                      hidden={id === 'unix'}
                      id={id + '-box'}
                    >
                      <h3>
                        {id === 'win'
                          ? 'Windows · PowerShell'
                          : 'macOS or Linux · Terminal'}
                      </h3>
                      <pre id={id} tabIndex={0}>
                        {(id === 'win' ? windows : unix)
                          .split(
                            /(https:\/\/pninefive.xyz\/health|'.*?'|ForEach-Object|for n in|do\b|done)/g,
                          )
                          .map((part, i) =>
                            i % 2 ? (
                              <span
                                key={i}
                                className={
                                  part.startsWith('https')
                                    ? 'url'
                                    : part.startsWith("'")
                                      ? 'fmt'
                                      : 'keyword'
                                }
                              >
                                {part}
                              </span>
                            ) : (
                              part
                            ),
                          )}
                      </pre>
                      <div className="action">
                        <button className="primary" data-copy={id}>
                          <Icon name="copy" />
                          <span>Copy command</span>
                        </button>
                        <span>Press Enter to run</span>
                      </div>
                    </div>
                  ))}
                </div>
                <details>
                  <summary>What does this command do?</summary>
                  <p>
                    Use a connection you’re allowed to test. curl makes three
                    HTTPS requests to pninefive.xyz/health, then exits. Our
                    service sees your public IP. No enrollment, admin access,
                    Docker or open ports are needed.
                  </p>
                  <p>
                    Each request has a 10-second limit. Press Ctrl+C to stop. If
                    you get a timeout or TLS error, stop and tell the team the
                    error category. Keep certificate checks on.
                  </p>
                </details>
              </section>
              <section className="step">
                <h2>
                  <small>B</small>Check your results
                </h2>
                <p>
                  Copy the three lines starting with <code>http=</code> from
                  your terminal.
                </p>
                <div className="panel results">
                  <div id="edit">
                    <div className="slots">
                      <label htmlFor="input">Paste results</label>
                      <span className="pixel-bot" aria-hidden="true" />
                    </div>
                    <textarea
                      spellCheck="false"
                      autoComplete="off"
                      autoCapitalize="off"
                      maxLength={512}
                      id="input"
                      placeholder={'http=… first=… total=…\n'.repeat(3).trim()}
                    />
                    <div className="action">
                      <button id="example">
                        <Icon name="play" />
                        Try example
                      </button>
                      <span>
                        <Icon name="lock" />
                        Stays in your browser
                      </span>
                    </div>
                  </div>
                  <div id="report" hidden>
                    <div className="reading">
                      <strong id="score" />
                      <span id="median" />
                    </div>
                    <div className="times">
                      {[1, 2, 3].map((i) => (
                        <div className="reading-row" key={i}>
                          <span />
                          <div className="blocks" aria-hidden="true">
                            {Array.from({ length: 24 }, (_, n) => (
                              <i key={n} />
                            ))}
                          </div>
                          <b />
                        </div>
                      ))}
                    </div>
                    <div className="action">
                      <button
                        data-copy="out"
                        className="primary"
                        id="copyresult"
                      >
                        <Icon name="copy" />
                        <span>Copy summary</span>
                      </button>
                      <button id="reset">Clear</button>
                    </div>
                  </div>
                </div>
                <p id="message" role="status" />
                <output id="out" className="sr" />
                <div className="print-note">
                  Record the three http= lines. Each gives the HTTP status, time
                  to first byte and total time in seconds.
                </div>
                <details>
                  <summary>What should I share?</summary>
                  <p>
                    Share results privately with the team. Fill in the time in
                    IST, OS, Wi-Fi or Ethernet and VPN status. Leave out IPs,
                    screenshots, logs and credentials.
                  </p>
                  <p>
                    HTTP 200 means success. HTTP 000 means no status arrived.
                    “First” is the time to the first byte and “total” covers the
                    whole request.
                  </p>
                </details>
              </section>
            </div>
          </section>
          <section id="p2" className="band">
            <div className="wrap split">
              <div>
                <div className="eyebrow">
                  Delhi pilot <i /> Invite only
                </div>
                <h2>
                  From a test to a probe<b>.</b>
                </h2>
                <p>
                  The quick test is optional. Only a volunteer with a private
                  invitation can host a probe. Running the command above never
                  signs you up.
                </p>
                <p>
                  Trials last 24 hours. If offered, you can accept ongoing
                  hosting. Windows and Linux can receive signed updates. On
                  macOS you verify and install updates yourself. No account,
                  monitoring agent or MCP connection needed.
                </p>
                <a className="pilot-link" href="/delhi/pilot">
                  Open pilot controls →
                </a>
              </div>
              <ol>
                {[
                  [
                    'Review the invite',
                    'Check the hosting terms, network cost and privacy with the team. Keep the invitation private. You can decline.',
                  ],
                  [
                    'Choose Windows, Linux or macOS',
                    'Once you accept, download and verify the signed build for the invited computer. Open it as a regular user.',
                  ],
                  [
                    'Connect your computer',
                    'Confirm the match code in your trusted browser. Over SSH, open the private address shown in your terminal. Keep the trial open. Ongoing hosting asks before installing a local service.',
                  ],
                  [
                    'Check your contribution',
                    'Wait for the first reading, then manage hours, pause or leave. A sleeping PC leaves a gap in coverage.',
                  ],
                ].map(([name, text], i) => (
                  <li key={name}>
                    <small>0{i + 2}</small>
                    <div>
                      <h3>{name}</h3>
                      <p>{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="wrap limits">
              <strong>Pilot limits</strong>
              <span>1 check every 5 min</span>
              <span>8s timeout</span>
              <span>288/day max</span>
              <span>No catch-up bursts</span>
            </div>
          </section>
          <section id="p3" className="wrap community">
            <div className="eyebrow">
              Community <i /> Roadmap
            </div>
            <h2>
              Beyond Delhi<b>.</b>
            </h2>
            <p>
              One connection shows one network path. It can’t speak for a whole
              city.
            </p>
            <div className="phases">
              {[
                [
                  'One invited host',
                  'Start with one invited device and explicit host consent. Compare the same URL and timing metric from Delhi, Mumbai and Singapore at similar times. Track missed checks separately.',
                ],
                [
                  'A small group',
                  'Try different networks. Test disconnects, sleep, invalid jobs, revocation and removal. Measure cost and resource use. Give hosts local logs, a schedule, bandwidth limits and a pause button.',
                ],
                [
                  'Open applications',
                  'Publish source, signed releases, eligibility and an abuse contact. Review hosts and network diversity. Make public credit optional and keep a global stop switch.',
                ],
              ].map(([name, text], i) => (
                <article key={name}>
                  <small>Phase 0{i + 1}</small>
                  <h3>{name}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
            <details>
              <summary>How would contributors stay in control?</summary>
              <p>
                Only allow exact pninefive-owned HTTPS paths on the device, even
                for signed jobs. Block arbitrary targets, redirects, private and
                metadata addresses, custom headers, scripts and commands.
              </p>
              <p>
                Share a pseudonymous device ID, job ID, city, time, status,
                timings, an error category, the data limit and reserved budget.
                Exclude response bodies and host telemetry. Explain IP
                visibility, deletion and retention before enrollment. Publish
                aggregates only with enough independent hosts.
              </p>
              <p>
                Use expiring jobs, device credentials and duplicate rejection.
                Compare against independent trusted checks. Keep community
                results separate from official uptime, incidents, billing and
                alerts. No customer targets during this rollout.
              </p>
            </details>
            <p>
              Help shape the pilot. Would you prefer scheduled hours or
              continuous checks? A native app or Docker? Tell the team what
              you’d need to know before volunteering.
            </p>
          </section>
        </main>
        <footer>
          <div className="wrap">
            <Brand />
            <a href="https://github.com/shady-labs/downbad-infra/issues/157">
              Cloud migration ↗
            </a>
            <a href="https://github.com/shady-labs/downbad-infra/blob/7ed76ab37ce237b746b7dfb02f0609b617132212/internal/regional/probe.go">
              Probe code ↗
            </a>
            <a href="https://curl.se/docs/manpage.html#-w">curl timings ↗</a>
            <a href="https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html">
              Destination controls ↗
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}

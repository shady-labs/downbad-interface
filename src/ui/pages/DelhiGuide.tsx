import type { ReactNode } from 'react';
import { Brand } from '../shared/Wordmark.tsx';
import { brandName, publicOrigin } from '../shared/brand.ts';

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

function Sheet({ number, children }: { number: string; children: ReactNode }) {
  return (
    <section className="paper" id={'p' + number}>
      <div className="top">
        <Brand />
        <span>field guide / 0{number}</span>
      </div>
      {children}
      <div className="foot">
        <span>
          <a href="/">{brandName}</a> · New Delhi
        </span>
        <span>0{number} / 03</span>
      </div>
    </section>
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
        <meta property="og:image" content={publicOrigin + '/assets/delhi-guide.png'} />
        <meta
          property="og:image:alt"
          content="New Delhi probe guide with a pixel illustration of India Gate"
        />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <link rel="icon" href="/assets/pninefive.svg" />
        <link rel="license" href="/assets/geist-mono-LICENSE.txt" />
        <link rel="stylesheet" href="/assets/delhi-style.css" />
        <script src="/assets/theme-init.js" />
        <script type="module" src="/assets/delhi.js" />
      </head>
      <body>
        <nav aria-label="Field guide">
          <a href="#p1">01 Test</a>
          <a href="#p2">02 Pilot</a>
          <a href="#p3">03 Community</a>
          <button id="theme">Theme</button>
          <button id="print">Print / PDF</button>
        </nav>
        <main>
          <Sheet number="1">
            <div className="hero">
              <div>
                <span className="eyebrow">New Delhi / India &nbsp; · &nbsp; field test</span>
                <h1>
                  Delhi probe<em>.</em>
                </h1>
                <p>
                  Check how fast pninefive responds from a PC in New Delhi. Run three requests, then share the
                  results privately.
                </p>
              </div>
              <svg viewBox="0 0 236 175" className="art" shapeRendering="crispEdges" aria-hidden="true">
                <path
                  fill="#282a34"
                  d="M0 175v-32h9v-12h10v12h10v-24h8v-8h6v8h8v16h10v-9h10v49h98v-39h11v-16h6v-7h6v7h8v23h6v-20h16v17h10v35Z"
                />
                <path
                  stroke="#a88bd5"
                  strokeDasharray="4 4"
                  fill="none"
                  d="M10 70h27V34h42V17h62V36h62v43h20"
                />
                <path fill="#ffda38" d="M5 65h10v10H5zm70-53h10v10H75zm124 19h10v10h-10zm19 43h10v10h-10z" />
                <path
                  fill="#c29fff"
                  d="M70 163v-12h5v-43h4V85h-4v-9h5V62h5v-8h14v-6h8v-6h22v6h8v6h14v8h5v14h5v9h-4v23h4v43h5v12h10v8H60v-8Z"
                />
                <path
                  fill="#ffdb35"
                  d="M76 159h23v-40h4v-8h7v-5h16v5h7v8h4v40h23v-6h-6V84h-6V62H88v22h-6v69h-6Z"
                />
                <path fill="#141618" d="M101 163v-35h3v-8h5v-5h5v-3h8v3h5v5h5v8h3v35Z" />
                <path
                  fill="#141618"
                  d="M74 78h88v4H74zm6 9h76v3H80zm10 6h56v4H90zm2-26h52v5H92zm-2 40h5v35h-5zm51 0h5v35h-5zm-63 41h20v4H78zm60 0h20v4h-20z"
                />
                <path
                  fill="#ffdb35"
                  d="M52 163h132v5H52zm-21 8h174v4H31zM33 83h5v5h5v5h-5v5h-5v-5h-5v-5h5zM170 11h5v5h5v5h-5v5h-5v-5h-5v-5h5z"
                />
              </svg>
            </div>
            <div className="inner">
              <div className="section">
                <span className="number">01</span>
                <div>
                  <h2>Start on the PC in New Delhi</h2>
                  <p>
                    Use a New Delhi connection you’re allowed to test from. Open a regular terminal. You only
                    need curl. No admin rights, Docker, API key or open port.
                  </p>
                  <p>
                    <strong>What runs</strong> · Three HTTPS requests to{' '}
                    <a href="https://pninefive.xyz/health">pninefive.xyz/health</a>, then the command exits.
                    Our service can see the connection’s public IP. Nothing is installed or enrolled.
                  </p>
                </div>
              </div>
              <div className="section">
                <span className="number">02</span>
                <div>
                  <h2>Run one command for your OS</h2>
                  <p>
                    Paste one complete block. Each request has a 10-second limit. Press Ctrl+C to stop early.
                    If a VPN or proxy is in use, mention it with your results.
                  </p>
                  <div className="terminal">
                    <div className="tab">
                      Windows · PowerShell<button data-copy="win">Copy command</button>
                    </div>
                    <pre id="win">{windows}</pre>
                  </div>
                  <div className="terminal">
                    <div className="tab">
                      Linux or macOS · Terminal<button data-copy="unix">Copy command</button>
                    </div>
                    <pre id="unix">{unix}</pre>
                  </div>
                </div>
              </div>
              <div className="section">
                <span className="number">03</span>
                <div>
                  <h2>Share the three result lines privately</h2>
                  <p>
                    Include the time in IST, your OS, Wi-Fi or Ethernet, VPN status and the three lines. Leave
                    out IPs, screenshots, logs and credentials.
                  </p>
                  <div className="packet">
                    <pre>http=200 first=0.180000 total=0.205000</pre>
                    <div className="small">Example only · first byte 180 ms · full request 205 ms</div>
                  </div>
                  <div className="sample screen">
                    <label htmlFor="input">
                      <b>Summarize the three lines</b>
                    </label>
                    <div className="small">
                      Optional. Your browser keeps the results on this page. Paste only the three http= lines.
                    </div>
                    <textarea
                      spellCheck="false"
                      autoComplete="off"
                      maxLength={512}
                      id="input"
                      placeholder="Paste the three curl results here"
                    ></textarea>
                    <output id="out" aria-live="polite"></output>
                    <div className="buttons">
                      <button id="copyresult" data-copy="out" disabled>
                        Copy summary
                      </button>
                      <button id="reset">Clear</button>
                    </div>
                  </div>
                  <p className="small">
                    HTTP 200 confirms a response. HTTP 000 means no status arrived. For a timeout or TLS
                    error, report the error category and stop. Keep certificate checks on.
                  </p>
                </div>
              </div>
            </div>
          </Sheet>
          <Sheet number="2">
            <div className="article">
              <span className="eyebrow">02 / New Delhi pilot &nbsp; · &nbsp; proposed</span>
              <h2>
                From one test to a probe<em>.</em>
              </h2>
              <p className="intro">
                A permanent probe would check our public service at intervals from your connection. It would
                give us a New Delhi perspective alongside our cloud measurements.
              </p>
              <div className="call">
                <b>Stop after page 1 for now.</b>
                <p>
                  Today’s remote checks use approved Vercel hosts in Mumbai and Singapore. Local PCs need a
                  new worker. There’s no contributor installer or registration link yet.
                </p>
              </div>
              <div className="network">
                <div>
                  <svg viewBox="0 0 40 36">
                    <path d="M3 4h34v22H3zM20 26v6m-9 0h18M8 9l6 5-6 5m10 0h9" />
                  </svg>
                  <b>Your PC</b>
                  <small>Asks for work</small>
                </div>
                <i>→</i>
                <div>
                  <svg viewBox="0 0 40 36">
                    <path d="M4 4h32v11H4zM4 21h32v11H4zM9 9h4m-4 17h4m7-17h10M20 26h10" />
                  </svg>
                  <b>pninefive</b>
                  <small>Offers a signed job</small>
                </div>
                <i>→</i>
                <div>
                  <svg viewBox="0 0 40 36">
                    <path d="M20 3l14 5v10c0 8-8 12-14 15C14 30 6 26 6 18V8zM13 17l5 5 10-10" />
                  </svg>
                  <b>Your PC</b>
                  <small>Checks and reports</small>
                </div>
              </div>
              <h3>What setup would look like</h3>
              <div className="rows">
                <div className="row">
                  <b>01 / Invite</b>
                  <p>
                    The team sends a private, single-use invite. Review the target, frequency, data sent and
                    how to leave. Choose New Delhi as the approximate location.
                  </p>
                </div>
                <div className="row">
                  <b>02 / Install</b>
                  <p>
                    Verify the signed probe release. Start it as an unprivileged process. Pair this device in
                    the browser. No router setup, public IP requirement or database credentials.
                  </p>
                </div>
                <div className="row">
                  <b>03 / First result</b>
                  <p>
                    The PC asks for work over outbound HTTPS, validates the job, checks our fixed health
                    endpoint and returns a signed result. Confirm a fresh reading under New Delhi.
                  </p>
                </div>
                <div className="row">
                  <b>04 / Leave</b>
                  <p>
                    Pause, restart or remove the worker. Revoke its device identity and verify it receives no
                    more jobs. A sleeping PC leaves a coverage gap. It must never mark a service down.
                  </p>
                </div>
              </div>
              <div className="note">
                <b>Suggested starting limits</b>
                <p>
                  One request every five minutes, one at a time, with an eight-second timeout. At most 288
                  scheduled checks per day. No catch-up burst after sleep. The monitoring agent and MCP stay
                  separate.
                </p>
              </div>
              <p className="refs">
                <a href="https://github.com/shady-labs/downbad-infra/issues/125">Regional monitoring</a>
                <a href="https://github.com/shady-labs/downbad-infra/blob/7ed76ab37ce237b746b7dfb02f0609b617132212/internal/regional/probe.go">
                  Current probe code
                </a>
                <a href="https://curl.se/docs/manpage.html#-w">curl timing fields</a>
              </p>
            </div>
          </Sheet>
          <Sheet number="3">
            <div className="article">
              <span className="eyebrow">03 / Community probes &nbsp; · &nbsp; proposal</span>
              <h2>
                Host a probe in your city<em>.</em>
              </h2>
              <p className="intro">
                What if developers could volunteer a spare computer to show how a public service feels on real
                networks? Delhi would be our first contributor location. One connection represents one path,
                never an entire city.
              </p>
              <div className="rows">
                <div className="row">
                  <div>
                    <span className="eyebrow">Phase 01</span>
                    <b>Delhi first</b>
                  </div>
                  <p>
                    Build a separate Go worker and outbound job queue under our existing scheduler. Start with
                    a single invited device. Compare the same URL and timing metric from Delhi, Mumbai and
                    Singapore at similar times. Record misses separately.
                  </p>
                </div>
                <div className="row">
                  <div>
                    <span className="eyebrow">Phase 02</span>
                    <b>Invite a small group</b>
                  </div>
                  <p>
                    Try different networks. Rehearse sleep, disconnect, invalid jobs, key revocation and
                    removal. Measure data use, resource usage and cost. Give hosts a local log, schedule,
                    bandwidth cap and pause button.
                  </p>
                </div>
                <div className="row">
                  <div>
                    <span className="eyebrow">Phase 03</span>
                    <b>Public signup</b>
                  </div>
                  <p>
                    Anyone can apply. Publish the worker source, signed builds, eligibility criteria and abuse
                    contact. Review hosts, verify network diversity and let contributors opt into public
                    credit. Keep a global stop switch.
                  </p>
                </div>
              </div>
              <h3 className="sub">What we owe every contributor</h3>
              <div className="sub">
                <p>
                  <b>Control.</b> Limit checks to an exact list of pninefive-owned HTTPS paths on the device.
                  No arbitrary URLs, redirects, private or metadata addresses, custom headers, scripts or
                  commands. Enforce the limits even if a job is signed.
                </p>
                <p>
                  <b>Privacy.</b> Share only a pseudonymous device ID, job ID, coarse location, time, status,
                  timings and an error category. Exclude response bodies and host telemetry. Explain IP
                  visibility, deletion and retention before enrollment. Publish only aggregate results with
                  enough independent hosts.
                </p>
                <p>
                  <b>Trust.</b> Use expiring jobs, device-specific credentials and duplicate rejection.
                  Compare results with independent trusted checks. Community readings stay separate from
                  official uptime, incidents, billing and customer alerts. No customer targets during this
                  rollout.
                </p>
              </div>
              <div className="wide">
                <img src="/assets/email-bot-v1.png" alt="" />
                <div>
                  <h3>Help shape the pilot.</h3>
                  <p>
                    Would you run this continuously or only at certain hours? Would you prefer a native app or
                    Docker? What information would you want to see before volunteering your connection?
                  </p>
                </div>
              </div>
              <p className="refs">
                <a href="https://github.com/shady-labs/downbad-infra/issues/157">Cloud probe migration</a>
                <a href="https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html">
                  OWASP destination controls
                </a>
              </p>
            </div>
          </Sheet>
        </main>
      </body>
    </html>
  );
}

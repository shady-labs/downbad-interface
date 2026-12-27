import { AgentSetup } from "./AgentSetup.tsx";
import { Radar, RadarHero, useRadar } from "../radar/Radar.tsx";
import { Brand } from "../../shared/components.tsx";
import { FeatureTrace, ResourceMeters } from "./FeatureArt.tsx";
import { ThemeButton, useDocumentTheme } from "../../shared/preferences.tsx";

// The landing page shares the sign-in window's look: heavy mono type with offset
// shadows, a purple rule beside the intro, faint scanlines and terse copy.
const yellow =
  "text-action [text-shadow:3px_3px_0_color-mix(in_srgb,var(--action-fill)_25%,var(--background))] light:text-[#896400]";
const purple =
  "text-(--console-purple) [text-shadow:3px_3px_0_color-mix(in_srgb,var(--console-purple)_25%,var(--background))]";
const scanlines =
  "after:content-[''] after:absolute after:inset-0 after:pointer-events-none after:[background:repeating-linear-gradient(transparent_0_3px,#0000000b_3px_4px)]";
const rule = "ps-4 [border-inline-start:2px_solid_var(--console-purple)]";
const panelSplit =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-[clamp(2rem,5vw,5rem)] below-58rem:grid-cols-[minmax(0,1fr)] below-58rem:gap-12";
const section = "wrap py-[clamp(3.5rem,6vw,6rem)]";
const label = "block mb-5 text-[.72rem] uppercase tracking-[.12em] text-(--console-purple) font-[700]";
const navLink = "hover:underline hover:underline-offset-[.3em]";

// Facts the docs and agent guarantee; keep them in sync with README.
const specs = [
  ["30s", "agent report interval"],
  ["90d", "check history and uptime"],
  ["outbound", "HTTPS only, no open ports"],
  ["passkeys", "no passwords to leak"],
] as const;

const tile =
  "group flex flex-col gap-4 p-6 border-r border-b border-line bg-panel hover:bg-surface focus-visible:[outline:2px_solid_var(--focus)] focus-visible:[outline-offset:-2px]";
const tileTitle =
  "flex items-baseline justify-between gap-2 text-[1.05rem]/[1.3] tracking-[-.05em] font-[650]";
const tileText = "text-[.8rem]/[1.7] text-muted";
const art = "grid grid-cols-[minmax(0,1fr)] content-center min-h-[6.5rem] [overflow-wrap:anywhere]";
const toast =
  "flex items-center gap-[.65rem] p-[.8rem] border border-line bg-surface text-[.74rem]";

function Arrow() {
  return (
    <span
      className="text-muted transition-transform duration-150 group-hover:translate-x-[2px] group-hover:-translate-y-[2px] still:transition-none"
      aria-hidden="true"
    >
      ↗
    </span>
  );
}

export default function Home({ radar }: { radar?: string }) {
  useDocumentTheme();
  const feed = useRadar();
  return (
    <>
      <header className="top sticky top-0 z-20 border-b border-line bg-background">
        <nav
          className="wrap flex items-center justify-between gap-4 h-[4.2rem] below-40rem:h-[3.7rem]"
          aria-label="Main"
        >
          <Brand />
          <div className="flex items-center gap-[1.7rem] text-[.82rem] text-muted below-70rem:gap-[.9rem] below-58rem:hidden [&_a:hover]:text-text">
            <a className={navLink} href="/radar">radar</a>
            <a className={navLink} href="/docs">docs</a>
            <a className={navLink} href="/changelog">changelog</a>
          </div>
          <div className="flex items-center gap-3 text-[.82rem]">
            <a className={`hidden below-58rem:inline text-muted ${navLink}`} href="/radar">
              radar
            </a>
            <ThemeButton iconOnly />
            <a
              className="grid place-items-center h-[2.4rem] px-[.95rem] border border-line-strong rounded-[2px] bg-panel font-[600] hover:bg-surface"
              href="/app?login"
            >
              sign in
            </a>
          </div>
        </nav>
      </header>
      <main>
        {radar ? (
          <Radar feed={feed} path={radar} />
        ) : (
          <>
            <section className={`hero relative overflow-hidden border-b border-line ${scanlines}`}>
              <div
                className={`wrap relative z-1 ${panelSplit} items-center py-[clamp(4rem,8vw,7.5rem)] below-58rem:max-w-[38rem]
                  below-58rem:pt-14 below-58rem:pb-20 below-40rem:pt-10 below-40rem:gap-10`}
              >
                <div>
                  <a
                    className="inline-flex items-center gap-[.6rem] mb-7 py-[.3rem] px-[.6rem] border border-line bg-panel text-[.72rem] text-muted hover:text-text"
                    href="/changelog"
                  >
                    <i className="bg-(--graph)" />
                    what’s new in down bad ↗
                  </a>
                  <h1 className="m-0 text-[length:clamp(2.8rem,5.1vw,4.9rem)] font-[750] tracking-[-.065em] leading-[1.1] [text-shadow:3px_3px_0_var(--background)] below-58rem:text-[length:clamp(2.8rem,10vw,4.6rem)] below-40rem:text-[12.5vw]">
                    <em className={`not-italic ${yellow}`}>Know</em> when
                    <br />
                    things go
                    <br />
                    <em className={`not-italic whitespace-nowrap ${purple}`}>down bad.</em>
                  </h1>
                  <p className={`max-w-[38ch] mt-8 text-[.88rem]/[1.8] text-muted ${rule} below-40rem:text-[.8rem]`}>
                    Uptime checks, server health, alerts and status pages. One
                    workspace that tells you first, then tells your customers.
                  </p>
                  <div className="flex flex-wrap items-center gap-[.7rem] mt-8 below-40rem:gap-2">
                    <a className="button primary" href="/app?signup">
                      Start monitoring ↗
                    </a>
                    <a className="button secondary" href="/demo">
                      Try the demo
                    </a>
                  </div>
                  <p className="mt-5 text-[.74rem] text-muted">
                    No account needed for the demo ·{" "}
                    <a className="text-text font-[650] underline underline-offset-[.24em]" href="#ai">
                      set up with AI →
                    </a>
                  </p>
                </div>
                <RadarHero feed={feed} />
              </div>
            </section>
            <section aria-label="At a glance" className="@container border-b border-line bg-panel">
              <dl className="wrap grid grid-cols-[repeat(4,minmax(0,1fr))] below-58rem:grid-cols-[repeat(2,minmax(0,1fr))]">
                {specs.map(([value, text]) => (
                  <div
                    key={value}
                    className="py-6 px-5 border-l border-line last:border-r below-58rem:even:border-r below-58rem:[&:nth-child(-n+2)]:border-b below-40rem:py-4 below-40rem:px-3"
                  >
                    <dt className="text-[1.35rem] font-[700] tracking-[-.05em] below-40rem:text-[1.05rem]">{value}</dt>
                    <dd className="m-0 mt-1 text-[.74rem] text-muted below-40rem:text-[.68rem]">{text}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <Radar feed={feed} />
            <AgentSetup />
            <section className={section} id="product">
              <span className={label}>What it watches</span>
              <h2>
                From first probe
                <br />
                to public update<span>.</span>
              </h2>
              <div className="grid grid-cols-[repeat(4,minmax(0,1fr))] mt-10 border-t border-l border-line below-70rem:grid-cols-[repeat(2,minmax(0,1fr))] below-40rem:grid-cols-[minmax(0,1fr)]">
                <a className={tile} href="/demo#monitors">
                  <div className={art}>
                    <div className="h-[3.3rem] [&_svg]:w-full [&_svg]:h-full">
                      <FeatureTrace />
                    </div>
                  </div>
                  <h3 className={tileTitle}>Uptime checks <Arrow /></h3>
                  <p className={tileText}>
                    HTTP, TCP or heartbeat from a cron job. See exactly which
                    check failed and when it came back.
                  </p>
                </a>
                <a className={tile} href="/demo#infrastructure">
                  <ResourceMeters />
                  <h3 className={tileTitle}>Server health <Arrow /></h3>
                  <p className={tileText}>
                    CPU, memory, disk, network and Docker from a small agent,
                    plus private checks inside your network.
                  </p>
                </a>
                <a className={tile} href="/demo#alerts">
                  <div className={art}>
                    <div className={toast}>
                      <i className="bg-(--signal-up)" />
                      <div>
                        <b>API recovered</b>
                        <small className="block text-muted">webhook delivered · just now</small>
                      </div>
                    </div>
                  </div>
                  <h3 className={tileTitle}>Alerts <Arrow /></h3>
                  <p className={tileText}>
                    Email and webhooks for outages, resource spikes and
                    recoveries. Verified recipients only.
                  </p>
                </a>
                <a className={tile} href="/demo#status">
                  <div className={art}>
                    <div className={toast}>
                      <i className="bg-(--signal-up)" />
                      <b>All services operational</b>
                    </div>
                  </div>
                  <h3 className={tileTitle}>Status pages <Arrow /></h3>
                  <p className={tileText}>
                    Linked to monitors or updated by hand. Incident history and
                    90 days of uptime on a public page.
                  </p>
                </a>
              </div>
            </section>
            <section className={`wrap setup ${panelSplit} items-center border-t border-line py-16 below-40rem:py-12`}>
              <div>
                <span className={label}>Host agent</span>
                <h2>
                  One command.
                  <br />
                  Outbound only<span>.</span>
                </h2>
                <p className={rule}>
                  Pick Windows, macOS or Linux, choose your checks and paste
                  the generated command. The agent reports over HTTPS and
                  installs signed updates.
                </p>
                <a href="/docs#servers">Read the setup guide ↗</a>
              </div>
              <div className="terminal min-w-0 p-[clamp(1rem,3vw,2rem)] border border-[#333940] rounded-(--radius-panel) bg-[#101316] text-[#f4f7fa] [box-shadow:var(--glass-shadow)]">
                <div className="flex items-center justify-between pb-4 border-b border-[#333940] text-[.74rem] text-[#a7afb9]">
                  <span>linux · docker + curl</span>
                  <span>install preview</span>
                </div>
                <pre className="my-6 mx-0 whitespace-pre-wrap [overflow-wrap:anywhere] [font:.86rem/1.75_var(--mono)] below-40rem:text-[.74rem]">
                  <code>
                    <em className="text-[#62d8ac] not-italic">$</em>
                    {" curl -qfsS …/install.sh | \\\n  OVERLINE_URL='…' \\\n  OVERLINE_CODE='••••••••' sh\n\n"}
                    <em className="text-[#62d8ac] not-italic">✓</em>
                    {" agent started\n"}
                    <em className="text-[#62d8ac] not-italic">✓</em>
                    {" first report received"}
                  </code>
                </pre>
                <a href="/app#infrastructure">Set up a server ↗</a>
              </div>
            </section>
            <section className={`relative overflow-hidden border-t border-line ${scanlines}`}>
              <div className="wrap relative z-1 flex flex-wrap items-end justify-between gap-8 py-16 below-40rem:py-12">
                <h2 className="text-[length:clamp(1.9rem,3.6vw,3rem)] font-[750] tracking-[-.06em] [text-shadow:3px_3px_0_var(--background)]">
                  Find out <span className={yellow}>before</span>
                  <br />
                  your customers <span className={purple}>do.</span>
                </h2>
                <div className="flex flex-wrap items-center gap-[.7rem] below-40rem:gap-2">
                  <a className="button primary" href="/app?signup">
                    Create workspace ↗
                  </a>
                  <a className="button secondary" href="/demo">
                    Try the demo
                  </a>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
      <footer className="wrap border-t border-line text-muted [&_a:not(.brand):hover]:text-text">
        <Brand />
        <a href="/#product">features</a>
        <a href="/radar">radar</a>
        <a href="/docs">docs</a>
        <a href="/docs#mcp">mcp &amp; api</a>
        <a href="/changelog">changelog</a>
        <a href="/app?login">sign in</a>
      </footer>
    </>
  );
}

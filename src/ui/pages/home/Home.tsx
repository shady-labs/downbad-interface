import { AgentSetup } from './AgentSetup.tsx';
import { Radar, RadarHero, useRadar } from '../radar/Radar.tsx';
import { Brand } from '../../shared/components.tsx';
import { FeatureTrace, ResourceMeters } from './FeatureArt.tsx';
import { ThemeButton, useDocumentTheme } from '../../shared/preferences.tsx';

const panelSplit = 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-[clamp(2rem,5vw,5rem)] below-58rem:grid-cols-[minmax(0,1fr)] below-58rem:gap-12';
const illustration = 'grid grid-cols-[minmax(0,1fr)] content-center gap-[.4rem] h-[6.5rem] rounded-(--radius-panel)';
const feature = 'flex flex-col gap-[1.2rem] p-6 [border-right:1px_solid_var(--line)] rounded-(--radius-panel) bg-panel hover:bg-surface';
const featureTitle = 'text-[1.17rem]/[1.3] tracking-[-.055em]';
const featureText = 'text-[.86rem]/[1.68] text-muted';
const notice = 'flex items-center gap-[.65rem] p-[.8rem] [border:1px_solid_var(--line)] rounded-(--radius-panel) bg-surface text-[.76rem]';
const prompt = 'text-[#62d8ac] not-italic';

export default function Home({ radar }: { radar?: string }) {
  useDocumentTheme();
  const feed = useRadar();
  return <>

<header className="top [border-bottom:1px_solid_var(--line)] bg-background"><nav className="wrap flex items-center justify-between h-[4.45rem] below-40rem:h-[3.9rem]" aria-label={"Main"}>
<Brand />
<div className="flex items-center gap-[1.7rem] text-[.84rem] below-70rem:gap-[.9rem] below-58rem:hidden [&_a:hover]:underline [&_a:hover]:underline-offset-[.3em]"><a href="/radar">radar</a><a href={"/docs"}>{"Docs"}</a><a href={"/changelog"}>{"Changelog"}</a></div>
<div className={"access"}><a className="hidden below-58rem:inline" href="/radar">radar</a><ThemeButton />
<a href={"/app?login"}>{"Sign in"}</a></div>
</nav></header>
<main>{radar ? <Radar feed={feed} path={radar}/> : <>
<section className="hero [border-bottom:1px_solid_var(--line)]">
<div className={`wrap ${panelSplit} items-center py-[clamp(4.5rem,8vw,8rem)] below-58rem:max-w-[38rem]
  below-58rem:pt-[3.6rem] below-58rem:pb-20 below-40rem:pt-[2.8rem] below-40rem:gap-[2.45rem]`}>
<div className={"intro"}>
<div className="kicker text-(--console-purple) font-[700]">Uptime &amp; infrastructure</div>
<h1 className="font-[740] tracking-[-.075em] leading-none">Know when<br/>things go<br/><em className="text-(--console-purple) not-italic">down.</em></h1>
<p className="max-w-[32rem] text-[length:clamp(.97rem,1.28vw,1.1rem)]/[1.7] text-muted below-58rem:text-[1.05rem] below-40rem:text-[.92rem]">Watch websites and servers, get alerted and keep customers updated from one workspace.</p>
<div className="flex flex-wrap items-center gap-[.8rem] mt-[2.05rem] below-40rem:gap-2 below-40rem:mt-6"><a className={"button primary"} href={"/app"}>{"Start monitoring ↗"}</a><a className={"button quiet"} href={"/demo"}>{"Try demo · No account needed"}</a></div>
<small className="block mt-4 min-h-10 text-[.78rem] text-muted below-40rem:text-[.72rem]"><a className="text-text font-[700] underline underline-offset-[.24em]" href="#ai">Set up with AI →</a></small>
</div>
<RadarHero feed={feed} />
</div>
</section>
<Radar feed={feed} />
<div className="wrap"><a className="inline-flex items-center gap-[.7rem] py-[.35rem] px-[.67rem] [border:1px_solid_var(--line)] bg-panel text-[.78rem] text-muted hover:underline hover:underline-offset-[.3em]" href="/changelog"><i className="bg-(--graph)"/>What’s new in down bad ↗</a></div>
<AgentSetup />
<section className={"wrap py-[clamp(3.5rem,6vw,6rem)]"} id={"product"}>
<span className={"kicker"}>{"Features"}</span>
<h2>{"From probe to public update"}<span>{"."}</span></h2>
<div className={`grid grid-cols-[repeat(4,minmax(0,1fr))] mt-[2.4rem] [border-block:1px_solid_var(--line)] [border-left:1px_solid_var(--line)]
  below-70rem:grid-cols-[repeat(2,minmax(0,1fr))] below-40rem:grid-cols-[minmax(0,1fr)]`}>
<a className={feature + ' below-70rem:[border-bottom:1px_solid_var(--line)]'} href={"/demo#monitors"}><div className={illustration}><div className="h-[3.3rem] [&_svg]:w-full [&_svg]:h-full [&_svg]:text-(--signal-up)"><FeatureTrace /></div></div><h3 className={featureTitle}>{"Uptime monitoring example ↗"}</h3><p className={featureText}>{"Check a website or TCP port, or let a scheduled job send a heartbeat. Inspect the last checks to see when it stopped responding."}</p></a>
<a className={feature + ' below-70rem:[border-bottom:1px_solid_var(--line)]'} href={"/demo#infrastructure"}><ResourceMeters /><h3 className={featureTitle}>{"Infrastructure example ↗"}</h3><p className={featureText}>{"Track CPU, memory, disk and network usage. See Docker health and check private services from inside your network."}</p></a>
<a className={feature + ' below-40rem:[border-bottom:1px_solid_var(--line)]'} href={"/demo#alerts"}><div className={illustration}><div className={notice}><span className="brand-mark size-[1.3rem]"></span><div><b>{"API recovered"}</b><small className="block text-muted">{"Webhook delivered · just now"}</small></div><i></i></div></div><h3 className={featureTitle}>{"Alerts example ↗"}</h3><p className={featureText}>{"Try email alerts and webhooks for outages, resource usage and recovery."}</p></a>
<a className={feature} href={"/demo#status"}><div className={illustration}><div className={notice}><i></i><b>{"All services operational"}</b></div></div><h3 className={featureTitle}>{"Status pages example ↗"}</h3><p className={featureText}>{"Connect monitors or publish updates entirely by hand. Share a public page with incident history and 90 days of uptime."}</p></a>
</div>
</section>
<section className={`wrap setup ${panelSplit} items-center [border-block:1px_solid_var(--line)] py-16 below-40rem:py-12`}>
<div><span className={"kicker"}>{"Host agent"}</span><h2>{"One command."}<br />{"Outbound only"}<span>{"."}</span></h2>
<p>{"Choose Windows, macOS or Linux, add your checks and paste the generated command into your terminal. The agent reports over outbound HTTPS."}</p>
<a href={"/docs#servers"}>{"Read the setup guide ↗"}</a></div>
<div className="terminal min-w-0 p-[clamp(1rem,3vw,2rem)] [border:1px_solid_#333940] rounded-(--radius-panel) bg-[#101316] text-[#f4f7fa] [box-shadow:var(--glass-shadow)]">
<div className="flex items-center justify-between pb-4 [border-bottom:1px_solid_#333940] text-[.78rem] text-[#a7afb9] below-40rem:text-[.74rem]"><span>{"Linux · Docker + curl"}</span><span>{"Install preview"}</span></div>
<pre className="my-[1.6rem] mx-0 whitespace-pre-wrap [overflow-wrap:anywhere] [font:.88rem/1.75_var(--mono)] below-40rem:text-[.74rem]"><code><em className={prompt}>{"$"}</em>{" curl -qfsS …/install.sh | \\\n  OVERLINE_URL='…' \\\n  OVERLINE_CODE='••••••••' sh\n\n"}<em className={prompt}>{"✓"}</em>{" Agent started\n"}<em className={prompt}>{"✓"}</em>{" Reporting to down bad"}</code></pre>
<a href={"/app#infrastructure"}>{"Set up a server ↗"}</a></div>
</section>
<section className={`wrap questions ${panelSplit} py-[clamp(3.5rem,6vw,6rem)]`} id={"faq"}><div><span className={"kicker"}>{"FAQ"}</span><h2>{"Good to know"}<span>{"."}</span></h2></div>
<div>
<details><summary>{"Can I try it without an account?"}</summary><p>{"Yes. The "}<a href={"/demo"}>{"simulated demo"}</a>{" runs in your browser with simulated checks, servers and deliveries. Changes disappear on reload. Use a passkey to create a real workspace."}</p></details>
<details><summary>{"Do I need a domain or a health endpoint?"}</summary><p>{"No. A TCP check can test a public IP and port directly. For HTTP checks, choose a URL that returns a successful response. Use the agent for private IPs and localhost."}</p></details>
<details><summary>{"Can I publish a status page without monitors?"}</summary><p>{"Yes. Add components, set their status and post updates manually. You can connect a monitor whenever you’re ready."}</p></details>
<details><summary>{"What does the agent need?"}</summary><p>{"Windows runs a service at boot. macOS starts the agent at login. Linux uses curl and local Docker. Scheduled updates require a user systemd session or cron. The Linux shell installer needs OpenSSL 3 for updates. Container discovery needs cron. All platforms need outbound HTTPS. "}<a href={"/docs#servers"}>{"See requirements ↗"}</a></p></details>
<details><summary>{"Can I connect an AI assistant?"}</summary><p>{"Yes. Open Integrations → Assistants and run downbad login --mcp to approve read access. Server monitoring works independently. Use a scoped API key for scripts. "}<a href={"/docs#mcp"}>{"MCP and API docs ↗"}</a></p></details>
<details><summary>{"What can visitors see?"}</summary><p>{"Your public page shows published components and public incidents. Server metrics, container names and private checks stay in your workspace unless you share them."}</p></details>
</div>
</section>
<section className="wrap flex flex-wrap items-center justify-between gap-8 [border-block:1px_solid_var(--line)] py-14"><h2 className="text-[length:clamp(1.7rem,3vw,2.5rem)]">{"Ready to run your first check?"}</h2><div className="flex flex-wrap items-center gap-[.8rem] below-40rem:gap-2"><a className={"button primary"} href={"/app?signup"}>{"Create workspace ↗"}</a><a className={"button secondary"} href={"/demo"}>{"Try demo · No account needed"}</a></div></section>
</>}</main>
<footer className={"wrap"}><Brand /><a href="/#product">Features</a><a href="/#faq">FAQ</a><a href="/radar">radar</a><a href={"/docs"}>{"Documentation"}</a><a href={"/docs#mcp"}>{"MCP & API"}</a><a href={"/changelog"}>{"Changelog"}</a><a href={"/app?login"}>{"Sign in"}</a></footer>

  </>;
}

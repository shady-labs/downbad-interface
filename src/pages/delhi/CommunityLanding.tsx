import { Brand } from '../../components/Brand.tsx';
import { ThemeButton } from '../../components/ThemeToggle.tsx';
import { DelhiSkyline } from './DelhiSkyline.tsx';

export const probeSupport =
  'https://github.com/shady-labs/downbad-interface/blob/master/SECURITY.md';

export function CommunityHeader() {
  return (
    <header>
      <div className="wrap flex min-h-[4.4rem] flex-wrap items-center justify-between gap-2 py-3">
        <Brand />
        {/* This page loads the Delhi bundle, not layout.css, so the shared
            theme button gets its size and pixel shadow here. */}
        <span className="contents [&_button]:grid [&_button]:size-9 [&_button]:place-items-center [&_button]:rounded-[2px] [&_button]:border-0 [&_button]:bg-surface [&_button]:p-0 [&_button]:text-text [&_button]:shadow-pixel-sm [&_svg]:size-4">
          <ThemeButton iconOnly />
        </span>
      </div>
    </header>
  );
}

export function CommunityLanding() {
  return (
    <>
      <CommunityHeader />
      <main>
        <div className="hero">
          <div className="wrap intro min-h-[37vw] py-[clamp(2.25rem,5vw,5.5rem)]">
            <div className="min-w-0">
              <h1 className="[overflow-wrap:anywhere] font-[850] text-[length:clamp(2.45rem,6.5vw,7rem)]">
                community probes<b>.</b>
              </h1>
              <p>
                Help check pninefive from your internet connection. When
                applications are open, pair your computer for a 24-hour trial. A
                maintainer reviews the results before ongoing hosting.
              </p>
              <a
                className="button primary mt-6 w-fit"
                href="/community-probes/setup"
              >
                Contribute a probe <span aria-hidden="true">→</span>
              </a>
            </div>
            <DelhiSkyline />
          </div>
        </div>
        <div className="wrap grid gap-5 py-7">
          <details className="panel min-w-0 max-w-[46rem] break-words p-4">
            <summary>What the probe does</summary>
            <ul className="mt-3 grid gap-2 pl-5 list-disc text-muted [&>li]:list-item! [&>li]:mt-0!">
              <li>
                Checks <code>pninefive.xyz/health</code> at most once every five
                minutes. The trial lasts up to 24 hours from pairing.
              </li>
              <li>
                The worker reserves up to 128 MiB for the trial, including
                polls. Metered network charges may apply. Providers can see your
                public IP.
              </li>
              <li>
                Readings are private and expire after 48 hours. Pause or remove
                your pairing from your probe page. Press Ctrl+C to stop a
                foreground worker right away.
              </li>
            </ul>
            <p className="mt-3">
              For help, appeals or abuse reports,{' '}
              <a className="underline" href={probeSupport}>
                contact a maintainer privately
              </a>
              . Keep pairing codes private.
            </p>
          </details>
          <details className="panel max-w-[46rem] p-4">
            <summary>Try a quick test</summary>
            <p className="mt-3">
              Run three health checks yourself.{' '}
              <a className="underline" href="/delhi#p1">
                Open the quick test
              </a>
            </p>
          </details>
          <a
            className="w-fit text-muted underline"
            href="/community-probes/status"
          >
            View my probe
          </a>
        </div>
      </main>
    </>
  );
}

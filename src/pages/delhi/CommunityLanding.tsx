import { Brand } from '../../components/Brand.tsx';
import { ThemeButton } from '../../components/ThemeToggle.tsx';
import { DelhiSkyline } from './DelhiSkyline.tsx';

export function CommunityHeader() {
  return (
    <header>
      <div className="wrap flex min-h-[4.4rem] flex-wrap items-center justify-between gap-2 py-3">
        <Brand />
        <ThemeButton iconOnly />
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
            <div>
              <h1 className="break-words font-[850] text-[length:clamp(2.45rem,6.5vw,7rem)]">
                community probes<b>.</b>
              </h1>
              <p>
                Help check pninefive from your internet connection. Start with a
                short trial.
              </p>
              <a
                className="button primary mt-6 inline-flex"
                href="/community-probes/setup"
              >
                Contribute a probe <span aria-hidden="true">→</span>
              </a>
            </div>
            <DelhiSkyline />
          </div>
        </div>
        <div className="wrap grid gap-5 py-7">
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

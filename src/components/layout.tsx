import { Children, createContext, useContext, type ReactNode } from 'react';
import { Brand } from './Brand.tsx';
import { ThemeButton } from './ThemeToggle.tsx';

type PublicPage = 'radar' | 'docs' | 'changelog';

const publicLinks: readonly PublicPage[] = ['radar', 'docs', 'changelog'];
const navLink = 'hover:underline hover:underline-offset-[.3em]';
/** The public site's measure; error pages use it without the home stylesheet. */
export const publicWrap = 'w-[min(76rem,91%)] mx-auto below-40rem:w-[90%]';

/**
 * One header for home, radar, docs, changelog and error pages. Static pages
 * render it without React; theme-init wires its theme button there.
 */
export function PublicHeader({ current }: { current: PublicPage | null }) {
  return (
    <header className="top @container sticky top-0 z-20 border-b border-line bg-background tracking-[-.025em]">
      <nav
        className={`${publicWrap} flex items-center justify-between gap-4 min-h-[4.2rem] below-40rem:min-h-[3.7rem] @max-[19rem]:flex-wrap @max-[19rem]:py-[.35rem] @max-[19rem]:gap-[.15rem]`}
        aria-label="Main"
      >
        <Brand />
        <div className="flex items-center gap-[1.7rem] text-[.875rem] text-muted below-70rem:gap-[.9rem] below-58rem:hidden [&_a:hover]:text-text">
          {publicLinks.map((page) => (
            <a
              key={page}
              className={`${navLink} aria-[current=page]:text-text`}
              href={'/' + page}
              aria-current={current === page ? 'page' : undefined}
            >
              {page}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-3 text-[.875rem] @max-[19rem]:flex-wrap @max-[19rem]:gap-1 @max-[19rem]:text-[.72rem]">
          <a
            className={`hidden below-58rem:inline text-muted ${navLink}`}
            href="/docs"
            aria-current={current === 'docs' ? 'page' : undefined}
          >
            docs
          </a>
          <ThemeButton iconOnly />
          <a
            className="grid place-items-center h-[2.4rem] px-[.95rem] rounded-[2px] bg-surface text-text font-[600] shadow-pixel-sm pixel-press hover:bg-hover @max-[19rem]:h-auto @max-[19rem]:min-h-[2.4rem] @max-[19rem]:px-1"
            href="/app?login"
          >
            sign in
          </a>
        </div>
      </nav>
    </header>
  );
}

/** One step in the breadcrumb: a sidebar group has no page of its own. */
export type Crumb = { label: string; href: string | null };
/** The dashboard provides where the open page sits; headings show it. */
export const BreadcrumbTrail = createContext<readonly Crumb[]>([]);

export function Heading({
  title,
  description,
  children,
  trail = null,
}: {
  title: string;
  description: ReactNode;
  children?: ReactNode;
  /** The item open inside the page, such as one server, as the last step. */
  trail?: string | null;
}) {
  const crumbs = useContext(BreadcrumbTrail);
  const steps: Crumb[] = trail
    ? [...crumbs, { label: trail, href: null }]
    : [...crumbs];
  return (
    <header className="page-title">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        {steps.length > 1 && (
          <nav aria-label="Breadcrumb" className="mb-2">
            <ol className="m-0 flex list-none flex-wrap items-center gap-x-2 p-0 text-[.8125rem] text-muted">
              {steps.map((step, i) => {
                const last = i === steps.length - 1;
                return (
                  <li key={i} className="flex items-center gap-2">
                    {i > 0 && <span aria-hidden="true">/</span>}
                    {step.href && !last ? (
                      <a
                        data-slot="breadcrumb-link"
                        className="text-muted underline-offset-[.25em] hover:text-text hover:underline"
                        href={step.href}
                      >
                        {step.label}
                      </a>
                    ) : (
                      <span
                        aria-current={last ? 'page' : undefined}
                        className={last ? 'font-semibold text-text' : ''}
                      >
                        {step.label}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
        <h1 className="page-heading">{title}</h1>
        <p>{description}</p>
      </div>
      {/* One group for every action: the title grid has a single action
          cell, so two loose buttons would land on top of each other. */}
      {Children.toArray(children).length > 0 && <div>{children}</div>}
    </header>
  );
}

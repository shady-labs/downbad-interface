import type { ReactNode } from 'react';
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
            className="grid place-items-center h-[2.4rem] px-[.95rem] border border-line-strong rounded-[2px] bg-panel text-text font-[600] hover:bg-surface @max-[19rem]:h-auto @max-[19rem]:min-h-[2.4rem] @max-[19rem]:px-1"
            href="/app?login"
          >
            sign in
          </a>
        </div>
      </nav>
    </header>
  );
}

export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-title">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h1 className="page-heading">{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </header>
  );
}

export function Table({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: string[];
  rows: { id: string; cells: ReactNode[] }[];
}) {
  return (
    <section className="card">
      <div className="table-header">
        <h2 className="card-title">{title}</h2>
        <span className="metric">{rows.length}</span>
      </div>
      {rows.length ? (
        <div className="table-wrap">
          <table className="data-table" aria-label={title}>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ id, cells }) => (
                <tr key={id}>
                  {cells.map((cell, index) => (
                    <td
                      key={columns[index]}
                      className={
                        columns[index] === 'Actions' ? 'action-col' : undefined
                      }
                    >
                      <span className="cell-label">{columns[index]}</span>
                      <div className="cell-value">{cell}</div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="card-body hint">No records yet.</p>
      )}
    </section>
  );
}

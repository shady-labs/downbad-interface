import { useCallback, useEffect, useState } from 'react';
import type {
  AdminReport,
  ReportEntry,
  ReportImage,
  ReportSummary,
} from '../../shared/contracts.ts';
import { Heading } from '../../components/layout.tsx';
import { Loading } from '../../ui/feedback.tsx';
import type { Request } from '../../shared/http.ts';
import { useResource } from '../../shared/useResource.ts';
import { Button } from '../../ui/shadcn/button.tsx';
import { Dialog } from '../../ui/shadcn/dialog.tsx';
import { Input, NativeSelect } from '../../ui/shadcn/input.tsx';
import { Alert, AlertDescription } from '../../ui/shadcn/alert.tsx';
import { ToggleGroup, ToggleGroupItem } from '../../ui/shadcn/toggle-group.tsx';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../../ui/shadcn/accordion.tsx';

const root = '/admin/reports';
const identifier = /^[a-z0-9-]{1,64}$/;
const back = (
  <a href="#reports" className="link-inline">
    ← All reports
  </a>
);

function Retry({ refresh }: { refresh(): void }) {
  return (
    <Alert variant="destructive" role="alert">
      <AlertDescription className="flex flex-wrap items-center gap-2">
        Couldn’t load this report view.
        <Button variant="secondary" size="sm" onClick={refresh}>
          Retry
        </Button>
      </AlertDescription>
    </Alert>
  );
}

function Archive({ request }: { request: Request }) {
  const [query, search] = useState('');
  const load = useCallback(
    (signal: AbortSignal) =>
      request<{ items: ReportSummary[] }>(root, 'GET', undefined, signal),
    [request],
  );
  const { data, error, refresh } = useResource(load, 0);
  if (error) return <Retry refresh={refresh} />;
  if (!data) return <Loading inline label="Loading reports…" />;
  const items = data.items.filter((item) =>
    [item.title, item.summary, item.category, item.date]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="reports">
      <Heading
        title="Reports"
        description="Product audits, release reviews and benchmarks."
      >
        {!!data.items.length && (
          <Input
            type="search"
            aria-label="Search reports"
            placeholder="Search reports"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        )}
      </Heading>
      {!items.length && (
        <p role="status">
          {query ? 'No matching reports.' : 'No reports yet.'}
        </p>
      )}
      <div
        className={`grid grid-cols-[repeat(auto-fit,minmax(min(100%,25rem),1fr))] gap-4 [&_a]:grid [&_a]:gap-[.55rem] [&_a]:[align-content:start]
      [&_a:hover]:border-(--console-purple) [&_h2]:text-[1.18rem] [&_h2_span]:text-(--console-purple)
      [&_p]:leading-[1.6] [&_p]:whitespace-pre-wrap [&_p]:text-[.92rem] [&_.card+.card]:mt-0`}
      >
        {items.map((item) => (
          <a
            key={item.slug}
            href={'#reports?' + item.slug}
            className="card card-body"
          >
            <small>
              {item.category} · <time dateTime={item.date}>{item.date}</time>
            </small>
            <h2>
              {item.title} <span aria-hidden="true">→</span>
            </h2>
            <p>{item.summary}</p>
          </a>
        ))}
      </div>
    </div>
  );
}

function Capture({
  slug,
  image,
  close,
}: {
  slug: string;
  image: ReportImage;
  close(): void;
}) {
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(false);
  return (
    <Dialog title={image.label} close={close}>
      {image.detail && <p>{image.detail}</p>}
      {failed ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            Screenshot unavailable.
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setFailed(false)}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <div className="capture-view overflow-auto max-h-[72svh]">
          <Button
            type="button"
            variant="plain"
            aria-label="Zoom screenshot"
            aria-pressed={zoom}
            className="m-auto block h-auto max-w-full border-0 bg-transparent p-0 cursor-zoom-in hover:bg-transparent aria-pressed:cursor-zoom-out motion:active:scale-100 [&_img]:block [&_img]:max-w-full [&_img]:max-h-[68svh] aria-pressed:[&_img]:max-w-none aria-pressed:[&_img]:max-h-none"
            onClick={() => setZoom(!zoom)}
          >
            <img
              src={root + '/' + slug + '/images/' + image.asset}
              alt={image.label}
              onError={() => setFailed(true)}
            />
          </Button>
        </div>
      )}
    </Dialog>
  );
}

function Entry({
  row,
  open,
}: {
  row: ReportEntry;
  open(image: ReportImage): void;
}) {
  return (
    <AccordionItem
      value={row.title}
      className="card overflow-hidden rounded-xl border border-border bg-card last:border-b [&_strong]:text-(--console-purple)"
    >
      <AccordionTrigger className="rounded-none p-4 text-[.92rem] font-[650] data-[state=open]:bg-accent">
        <span>
          {row.priority && <strong>{row.priority}</strong>} {row.title}
        </span>
      </AccordionTrigger>
      <AccordionContent className="grid grid-cols-[minmax(0,1fr)] gap-[.8rem] p-4 [&_h3]:text-[.92rem] [&_p]:leading-[1.6] [&_p]:whitespace-pre-wrap [&_p]:text-[.92rem]">
        {row.area && <small>{row.area}</small>}
        <p>{row.text}</p>
        {row.recommendation && (
          <>
            <h3>Recommendation</h3>
            <p>{row.recommendation}</p>
          </>
        )}
        {row.retest && (
          <>
            <h3>Retest</h3>
            <p>{row.retest}</p>
          </>
        )}
        {!!row.images?.length && (
          <div className="actions">
            {row.images.map(
              (image, index) =>
                identifier.test(image.asset) && (
                  <Button
                    key={image.asset + ':' + index}
                    variant="secondary"
                    size="sm"
                    onClick={() => open(image)}
                  >
                    {image.label}
                  </Button>
                ),
            )}
          </div>
        )}
        {!!row.links?.length && (
          <div className="actions">
            {row.links.map(
              (link, index) =>
                /^https:\/\//.test(link.href) && (
                  <a
                    className="link-inline"
                    key={link.href + ':' + index}
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {link.label} ↗
                  </a>
                ),
            )}
          </div>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

function Reader({ slug, request }: { slug: string; request: Request }) {
  const load = useCallback(
    (signal: AbortSignal) =>
      request<AdminReport>(root + '/' + slug, 'GET', undefined, signal),
    [request, slug],
  );
  const { data, error, refresh } = useResource(load, 0);
  const [index, select] = useState(0);
  const [query, search] = useState('');
  const [priority, filter] = useState('');
  const [capture, open] = useState<ReportImage>();
  if (error)
    return (
      <>
        {back}
        <Retry refresh={refresh} />
      </>
    );
  if (!data) return <Loading inline label="Loading report…" />;
  const { introduction, sections } = data.document;
  const section = sections[index];
  if (!section)
    return (
      <>
        {back}
        <p role="status">No sections available.</p>
      </>
    );
  const priorities = [
    ...new Set(section.entries.map((row) => row.priority).filter(Boolean)),
  ].sort();
  const rows = section.entries.filter(
    (row) =>
      (!priority || row.priority === priority) &&
      [row.title, row.area, row.text, row.recommendation, row.retest]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="reports">
      {back}
      <Heading title={data.title} description={introduction} />
      {sections.length > 1 && (
        <ToggleGroup
          type="single"
          aria-label="Report sections"
          value={String(index)}
          onValueChange={(value) => {
            if (!value) return;
            select(Number(value));
            search('');
            filter('');
          }}
        >
          {sections.map((s, i) => (
            <ToggleGroupItem key={s.title} value={String(i)}>
              {s.title}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      {section.entries.length > 4 && (
        <div className="actions">
          <Input
            type="search"
            aria-label="Search section"
            placeholder="Search this section"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {!!priorities.length && (
            <NativeSelect
              value={priority}
              aria-label="Priority"
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All priorities</option>
              {priorities.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </NativeSelect>
          )}
          <small role="status">
            {rows.length} of {section.entries.length}
          </small>
        </div>
      )}
      <Accordion type="multiple" className="grid gap-[.55rem]" key={index}>
        {!rows.length && <p>No matching entries.</p>}
        {rows.map((row) => (
          <Entry key={row.title} row={row} open={open} />
        ))}
      </Accordion>
      {capture && (
        <Capture slug={slug} image={capture} close={() => open(undefined)} />
      )}
    </div>
  );
}

export default function Reports({
  slug,
  request,
}: {
  slug: string;
  request: Request;
}) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);
  if (!slug) return <Archive request={request} />;
  if (!identifier.test(slug))
    return (
      <>
        {back}
        <Alert variant="destructive" role="alert">
          Invalid report link.
        </Alert>
      </>
    );
  return <Reader slug={slug} request={request} />;
}

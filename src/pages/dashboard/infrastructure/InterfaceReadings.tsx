import type { ReactNode } from 'react';
import { usageTone } from '../../../ui/BlockGraph.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';
import type {
  InterfaceSample,
  ServerSample,
} from '../../../shared/contracts.ts';

const status = {
  warming: 'Waiting for a second reading',
  reset: 'Counters reset · waiting for a fresh pair',
  missing: 'Interface missing · check the host configuration',
  unavailable: 'Counters unavailable · check agent access',
};
const valid = (n?: number): n is number =>
  n !== undefined && Number.isSafeInteger(n) && n >= 0 && n <= 1e15;

function rate(n: number) {
  const units = ['bit/s', 'kbit/s', 'Mbit/s', 'Gbit/s', 'Tbit/s', 'Pbit/s'];
  let i = 0;
  while (n >= 1000) {
    n /= 1000;
    i++;
  }
  return Number(n.toFixed(2)) + ' ' + units[i];
}

function reading(row: InterfaceSample) {
  if (row.state !== 'ok' || !valid(row.rxBps) || !valid(row.txBps)) return;
  const capacity =
    valid(row.capacityBps) && row.capacityBps > 0 ? row.capacityBps : undefined;
  return { incoming: row.rxBps, outgoing: row.txBps, capacity };
}

function Direction({
  label,
  value,
  capacity,
}: {
  label: string;
  value: number;
  capacity?: number;
}) {
  const percent = capacity ? (value / capacity) * 100 : undefined;
  const tone = percent === undefined ? 'neutral' : usageTone(percent);
  return (
    <div>
      <span className="hint">{label}</span> {rate(value)}
      {percent !== undefined && (
        <strong className="block text-(--plot-ink)" data-tone={tone}>
          {percent > 0 && percent < 0.1
            ? '<0.1'
            : Math.floor(percent * 10) / 10}
          % used
        </strong>
      )}
    </div>
  );
}

// Only the latest report carries these optional readings. Never reuse a previous
// sample after a counter reset or infer link speed from historical traffic.
export function InterfaceReadings({
  sample,
  live,
}: {
  sample: ServerSample;
  live: boolean;
}) {
  if (!sample.interfaces?.length) return null;
  const current = live && Date.now() - sample.time <= 60000;
  const rows = sample.interfaces.map((item) => ({
    item,
    data: current ? reading(item) : undefined,
  }));
  const high = rows.some(
    ({ data }) =>
      data?.capacity &&
      Math.max(data.incoming, data.outgoing) >= data.capacity * 0.9,
  );
  return (
    <ServicePanel
      summary={
        <>
          <strong>Network interfaces</strong>
          <span>
            {!current
              ? 'Waiting for a fresh report'
              : high
                ? 'High utilization'
                : 'Latest report'}
          </span>
        </>
      }
    >
      <ul className="list-none p-0 m-0">
        {rows.map(({ item, data }) => (
          <li
            key={item.slot}
            className="grid grid-cols-[repeat(3,minmax(0,1fr))] below-600px:grid-cols-[minmax(0,1fr)] gap-2 p-3 [border-bottom:1px_solid_var(--line)]"
          >
            <div>
              <strong>Slot {item.slot}</strong>
              {data && (
                <div className="hint">
                  {data.capacity
                    ? rate(data.capacity) + ' capacity'
                    : 'Capacity unknown'}
                </div>
              )}
            </div>
            {data ? (
              <>
                <Direction
                  label="In"
                  value={data.incoming}
                  capacity={data.capacity}
                />
                <Direction
                  label="Out"
                  value={data.outgoing}
                  capacity={data.capacity}
                />
              </>
            ) : (
              <span className="hint col-span-full">
                {!current
                  ? 'Data stale'
                  : item.state === 'ok'
                    ? 'Rates unavailable'
                    : status[item.state]}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="hint p-3">
        {high &&
          'Check the configured speed and look for sustained traffic before changing capacity. '}
        <a className="link-inline" href="/docs#network-interfaces">
          Interface setup
        </a>
      </p>
    </ServicePanel>
  );
}

// One collapsible panel under the telemetry: network interfaces, Docker and
// private checks. The content stays mounted while closed so the readings
// render with the page and keep their place between reports.
export function ServicePanel({
  summary,
  children,
}: {
  summary: ReactNode;
  children: ReactNode;
}) {
  return (
    <Collapsible className="mt-2 border border-line bg-panel [overflow-wrap:anywhere]">
      <DisclosureTrigger className="w-full justify-between px-3">
        {summary}
      </DisclosureTrigger>
      <CollapsibleContent forceMount className="data-[state=closed]:hidden">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

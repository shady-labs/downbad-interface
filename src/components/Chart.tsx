import { memo, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BlockGraph } from '../ui/BlockGraph.tsx';
import type { ChartPoint as Point } from '../shared/contracts.ts';

export function Ranges<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (t: T) => void;
}) {
  const primary = options.filter(
    ([, label]) =>
      options.length <= 4 || ['Live', '1h', '24h', '7d'].includes(label),
  );
  const more = options.filter((o) => !primary.includes(o));
  return (
    <div className="time-picker" role="group" aria-label="Graph timeframe">
      {primary.map(([key, label]) => (
        <button
          type="button"
          key={key}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {label}
        </button>
      ))}
      {!!more.length && (
        <select
          aria-label="More timeframes"
          value={more.some(([v]) => v === value) ? String(value) : ''}
          onChange={(e) => {
            const option = more.find(([v]) => String(v) === e.target.value);
            if (option) onChange(option[0]);
          }}
        >
          <option value="" disabled>
            More
          </option>
          {more.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

type ChartProps = {
  points: Point[];
  label: string;
  className?: string;
  line?: boolean;
  animate?: boolean;
};

// Callers rebuild points on every render and every poll. Redraw only when the
// readings or options actually changed.
export const Chart = memo(
  ChartView,
  (before, after) =>
    before.label === after.label &&
    before.className === after.className &&
    before.line === after.line &&
    before.animate === after.animate &&
    (before.points === after.points ||
      JSON.stringify(before.points) === JSON.stringify(after.points)),
);

function ChartView({
  points,
  label,
  className = '',
  line = false,
  animate = false,
}: ChartProps) {
  const root = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const last = points.length - 1;
  const index = Math.max(0, Math.min(active ?? last, last));
  const point = points[index];
  const visible = active !== null && !!point;
  useLayoutEffect(() => {
    if (!visible || !tip.current || !root.current) return;
    const node = root.current,
      box = tip.current;
    const fit = () => {
      const r = node.getBoundingClientRect();
      const x =
        r.left + (r.width * (index + (line ? 0.5 : 0.375))) / points.length;
      const y = r.top - box.offsetHeight - 9;
      box.style.left =
        Math.max(
          8,
          Math.min(x - box.offsetWidth / 2, innerWidth - box.offsetWidth - 8),
        ) + 'px';
      box.style.top =
        Math.max(
          8,
          Math.min(
            y >= 8 ? y : r.bottom + 9,
            innerHeight - box.offsetHeight - 8,
          ),
        ) + 'px';
    };
    if (box.showPopover && !box.matches(':popover-open')) box.showPopover();
    fit();
    const dismiss = (e: Event) => {
      if (!node.contains(e.target as Node)) setActive(null);
    };
    document.addEventListener('pointerdown', dismiss);
    window.addEventListener('resize', fit);
    function handleScroll(e: Event) {
      const rect = node.getBoundingClientRect();
      if (
        document.activeElement === node &&
        rect.bottom > 0 &&
        rect.top < innerHeight
      )
        fit();
      else dismiss(e);
    }
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('resize', fit);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [visible, index, point, line, points.length]);
  if (!point) return <small>No readings</small>;
  const inspect = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setActive(
      Math.max(
        0,
        Math.min(
          last,
          Math.floor(((e.clientX - rect.left) * points.length) / rect.width),
        ),
      ),
    );
  };
  const x = (i: number) => ((i + 0.5) * 160) / points.length;
  const y = (i: number) => 48 - 4.6 * (points[i]?.level ?? 0);
  return (
    <div
      ref={root}
      className={`relative min-w-0 cursor-crosshair [touch-action:pan-y] [&>svg]:block [&>svg]:w-full [&>svg]:h-full motion:[&_g]:[transition:opacity_.12s]
    focus-visible:[outline:2px_solid_var(--action-fill)] focus-visible:[outline-offset:3px] ${className}`}
      tabIndex={0}
      role="slider"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={last + 1}
      aria-valuenow={index + 1}
      aria-valuetext={[
        point.stamp,
        ...point.rows.map((row) => row.join(' ')),
      ].join(', ')}
      onFocus={() => setActive((v) => v ?? last)}
      onBlur={() => setActive(null)}
      onPointerDown={inspect}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse') inspect(e);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setActive(null);
      }}
      onKeyDown={(e) => {
        const keys: Record<string, number> = {
          ArrowRight: index + 1,
          ArrowUp: index + 1,
          ArrowLeft: index - 1,
          ArrowDown: index - 1,
          Home: 0,
          End: last,
        };
        if (e.key === 'Escape' && visible) {
          e.preventDefault();
          setActive(null);
        }
        const target = Object.hasOwn(keys, e.key) ? keys[e.key] : undefined;
        if (target !== undefined) {
          e.preventDefault();
          setActive(Math.max(0, Math.min(last, target)));
        }
      }}
    >
      {line ? (
        <svg
          className="metric-line"
          viewBox="0 0 160 50"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {points.map((p, i) =>
            p.level == null ? null : (
              <g
                key={i}
                data-tone={p.tone}
                opacity={visible && index !== i ? 0.56 : 1}
              >
                {i > 0 && points[i - 1]?.level != null && (
                  <line x1={x(i - 1)} y1={y(i - 1)} x2={x(i)} y2={y(i)} />
                )}
                <circle
                  cx={x(i)}
                  cy={y(i)}
                  r={visible && index === i ? 2 : 1.15}
                />
              </g>
            ),
          )}
        </svg>
      ) : (
        <BlockGraph
          columns={points}
          animate={animate}
          active={visible ? index : undefined}
        />
      )}
      {points.map(
        (p, i) =>
          p.marker && (
            <span
              key={i}
              aria-hidden="true"
              className={`absolute top-0 bottom-0 [border-inline-start:1px_dashed_var(--text)] pointer-events-none
      before:content-[''] before:block before:w-[6px] before:h-[6px] before:bg-text before:[transform:translate(-57%,0)_rotate(45deg)] before:[outline:1px_solid_var(--panel)]`}
              style={{ left: ((i + 0.375) * 100) / points.length + '%' }}
            />
          ),
      )}
      {visible &&
        root.current &&
        createPortal(
          <div
            className="reading-tip"
            popover="manual"
            ref={tip}
            aria-hidden="true"
          >
            {point.stamp && <strong>{point.stamp}</strong>}
            {point.rows.map(([name, value]) => (
              <div key={name}>
                <span>{name}</span>
                <b>{value}</b>
              </div>
            ))}
          </div>,
          root.current.closest('dialog') ?? document.body,
        )}
    </div>
  );
}

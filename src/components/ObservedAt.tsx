import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { exactTime } from '../shared/time.ts';
import { ageLabel } from '../shared/monitoring.ts';

// Keep the age in flow while the precision view floats above the card.
export function ObservedAt({
  at,
  label = 'Checked',
}: {
  at: number;
  label?: string;
}) {
  const [open, show] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const exact = exactTime(at);
  useLayoutEffect(() => {
    const anchor = button.current,
      tip = popup.current;
    if (!open || !anchor || !tip) return;
    const position = () => {
      const rect = anchor.getBoundingClientRect();
      const above = rect.top - tip.offsetHeight - 6;
      tip.style.left =
        Math.max(8, Math.min(rect.left, innerWidth - tip.offsetWidth - 8)) +
        'px';
      tip.style.top =
        Math.max(
          8,
          Math.min(
            above > 8 ? above : rect.bottom + 6,
            innerHeight - tip.offsetHeight - 8,
          ),
        ) + 'px';
    };
    if (tip.showPopover && !tip.matches(':popover-open')) tip.showPopover();
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [open, exact]);
  return (
    <>
      <button
        ref={button}
        type="button"
        className="max-w-full min-w-[min(100%,7ch)] tabular-nums p-0 [border:0] [background:none] [font:inherit] [color:inherit] [text-align:inherit] [overflow-wrap:anywhere] cursor-pointer hover:underline focus-visible:underline"
        aria-label={label + ' ' + exact}
        onFocus={() => show(true)}
        onClick={() => show(true)}
        onBlur={() => show(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') show(false);
        }}
      >
        <time dateTime={new Date(at).toISOString()}>{ageLabel(at)}</time>
      </button>
      {open &&
        createPortal(
          <div
            className="reading-tip"
            ref={popup}
            popover="manual"
            aria-hidden="true"
          >
            {exact}
          </div>,
          button.current?.closest('dialog') ?? document.body,
        )}
    </>
  );
}

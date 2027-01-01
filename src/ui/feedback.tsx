import { brandName } from '../shared/brand.ts';
/* One heartbeat on a handheld screen: a stepped trace a short yellow blip runs along. */
const pulseTrace = 'M0 14H30V10H36V20H42V4H48V14H56V12H62V14H96';

export function Loading({
  label,
  inline = false,
}: {
  label?: string;
  inline?: boolean;
}) {
  return (
    <div
      className={
        'pixel-loader' + (inline ? ' inline-loader' : ' screen-loader')
      }
      role="status"
    >
      <svg
        className="pixel-pulse"
        viewBox="0 0 96 24"
        width="96"
        height="24"
        aria-hidden="true"
      >
        <path d={pulseTrace} pathLength="100" />
        <path d={pulseTrace} pathLength="100" />
      </svg>
      <span>
        {label ?? (
          <>
            <strong>{brandName}</strong> is loading…
          </>
        )}
      </span>
    </div>
  );
}

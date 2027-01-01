import { useState } from 'react';
import { exactTime } from '../shared/time.ts';
import { ageLabel } from '../shared/monitoring.ts';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '../ui/shadcn/tooltip.tsx';

// The age stays in flow; a shadcn Tooltip shows the exact time on hover,
// focus or tap. Inside a dialog it renders into that dialog's top layer.
export function ObservedAt({
  at,
  label = 'Checked',
}: {
  at: number;
  label?: string;
}) {
  const [dialog, setDialog] = useState<HTMLElement | null>(null);
  const exact = exactTime(at);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          ref={(node) => setDialog(node?.closest('dialog') ?? null)}
          type="button"
          className="max-w-full min-w-[min(100%,7ch)] cursor-pointer border-0 bg-transparent p-0 text-inherit tabular-nums [font:inherit] [overflow-wrap:anywhere] [text-align:inherit] hover:underline focus-visible:underline"
          aria-label={label + ' ' + exact}
        >
          <time dateTime={new Date(at).toISOString()}>{ageLabel(at)}</time>
        </button>
      </TooltipTrigger>
      <TooltipContent container={dialog}>{exact}</TooltipContent>
    </Tooltip>
  );
}

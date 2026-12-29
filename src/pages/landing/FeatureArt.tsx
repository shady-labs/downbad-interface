import { BlockGraph, usageTone } from '../../ui/BlockGraph.tsx';

export function FeatureTrace() {
  return (
    <BlockGraph
      columns={Array.from({ length: 24 }, (_, index) => {
        const down = index === 7 || index === 8 || index === 16;
        return { level: down ? 1 : 10, tone: down ? 'down' : 'healthy' };
      })}
    />
  );
}

export function ResourceMeters() {
  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)] content-center gap-[.4rem] h-[6.5rem] rounded-(--radius-panel)"
      id="meters"
    >
      {(
        [
          ['CPU', 32],
          ['Memory', 66],
          ['Disk', 48],
        ] as const
      ).map(([name, value]) => (
        <div
          className="flex items-center gap-2 text-[.7rem] [&_svg]:flex-1 [&_svg]:h-[1.8rem] [&_svg]:min-w-0 [&_svg]:text-(--graph)"
          key={name}
        >
          <b className="w-12 font-[400]">{name}</b>
          <BlockGraph
            columns={Array.from({ length: 24 }, (_, index) => {
              const percent =
                value +
                (name === 'Disk' ? 0 : 10 * Math.sin((index - 23) * 0.6));
              return { level: percent / 10, tone: usageTone(percent) };
            })}
          />
          {value}%
        </div>
      ))}
    </div>
  );
}

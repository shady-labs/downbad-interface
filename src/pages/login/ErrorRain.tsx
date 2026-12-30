import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  clearRows,
  completeRows,
  labelCell,
  plan,
  route,
  shapes,
  type Block,
  type Frame,
  type Move,
  type Point,
  type Tone,
} from './tetris.ts';

type Codes = [number, ...number[]];
const warnings: Codes = [400, 401, 408, 409, 422, 429];
const failures: Codes = [403, 404, 500, 502, 503, 504];
/** Fixed colour per status: 200 green, 403/404/5xx red, 400/408/429 yellow, 401/409/422 purple. */
export const toneOf = (code: number): Tone =>
  code === 200
    ? 'green'
    : code === 403 || code === 404 || code >= 500
      ? 'red'
      : code === 400 || code === 408 || code === 429
        ? 'yellow'
        : 'purple';
const choose = (values: Codes) =>
  values[Math.floor(Math.random() * values.length)] ?? values[0];
function shuffle(values: number[]) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  } // 0 <= j <= i < length
  return result;
}
type Active = {
  id: number;
  move: Move;
  code: number;
  tone: Tone;
  frames: Frame[];
  step: number;
};
const GRAVITY = 230,
  FAST = 38,
  SPAWN = 520,
  LOCK = 260,
  CLEAR = 480;

/** Decorative autoplay: every frame sits on the grid, and each piece carries its own status code. */
export function ErrorRain() {
  const gridId = useId(),
    host = useRef<HTMLDivElement>(null),
    sequence = useRef(0);
  const pieceBag = useRef<number[]>([]),
    codeBag = useRef<number[]>([]);
  const [size, setSize] = useState({
    width: 0,
    height: 0,
    columns: 0,
    rows: 0,
    limit: 0,
    copyTop: 0,
    copyBottom: 0,
    copyRight: 0,
  });
  const [board, setBoard] = useState<Block[]>([]);
  const [active, setActive] = useState<Active>();
  const [landed, setLanded] = useState<number>();
  const [lines, setLines] = useState<number[]>([]);
  const [paused, setPaused] = useState(false),
    [reduced, setReduced] = useState(false),
    [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const motion = () => setReduced(media.matches),
      visibility = () => setHidden(document.hidden);
    motion();
    media.addEventListener('change', motion);
    document.addEventListener('visibilitychange', visibility);
    const scene = host.current?.parentElement,
      heading = scene?.querySelector('.auth-copy');
    const measure = () => {
      if (!scene) return;
      const bounds = scene.getBoundingClientRect(),
        width = scene.clientWidth,
        height = scene.clientHeight;
      const rows = Math.max(1, Math.round(height / 40)),
        cellHeight = height / rows;
      const box = heading?.getBoundingClientRect(),
        copyBottom = (box?.bottom ?? bounds.top) - bounds.top,
        copyTop = (box?.top ?? bounds.top) - bounds.top;
      // Grid rows (counted from the bottom) that the headline and intro cover.
      setSize({
        width,
        height,
        columns: Math.round(width / 40),
        rows,
        copyTop: Math.floor((height - copyBottom) / cellHeight),
        copyBottom: Math.ceil((height - copyTop) / cellHeight),
        copyRight: Math.ceil(
          ((box?.right ?? bounds.left) - bounds.left) /
            (width / Math.max(1, Math.round(width / 40))),
        ),
        limit: cellHeight
          ? Math.max(
              0,
              Math.min(6, Math.floor((height - copyBottom - 24) / cellHeight)),
            )
          : 0,
      });
    };
    const observer = new ResizeObserver(measure);
    if (scene) observer.observe(scene);
    if (heading) observer.observe(heading);
    measure();
    return () => {
      observer.disconnect();
      media.removeEventListener('change', motion);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  useEffect(() => {
    setBoard([]);
    setActive(undefined);
    setLines([]);
    setLanded(undefined);
  }, [size.width, size.height, size.limit]);
  const running =
    !paused && !reduced && !hidden && size.columns >= 4 && size.limit >= 3;

  // Spawn the next piece once the board is settled.
  useEffect(() => {
    if (!running || active || lines.length) return;
    const timer = setTimeout(() => {
      if (!pieceBag.current.length)
        pieceBag.current = shuffle([0, 1, 2, 3, 4, 5, 6]);
      const move = plan(
        board,
        size.columns,
        size.limit,
        Math.random,
        pieceBag.current.pop(),
      );
      if (!move) {
        setBoard([]);
        return;
      }
      // One failure in each four-code bag keeps red from dominating the scene.
      if (!codeBag.current.length)
        codeBag.current = shuffle([
          choose(warnings),
          choose(warnings),
          choose(warnings),
          choose(failures),
        ]);
      const code = move.rows.length ? 200 : codeBag.current.pop()!;
      setActive({
        id: sequence.current++,
        move,
        code,
        tone: toneOf(code),
        frames: route(move, size.columns, size.rows, size.limit),
        step: -1,
      });
    }, SPAWN);
    return () => clearTimeout(timer);
  }, [running, active, lines, board, size]);

  // Gravity: one grid row per tick, faster once a hard drop starts, then lock.
  useEffect(() => {
    if (!running || !active) return;
    const next = active.frames[active.step + 1];
    const timer = setTimeout(
      () => {
        if (next) {
          setActive({ ...active, step: active.step + 1 });
          return;
        }
        const { move, id, code, tone } = active;
        const locked = [
          ...board,
          ...move.cells.map((p) => ({
            x: p.x + move.x,
            y: p.y + move.y,
            piece: id,
            code,
            tone,
          })),
        ];
        setBoard(locked);
        setActive(undefined);
        setLanded(id);
        setLines(completeRows(locked, size.columns));
      },
      next?.fast ? FAST : GRAVITY,
    );
    return () => clearTimeout(timer);
  }, [running, active, board, size.columns]);

  useEffect(() => {
    if (landed === undefined) return;
    const timer = setTimeout(() => setLanded(undefined), LOCK);
    return () => clearTimeout(timer);
  }, [landed]);
  useEffect(() => {
    if (!lines.length || paused || hidden) return;
    const timer = setTimeout(() => {
      setBoard((current) => clearRows(current, lines));
      setLines([]);
    }, CLEAR);
    return () => clearTimeout(timer);
  }, [lines, paused, hidden]);

  const staticBoard = useMemo(() => {
    if (size.columns < 4 || size.limit < 3) return [];
    let cells: Block[] = [];
    const openings = [
      [1, 429],
      [4, 503],
      [0, 401],
      [6, 404],
      [3, 422],
    ] as const;
    for (const [i, [kind, failure]] of openings.entries()) {
      const move = plan(cells, size.columns, size.limit, () => 0.37, kind);
      if (!move) break;
      const code = move.rows.length ? 200 : failure;
      cells = clearRows(
        [
          ...cells,
          ...move.cells.map((p) => ({
            x: p.x + move.x,
            y: p.y + move.y,
            piece: i,
            code,
            tone: toneOf(code),
          })),
        ],
        move.rows,
      );
    }
    return cells;
  }, [size.columns, size.limit]);

  const cells = reduced ? staticBoard : board;
  const cw = size.width / Math.max(1, size.columns),
    ch = size.height / Math.max(1, size.rows);
  const top = (y: number) => (size.rows - 1 - y) * ch;
  const font = Math.max(9, Math.min(cw, ch) * 0.3);
  const labels = new Map<number, Point>();
  for (const id of new Set(cells.map((c) => c.piece)))
    labels.set(id, labelCell(cells.filter((c) => c.piece === id)));
  const frame =
    active && active.step >= 0 ? active.frames[active.step] : undefined;
  const fallingShape =
    active && frame ? shapes[active.move.kind]?.[frame.rotation] : undefined;
  const falling =
    frame && fallingShape
      ? fallingShape.map((p) => ({ x: p.x + frame.x, y: p.y + frame.y }))
      : [];
  const fallingLabel = falling.length ? labelCell(falling) : undefined;
  const ghost =
    active && frame && frame.y > active.move.y + 1
      ? active.move.cells.map((p) => ({
          x: p.x + active.move.x,
          y: p.y + active.move.y,
        }))
      : [];

  // Pieces fade while they pass behind the headline so the copy stays readable.
  const behindCopy = falling.some(
    (p) => p.y >= size.copyTop && p.y < size.copyBottom && p.x < size.copyRight,
  );
  function block(p: Point, key: string, className: string, code?: number) {
    return (
      <ErrorTile
        key={key}
        x={p.x * cw}
        y={top(p.y)}
        width={cw}
        height={ch}
        className={className}
        code={code}
        fontSize={font}
        column={p.x}
        row={p.y}
      />
    );
  }
  const same = (a: Point, b?: Point) => !!b && a.x === b.x && a.y === b.y;
  return (
    <>
      <svg
        className="auth-console-grid absolute inset-0 w-full h-full pointer-events-none"
        viewBox={`0 0 ${Math.max(1, size.columns) * 40} ${Math.max(1, size.rows) * 40}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id={gridId}
            width="40"
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <path d="M40 0H0V40" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${gridId})`} />
      </svg>
      <div
        className="absolute inset-0 z-0 overflow-hidden pointer-events-none"
        ref={host}
        aria-hidden="true"
      >
        {size.width > 0 && (
          <svg
            className="tetris-board absolute left-0 bottom-0 overflow-hidden"
            viewBox={`0 0 ${size.width} ${size.height}`}
            width={size.width}
            height={size.height}
          >
            {ghost.map((p) => (
              <rect
                key={'g' + p.x + ',' + p.y}
                x={p.x * cw + 3}
                y={top(p.y) + 3}
                width={cw - 6}
                height={ch - 6}
                className={'tetris-ghost ' + active!.tone}
              />
            ))}
            {cells.map((c) =>
              block(
                c,
                c.x + ',' + c.y,
                'tetris-cell ' +
                  c.tone +
                  (!reduced && lines.includes(c.y) ? ' line-complete' : '') +
                  (c.piece === landed ? ' just-landed' : ''),
                same(c, labels.get(c.piece)) ? c.code : undefined,
              ),
            )}
            {active &&
              falling.map((p) =>
                block(
                  p,
                  'f' + p.x + ',' + p.y,
                  'tetris-piece falling ' +
                    active.tone +
                    (behindCopy ? ' behind-copy' : ''),
                  same(p, fallingLabel) ? active.code : undefined,
                ),
              )}
          </svg>
        )}
      </div>
      {!reduced && (
        <button
          type="button"
          className={`absolute top-6 right-6 z-2 grid place-items-center size-8 p-[.45rem] border border-solid border-line rounded-[2px]
      bg-background text-muted hover:text-text hover:border-(--console-purple) focus-visible:[outline:2px_solid_var(--focus)] focus-visible:[outline-offset:2px]`}
          aria-label={
            paused ? 'Play falling error tiles' : 'Pause falling error tiles'
          }
          title={paused ? 'Play animation' : 'Pause animation'}
          onClick={() => setPaused(!paused)}
        >
          <svg
            className="h-[.85rem] w-[.85rem]"
            viewBox="0 0 16 16"
            aria-hidden="true"
            fill="currentColor"
          >
            {paused ? (
              <path d="m5 3 8 5-8 5Z" />
            ) : (
              <path d="M4 3h3v10H4zm5 0h3v10H9z" />
            )}
          </svg>
        </button>
      )}
    </>
  );
}

/** One bevelled grid tile, optionally carrying its status code. */
export function ErrorTile({
  x,
  y,
  width,
  height,
  className,
  code,
  fontSize,
  column,
  row,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  className: string;
  code: number | undefined;
  fontSize: number;
  column: number;
  row: number;
}) {
  return (
    <g className={className} data-x={column} data-row={row}>
      <rect
        x={x + 1.5}
        y={y + 1.5}
        width={width - 3}
        height={height - 3}
        className={code === undefined ? 'error-cell' : 'error-cell error-core'}
      />
      <path
        d={`M${x + 3.5} ${y + height - 3.5}V${y + 3.5}H${x + width - 3.5}`}
        className="error-cell-shine"
      />
      <path
        d={`M${x + 3.5} ${y + height - 3.5}H${x + width - 3.5}V${y + 3.5}`}
        className="error-cell-shadow"
      />
      {code !== undefined && (
        <text
          x={x + width / 2}
          y={y + height / 2}
          textAnchor="middle"
          dominantBaseline="central"
          style={{ fontSize }}
        >
          {code}
        </text>
      )}
    </g>
  );
}

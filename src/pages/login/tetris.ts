export type Point = { x: number; y: number };
export type Tone = 'red' | 'yellow' | 'purple' | 'green';
export type Block = Point & { piece: number; code: number; tone: Tone };
const bases: Point[][] = [
  [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 3, y: 0 },
  ],
  [
    { x: 0, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: 2 },
    { x: 1, y: 0 },
  ],
  [
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 1, y: 2 },
    { x: 0, y: 0 },
  ],
  [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 1, y: 1 },
  ],
  [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
  ],
  [
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
  ],
  [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
  ],
];
function normalize(cells: Point[]): Point[] {
  const minX = Math.min(...cells.map((p) => p.x)),
    minY = Math.min(...cells.map((p) => p.y));
  return cells
    .map((p) => ({ x: p.x - minX, y: p.y - minY }))
    .sort((a, b) => a.y - b.y || a.x - b.x);
}
export const shapes = bases.map((base) => {
  const variants: Point[][] = [];
  let cells = base;
  for (let i = 0; i < 4; i++) {
    cells = normalize(cells);
    if (!variants.some((v) => JSON.stringify(v) === JSON.stringify(cells)))
      variants.push(cells);
    cells = cells.map((p) => ({ x: -p.y, y: p.x }));
  }
  return variants;
});
export function completeRows(board: Point[], width: number): number[] {
  const counts = new Map<number, number>();
  for (const p of board) counts.set(p.y, (counts.get(p.y) ?? 0) + 1);
  return [...counts]
    .filter(([, count]) => count === width)
    .map(([row]) => row)
    .sort((a, b) => a - b);
}
export function clearRows<T extends Point>(board: T[], rows: number[]): T[] {
  return board
    .filter((p) => !rows.includes(p.y))
    .map((p) => ({ ...p, y: p.y - rows.filter((row) => row < p.y).length }));
}
export function drop(
  board: Point[],
  width: number,
  cells: Point[],
  x: number,
): number | undefined {
  if (cells.some((p) => p.x + x < 0 || p.x + x >= width)) return;
  const occupied = new Set(board.map((p) => p.x + ',' + p.y));
  let y = Math.max(0, ...board.map((p) => p.y + 1));
  while (
    cells.every(
      (p) => p.y + y - 1 >= 0 && !occupied.has(p.x + x + ',' + (p.y + y - 1)),
    )
  )
    y--;
  return y;
}
function quality(board: Point[], width: number) {
  const heights = Array.from({ length: width }, () => 0),
    occupied = new Set(board.map((p) => p.x + ',' + p.y));
  for (const p of board) heights[p.x] = Math.max(heights[p.x] ?? 0, p.y + 1);
  let holes = 0;
  for (const [x, columnHeight] of heights.entries())
    for (let y = 0; y < columnHeight; y++)
      if (!occupied.has(x + ',' + y)) holes++;
  const height = Math.max(0, ...heights);
  const bump = heights
    .slice(1)
    .reduce((sum, h, i) => sum + Math.abs(h - (heights[i] ?? 0)), 0);
  return {
    holes,
    height,
    score:
      -holes * 120 -
      height * 4 -
      heights.reduce((sum, h) => sum + h, 0) * 0.8 -
      bump * 0.8,
  };
}
export type Move = {
  kind: number;
  cells: Point[];
  x: number;
  y: number;
  rows: number[];
  score: number;
  holes: number;
  height: number;
};
/** Autoplay chooses rotations/positions; collision and full-row rules remain ordinary Tetris. */
export function plan(
  board: Point[],
  width: number,
  maxRows: number,
  random: () => number = Math.random,
  requestedKind?: number,
): Move | undefined {
  const moves: Move[] = [];
  for (const [kind, variants] of shapes.entries())
    for (const cells of variants) {
      const pieceWidth = Math.max(...cells.map((p) => p.x)) + 1;
      for (let x = 0; x <= width - pieceWidth; x++) {
        const y = drop(board, width, cells, x);
        if (y === undefined || cells.some((p) => p.y + y >= maxRows)) continue;
        const locked = [
          ...board,
          ...cells.map((p) => ({ x: p.x + x, y: p.y + y })),
        ];
        const rows = completeRows(locked, width),
          q = quality(clearRows(locked, rows), width);
        moves.push({
          kind,
          cells,
          x,
          y,
          rows,
          ...q,
          score: q.score + rows.length * 100,
        });
      }
    }
  if (!moves.length) return;
  const current = quality(board, width),
    requested = requestedKind ?? Math.floor(random() * shapes.length);
  const danger = current.height >= maxRows - 1 || current.holes > 2;
  // Early play follows the shuffled shape, including imperfect placements.
  // Rescue planning is reserved for a crowded board, not every easy line.
  let pool = danger ? moves.filter((m) => m.rows.length > 0) : [];
  if (!pool.length) {
    const preferred = moves.filter(
      (m) => m.kind === requested && m.holes <= current.holes + 1,
    );
    const safe = moves.filter((m) => m.holes <= current.holes);
    pool =
      !danger && preferred.length
        ? preferred
        : safe.length
          ? safe
          : preferred.length
            ? preferred
            : moves;
  }
  const best = Math.max(...pool.map((m) => m.score));
  const choices = pool.filter((m) => m.score >= best - (danger ? 1 : 8));
  return choices[
    Math.min(choices.length - 1, Math.floor(random() * choices.length))
  ];
}

export const widthOf = (cells: Point[]) =>
  Math.max(...cells.map((p) => p.x)) + 1;
export const rotationOf = (kind: number, cells: Point[]) =>
  (shapes[kind] ?? []).findIndex(
    (v) => JSON.stringify(v) === JSON.stringify(normalize(cells)),
  );
/** One rendered step of the active piece: grid position, orientation and whether it is hard-dropping. */
export type Frame = { rotation: number; x: number; y: number; fast: boolean };

/**
 * Grid-true path from above the scene to the planned resting place. Each frame
 * moves down one row and applies at most one rotation or one column shift, all
 * finished above the stack, so the piece never overlaps settled cells.
 */
export function route(
  move: Move,
  width: number,
  rows: number,
  limit: number,
  random: () => number = Math.random,
): Frame[] {
  const variants = shapes[move.kind] ?? [],
    count = variants.length,
    goal = rotationOf(move.kind, move.cells);
  // Every rotation below is reduced modulo `count`, so it always names an existing variant.
  const widthAt = (rotation: number) => widthOf(variants[rotation]!);
  const clampX = (x: number, rotation: number) =>
    Math.max(0, Math.min(width - widthAt(rotation), x));
  const room = Math.max(0, rows - limit - 1);
  let turns = count > 1 ? 1 + Math.floor(random() * Math.min(2, count - 1)) : 0;
  let rotation = (goal - turns + count) % count;
  let x = clampX(move.x + Math.round((random() * 2 - 1) * 3), rotation);
  // Rotating keeps the piece centred, which can move its origin by a column.
  const simulate = () => {
    let r = rotation,
      px = x;
    for (let i = 0; i < turns; i++) {
      const next = (r + 1) % count;
      px = clampX(px + Math.round((widthAt(r) - widthAt(next)) / 2), next);
      r = next;
    }
    return Math.abs(move.x - px);
  };
  if (turns + simulate() > room) {
    turns = 0;
    rotation = goal;
    x = move.x;
  }
  const actions: ('turn' | 'left' | 'right')[] = Array(turns).fill('turn');
  const frames: Frame[] = [];
  let y = rows,
    shifted = false;
  const fastDrop = random() < 0.35;
  while (y > move.y) {
    y--;
    let action = actions.shift();
    if (action === 'turn') {
      const next = (rotation + 1) % count;
      x = clampX(x + Math.round((widthAt(rotation) - widthAt(next)) / 2), next);
      rotation = next;
    } else if (!action && !shifted && x !== move.x && y < rows - 1) {
      x += Math.sign(move.x - x);
      action = move.x > x ? 'right' : 'left';
    }
    if (!actions.length && x === move.x) shifted = true;
    frames.push({
      rotation,
      x,
      y,
      fast: fastDrop && shifted && rotation === goal && y < rows - 3,
    });
  }
  return frames;
}

/** The label sits in the cell nearest the piece's centre; ties prefer lower, then left. */
export function labelCell(cells: Point[]): Point {
  const cx = cells.reduce((s, p) => s + p.x, 0) / cells.length,
    cy = cells.reduce((s, p) => s + p.y, 0) / cells.length;
  const order = (a: Point, b: Point) =>
    Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy) ||
    a.y - b.y ||
    a.x - b.x;
  // Keeps the first of equally ranked cells, exactly like a stable sort would.
  return cells.reduce((best, p) => (order(p, best) < 0 ? p : best));
}

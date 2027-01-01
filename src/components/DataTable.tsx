import type { ReactNode } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../ui/shadcn/card.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/shadcn/table.tsx';

// A titled record list: shadcn Card around a shadcn Table. On phones each row
// stacks, and every cell shows its column name (see .data-table in
// dashboard.css).
export function DataTable({
  title,
  columns,
  rows,
  action,
  description,
  empty = 'No records yet.',
}: {
  title: string;
  columns: string[];
  rows: { id: string; cells: ReactNode[] }[];
  /** The list's own action, such as Add service, on the title's row. */
  action?: ReactNode;
  /** One line under the title, such as how records get here. */
  description?: ReactNode;
  /** What an empty list says, in the list's own words. */
  empty?: string;
}) {
  return (
    <Card>
      <CardHeader className="grid-cols-[1fr_auto] grid-rows-1 items-center">
        <CardTitle>
          {title}{' '}
          <span className="ml-1 text-sm font-normal text-muted tabular-nums">
            {rows.length}
          </span>
        </CardTitle>
        {action}
        {description && (
          <div className="col-span-full grid gap-2 text-sm text-muted">
            {description}
          </div>
        )}
      </CardHeader>
      <CardContent className="px-3">
        {rows.length ? (
          <Table className="data-table" aria-label={title}>
            <TableHeader>
              <TableRow>
                {/* The buttons say what they do, so the actions column keeps
                    its name for screen readers only and sits right-aligned. */}
                {columns.map((column) =>
                  column === 'Actions' ? (
                    <TableHead key={column} scope="col" className="text-right">
                      <span className="sr-only">{column}</span>
                    </TableHead>
                  ) : (
                    <TableHead key={column} scope="col">
                      {column}
                    </TableHead>
                  ),
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ id, cells }) => (
                <TableRow key={id}>
                  {cells.map((cell, index) => (
                    <TableCell
                      key={columns[index]}
                      className={
                        columns[index] === 'Actions' ? 'action-col' : undefined
                      }
                    >
                      <span className="cell-label">{columns[index]}</span>
                      <div className="cell-value">{cell}</div>
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="hint px-2">{empty}</p>
        )}
      </CardContent>
    </Card>
  );
}

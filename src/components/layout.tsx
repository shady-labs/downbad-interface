import type { ReactNode } from 'react';
export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-title">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h1 className="page-heading">{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </header>
  );
}

export function Table({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: string[];
  rows: { id: string; cells: ReactNode[] }[];
}) {
  return (
    <section className="card">
      <div className="table-header">
        <h2 className="card-title">{title}</h2>
        <span className="metric">{rows.length}</span>
      </div>
      {rows.length ? (
        <div className="table-wrap">
          <table className="data-table" aria-label={title}>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ id, cells }) => (
                <tr key={id}>
                  {cells.map((cell, index) => (
                    <td
                      key={columns[index]}
                      className={
                        columns[index] === 'Actions' ? 'action-col' : undefined
                      }
                    >
                      <span className="cell-label">{columns[index]}</span>
                      <div className="cell-value">{cell}</div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="card-body hint">No records yet.</p>
      )}
    </section>
  );
}

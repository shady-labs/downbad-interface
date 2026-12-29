// Match the Delhi share card. Each square on the route represents one request.
export function DelhiSkyline() {
  return (
    <svg
      className="sky"
      aria-hidden="true"
      viewBox="0 0 320 162"
      shapeRendering="crispEdges"
    >
      <defs>
        <path id="spark" d="M-2 -7h4v5h5v4H2v5h-4V2h-5v-4h5z" />
        <path
          id="dome"
          d="M0 0v-20h-2v-2h2v-4h2v-3h3v-3h3v-4h2v4h3v3h3v3h2v4h2v2h-2V0h-4v-16h-3V0H7v-16H4V0z"
        />
      </defs>
      <g fill="var(--console-purple-panel)">
        <path d="M8 147v-12h10v-9h12v-13h12v6h7V97h5v-5h8v5h5v17h14v-8h21v10h11v31ZM210 147v-35h14v-11h14v14h7v-5h15v-6h12v7h9v15h8v-9h11v14h12v16z" />
        <use href="#dome" x="255" y="110" />
        <use href="#dome" x="72" y="120" />
        <path d="M89 115v-16h2V80h-2v-2h3V65h1v-6h2v6h1v13h3v2h-2v19h2v16z" />
      </g>
      <g fill="var(--violet)" opacity=".28">
        <path d="M22 147v-8h10v-11h6v6h9v-8h9v-13h9v14h6v-5h9v3h6v-8h12v-10h6v-8h6v11h16v37zM199 147v-40h11v-9h4v-5h7v5h4v24h7v-9h6v-5h4v5h5v18h14v-11h10v7h9v9h11v11z" />
      </g>
      <path
        fill="var(--violet)"
        d="M13 147h298v2H13zM33 153h21v2H33zM70 153h188v2H70zM273 153h15v2h-15z"
      />
      <path
        fill="var(--gold)"
        d="M56 111h3v3h-3zm0 6h3v3h-3zm19 13h3v3h-3zm-42 8h3v3h-3zm201-15h3v3h-3zm6 0h3v3h-3zm-6 7h3v3h-3zm32-1h3v3h-3zm9 8h3v3h-3z"
      />
      <g fill="var(--violet)">
        <use href="#spark" x="25" y="70" />
        <use href="#spark" x="290" y="95" />
        <path d="M83 9h3v3h-3zM113 56h3v3h-3zM228 61h3v3h-3zM257 19h4v4h-4zM45 84h3v3h-3z" />
      </g>
      <g fill="var(--gold)">
        <use href="#spark" x="67" y="49" />
        <use href="#spark" x="226" y="20" />
        <path d="M41 29h3v3h-3zM205 46h3v3h-3zM107 88h3v3h-3zM306 37h3v3h-3z" />
      </g>
      <path
        d="M14 46h17V17h75v21h28V9h58v32h57v17h42V31"
        fill="none"
        stroke="var(--violet)"
        strokeWidth="1.25"
        strokeDasharray="4 3"
      />
      {[
        [31, 17],
        [163, 9],
        [249, 58],
      ].map(([x, y], i) => (
        <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
          <path className="node" d="M-6-6h12V6H-6Z" />
          <path fill="var(--bg)" d="M-2-2h4v4h-4Z" />
        </g>
      ))}
      <path fill="var(--gold)" d="M9 41h10v10H9zM286 26h10v10h-10z" />
      {/* Gateway, outlined against the grid with the arch left open. */}
      <g transform="translate(161 146)">
        <path
          fill="var(--violet)"
          d="M-51 0v-6h5v-9h4v-41h3v-30h-5v-6h5v-13h8v-7h14v-5h34v5h14v7h8v13h5v6h-5v30h3v41h4v9h5v6H16v-36h-3v-6H8v-4H-8v4h-5v6h-3V0Z"
        />
        <path
          fill="var(--gold)"
          d="M-45-6v-6h6v-42h3v-30h-4v-5h6v-12h68v12h6v5h-4v30h3v42h6v6H20v-33h-3v-6h-5v-5H6v-3H-6v3h-6v5h-5v6h-3v33Z"
        />
        <path
          fill="#17151d"
          d="M-29-98h58v8h-58zM-44-86h88v3h-88zM-38-80h76v3h-76zM-31-73h62v3h-62zM-41-57h18v3h-18zM23-57h18v3H23zM-34-50h7v34h-7zM27-50h7v34h-7zM-43-16h23v4h-23zm63 0h23v4H20z"
        />
        <path
          fill="var(--violet)"
          d="M-33-66h8v6h-8zM25-66h8v6h-8zM-35-48h5v30h-5zM26-48h5v30h-5zM-9-64H9v3H-9z"
        />
        <path
          fill="var(--gold)"
          d="M-13-97h1v6h-1zm4 6v-6h1l2 4v-4h1v6h-1l-2-4v4zm7 0v-6h3v1h-2v4h2v1zm3-5h1v4H1zm4-1h1v6H5zm4 6v-5h1v-1h2v1h1v5h-1v-2h-2v2zm1-3h2v-2h-2z"
          fillRule="evenodd"
        />
        <path
          fill="var(--gold)"
          d="M-62-4H62v5H-62zm-15 6H77v3H-77zM-13-116h26v2h-26z"
        />
      </g>
    </svg>
  );
}

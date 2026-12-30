const sprites = {
  website: (
    <>
      <path fill="#17151e" d="M1 1h19v14H1z" />
      <path fill="#614995" d="M1 1h19v3H1z" />
      <path fill="#f7f4e6" d="M2 2h2v1H2zm3 0h2v1H5z" />
      <path d="M1 0h18v1H1zM0 1h1v14H0zm19 0h1v14h-1zM1 4h18v1H1zm0 11h18v1H1z" />
      <path
        fill="#ffd737"
        d="M3 10h5v1H3zm5-2h1v3H8zm1-2h1v2H9zm1 2h1v3h-1zm1 3h1v2h-1zm1 2h1v1h-1zm1-3h1v3h-1zm1 0h8v1h-8z"
      />
    </>
  ),
  server: (
    <>
      <path
        fill="#614995"
        d="M4 0h15v1H4zM3 1h17v1H3zM2 2h19v1H2zM1 9h21v1H1zM3 16h2v1H3zm15 0h2v1h-2z"
      />
      <path d="M4 0h15v1H4zM3 1h1v1H3zm16 0h1v1h-1zM2 2h1v1H2zm18 0h1v1h-1z" />
      {[3, 10].map((y) => (
        <g transform={'translate(1 ' + y + ')'} key={y}>
          <path d="M0 0h21v6H0z" />
          <path fill="#17151e" d="M1 1h19v4H1z" />
          <path fill="#ffd737" d="M2 2h2v2H2zm3 0h2v2H5z" />
          <path
            fill="#f7f4e6"
            d="M12 2h1v2h-1zm2 0h1v2h-1zm2 0h1v2h-1zm2 0h1v2h-1z"
          />
        </g>
      ))}
    </>
  ),
  project: (
    <>
      <path d="M5 6h2v6H5z" />
      <path
        fill="#ffd737"
        className="light:fill-[#946600]"
        d="M7 10h7v1H7zm6-1h3v1h-3zm2-1h2v1h-2zm1-1h2v1h-2z"
      />
      {[
        [3, 0],
        [3, 12],
        [15, 1],
      ].map(([x, y]) => (
        <g
          key={y}
          transform={'translate(' + x + ' ' + y + ')'}
          fill={x === 15 ? '#ffd737' : undefined}
          className={x === 15 ? 'light:fill-[#946600]' : undefined}
        >
          <path
            fillRule="evenodd"
            d="M1 0h4v1h1v4H5v1H1V5H0V1h1zm1 1v1H1v2h1v1h2V4h1V2H4V1z"
          />
        </g>
      ))}
    </>
  ),
};

export function SetupIcon({ name }: { name: keyof typeof sprites }) {
  return (
    <svg
      width="72"
      height="54"
      viewBox="0 0 24 18"
      aria-hidden="true"
      shapeRendering="crispEdges"
      fill="#b599f4"
      className="light:fill-[#8462c4] below-48rem:row-span-2 below-48rem:w-[48px] below-48rem:h-[36px]"
    >
      {sprites[name]}
    </svg>
  );
}

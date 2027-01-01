import { brandName } from '../shared/brand.ts';

// Both marks use the same eight-row pixel grid. Keep the half-pixel
// breathing room between the three syllables in the full wordmark.
const p = 'M0 2h4v1h1v2H4v1H2v2H0z M2 3v2h2V3z';
const n = 'M0 2h4v1h1v4H4V3H2v4H0z';
const i = 'M0 0h2v1H0z M0 2h2v5H0z';
const e = 'M1 2h3v1h1v2H2v1h3v1H1V6H0V3h1z M2 3v1h2V3z';

// With href null the mark is static, for a header that is already home.
export function Brand({ href = '/' }: { href?: string | null }) {
  const marks = (
    <>
      <svg
        className="brand-full"
        viewBox="0 0 48 8"
        aria-hidden="true"
        fillRule="evenodd"
      >
        <path className="brand-gold" d={p} />
        <path transform="translate(6.5)" d={n} />
        <path transform="translate(12.5)" d={i} />
        <path transform="translate(15.5)" d={n} />
        <path transform="translate(21.5)" d={e} />
        <g className="brand-purple">
          <path
            transform="translate(28)"
            d="M2 0h3v1H3v1h1v1H3v4H1V3H0V2h1V1h1z"
          />
          <path transform="translate(34)" d={i} />
          <path
            transform="translate(37)"
            d="M0 2h2v4H1V5H0z M4 2h1v3H4v1H3V5h1z M2 6h1v1H2z"
          />
          <path transform="translate(43)" d={e} />
        </g>
      </svg>
      <svg
        className="brand-short"
        viewBox="0 0 25 8"
        aria-hidden="true"
        fillRule="evenodd"
      >
        <path d={p} />
        <path
          className="brand-gold"
          d="M6 0h3v1H8v5h1v1H6z M22 0h3v7h-3V6h1V1h-1z"
        />
        <path
          transform="translate(10)"
          d="M1 0h3v1h1v5H4v1H1V6h2V4H1V3H0V1h1z M2 1v2h1V1z"
        />
        <path
          className="brand-purple"
          transform="translate(16)"
          d="M0 0h5v1H2v1h2v1h1v3H4v1H0V6h3V3H0z"
        />
      </svg>
    </>
  );
  return href === null ? (
    <span className="brand" role="img" aria-label={brandName}>
      {marks}
    </span>
  ) : (
    <a href={href} className="brand" aria-label={brandName}>
      {marks}
    </a>
  );
}

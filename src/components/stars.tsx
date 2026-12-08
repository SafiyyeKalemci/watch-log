const STAR_PATH =
  "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z";

export const STAR_ON = "#D19A2A";
export const STAR_OFF = "#E6DCCB";

/** One size for every displayed rating on the site (the picker in forms is bigger) */
export const STAR_SIZE = 19;

/** One star; `fill` is 0, 0.5 or 1 */
export function Star({ fill, size }: { fill: number; size: number }) {
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="absolute inset-0">
        <path d={STAR_PATH} fill={STAR_OFF} />
      </svg>
      <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
        <svg aria-hidden viewBox="0 0 24 24" width={size} height={size}>
          <path d={STAR_PATH} fill={STAR_ON} />
        </svg>
      </span>
    </span>
  );
}

/** How full star number `i` (1-5) is for a 1-10 rating */
export function starFill(rating: number, i: number): number {
  return rating >= i * 2 ? 1 : rating === i * 2 - 1 ? 0.5 : 0;
}

/** Five stars, filled up to the rating (stored 1-10, shown with halves) */
export function Stars({ rating, size = STAR_SIZE }: { rating: number; size?: number }) {
  const label = `5 üzerinden ${(rating / 2).toLocaleString("tr-TR")}`;
  return (
    <span role="img" aria-label={`${label} yıldız`} title={label} className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} fill={starFill(rating, i)} size={size} />
      ))}
    </span>
  );
}

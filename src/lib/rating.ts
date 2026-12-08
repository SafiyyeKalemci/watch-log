/** How full star number `i` (1-5) is for a 1-10 rating: 0, 0.5 or 1 */
export function starFill(rating: number, i: number): number {
  return rating >= i * 2 ? 1 : rating === i * 2 - 1 ? 0.5 : 0;
}

/** 7 -> "3,5" */
export function ratingLabel(rating: number): string {
  return (rating / 2).toLocaleString("tr-TR");
}

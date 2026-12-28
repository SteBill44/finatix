/** "1 card", "0 cards", "25 cards". */
export function formatCardCount(count: number | null | undefined): string {
  const n = count ?? 0;
  return n === 1 ? "1 card" : `${n} cards`;
}

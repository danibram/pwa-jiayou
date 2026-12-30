/** A higher retention target brings the next review forward while FSRS still records an assisted Hard. */
export function pinyinRetention(base: number, rating: 'hard' | 'good' | 'easy'): number {
  if (rating === 'easy') return base;
  const target = base + (rating === 'hard' ? 0.02 : 0.01);
  return Math.max(base, Math.min(0.99, Number(target.toFixed(12))));
}

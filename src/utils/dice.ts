export function rollD10(count: number): number[] {
  const safeCount = Math.max(0, Math.floor(count));
  return Array.from({ length: safeCount }, () => Math.floor(Math.random() * 10) + 1);
}

/**
 * Parses user-entered dice like: "1, 5,10" or "1 5 10".
 * Keeps only integers in the range 1..10.
 */
export function parseD10List(input: string): number[] {
  if (!input) return [];
  return input
    .split(/[^0-9]+/g)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => Number(part))
    .filter((n) => Number.isFinite(n) && Number.isInteger(n) && n >= 1 && n <= 10);
}

export function formatDiceList(values: number[]): string {
  return values.join(', ');
}

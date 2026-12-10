/**
 * Convert a 2-letter ISO country code to a flag emoji.
 * e.g. "RO" → "🇷🇴", "DE" → "🇩🇪"
 */
export function countryFlag(code: string | null | undefined): string {
  if (!code || code.length !== 2) return '';
  return String.fromCodePoint(
    ...[...code.toUpperCase()].map(c => 0x1F1E6 + c.charCodeAt(0) - 65),
  );
}

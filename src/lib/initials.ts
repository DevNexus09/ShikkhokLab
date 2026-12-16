/** Up to two initials, e.g. "Nasrin Akter" -> "NA". Works for Bangla names (first code point). */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toUpperCase()
}

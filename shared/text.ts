// Plain-text cleaning shared by every schema.

/** One line of plain text: no tags, no control chars, no em dashes. */
export function cleanText(s: unknown, max: number): string {
  if (typeof s !== 'string') return '';
  return s
    .replace(/<[^>]*>/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[–—]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

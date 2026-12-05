// A one-event calendar file, so a date on YuleCities lands in a real calendar.

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const BS = String.fromCharCode(92);
const esc = (s: string) =>
  s
    .split(BS)
    .join(BS + BS)
    .replace(/[;,]/g, (ch) => BS + ch)
    .replace(/\r?\n/g, `${BS}n`);

export function ics(e: { uid: string; start: string; title: string; url: string; minutes?: number }): string {
  const end = new Date(Date.parse(e.start) + (e.minutes ?? 30) * 60_000).toISOString();
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//YuleCities//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${esc(e.uid)}`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(e.start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(e.title)}`,
    `DESCRIPTION:${esc(e.url)}`,
    `URL:${e.url}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(e.title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

/**
 * "2y 3m" / "5m" / "<1m" since a role started. Whole months, calendar-based: the profile only knows the start month,
 * so anything finer would be false precision. Null for a missing or future date.
 */
export function formatTenure(startedAt, now = new Date()) {
  if (!startedAt) return null;
  const start = new Date(startedAt);
  if (Number.isNaN(start.getTime()) || start > now) return null;
  const months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (months < 1) return '<1m';
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y > 0 && `${y}y`, m > 0 && `${m}m`].filter(Boolean).join(' ');
}

/* ── Profile dates, for the Experience / Education popovers ─────────────────────────────────────────────────────── */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** LinkedIn dates arrive as loose strings ("10/1/2026", "2021"). Unparseable -> null, never a wrong date. */
function parseLoose(value) {
  if (!value) return null;
  const text = String(value).trim();
  // A bare year parses as UTC midnight 1 Jan, which reads as Dec of the year before in zones west of UTC.
  const d = /^\d{4}$/.test(text) ? new Date(Number(text), 0, 1) : new Date(text);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "Oct 2026". */
export function formatMonthYear(value) {
  const d = parseLoose(value);
  return d ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : null;
}

/** "Aug 2025 – Jan 2026" / "Oct 2026 – Present"; null when there is no start and no end. */
export function formatDateRange(start, end) {
  const from = formatMonthYear(start);
  const to = end ? formatMonthYear(end) : 'Present';
  if (!from && !end) return null;
  return `${from || '?'} – ${to || '?'}`;
}

/** "2021 – 2025" — education only carries years that matter. */
export function formatYearRange(start, end) {
  const y = (v) => parseLoose(v)?.getFullYear() ?? null;
  const from = y(start);
  const to = y(end);
  if (!from && !to) return null;
  return `${from ?? '?'} – ${to ?? 'Present'}`;
}

/** "1 yr 2 mos" / "5 mos" / "<1 mo": how long a role lasted (to today when it has no end). */
export function formatDuration(start, end, now = new Date()) {
  const from = parseLoose(start);
  if (!from) return null;
  const to = end ? parseLoose(end) : now;
  if (!to || to < from) return null;
  const months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  if (months < 1) return '<1 mo';
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y > 0 && `${y} ${y === 1 ? 'yr' : 'yrs'}`, m > 0 && `${m} ${m === 1 ? 'mo' : 'mos'}`].filter(Boolean).join(' ');
}

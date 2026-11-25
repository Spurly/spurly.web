/**
 * A number in a table.
 *
 * `mono` is the app's "readings in mono" treatment for figures (counts, tenure): the mono face with tabular figures
 * so a column lines up on its digits, in one solid text colour. Unit letters (K, M, y, m) are drawn at 80% of the
 * digit size — same colour, so the value still reads as one figure, but the quantity leads and the unit sits back.
 * (Faded units were tried and read as a rendering glitch.) Pair it with `align: 'right'` on the column so the
 * right-hand edge lines up.
 */
const DIGITS = /(\d[\d.,]*)/;

export function NumberCell({ value, format = (n) => n.toLocaleString(), mono = false }) {
  if (value === null || value === undefined || value === '' || Number.isNaN(value)) {
    return <span className="text-[var(--ui-text-tertiary)]">—</span>;
  }

  const text = typeof value === 'number' ? format(value) : String(value);
  if (!mono) return <span className="tabular-nums text-[var(--ui-text-primary)]">{text}</span>;

  return (
    <span className="tabular-nums whitespace-nowrap text-[var(--ui-text-primary)]" style={{ fontFamily: 'var(--ui-font-mono)', letterSpacing: '-0.01em' }}>
      {/* One string for screen readers and text search; the sized version is decoration. */}
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(DIGITS).map((part, i) =>
          part === '' ? null : DIGITS.test(part) ? (
            <span key={i}>{part}</span>
          ) : (
            <span key={i} style={{ fontSize: '0.8em' }}>{part}</span>
          ),
        )}
      </span>
    </span>
  );
}

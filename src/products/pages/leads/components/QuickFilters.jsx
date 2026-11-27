import { Mail, Sparkles, UserCheck } from 'lucide-react';
import { CONTACT_CHIPS, ENRICHMENT_CHIPS, STATUS_CHIPS } from 'src/products/leads/constants/constants.js';
import { toggleIn } from 'src/products/leads/filterChips.js';
import { toneVar } from 'src/products/leads/filterTones.js';

/**
 * The one-click filters under the Leads toolbar, laid out as one horizontal strip: three segmented groups (contact info,
 * enrichment, status), each a row of toggle segments with how many leads fall under it. "Who can I email right now?" is one
 * click, and a segment that would return nothing is dimmed before it is pressed.
 *
 * Segments show short words and keep the full phrase as their accessible name and tooltip. The strip scrolls sideways on a
 * narrow screen instead of wrapping into rows. `trailing` (Views) stays pinned at the right.
 *
 * `value` is the page's leadFilters object and `onChange` its state setter (called with an updater). `counts` is
 * GET /hub/leads/filter-counts, or null while loading / when a group has none (status, when acting as one org account).
 */
const SHORT = {
  hasEmail: 'Email', hasPhone: 'Phone', hasWebsite: 'Website', none: 'None',
  enriched: 'Enriched', pending: 'Pending', failed: 'Failed',
  new: 'New', invited: 'Invited', connected: 'Connected',
};

/** Hidden from the strip only. The filter keys, counts and backend query stay intact, so re-enabling is deleting these. */
const HIDDEN_CHIPS = new Set(['hasEmail', 'hasPhone']);

const GROUPS = [
  { key: 'contact', label: 'Contact info', tone: 'blue', Icon: Mail, chips: CONTACT_CHIPS.filter((c) => !HIDDEN_CHIPS.has(c.value)), hint: 'Pick several to narrow the list.' },
  { key: 'enrichment', label: 'Enrichment', tone: 'violet', Icon: Sparkles, chips: ENRICHMENT_CHIPS },
  { key: 'status', label: 'Status', tone: 'green', Icon: UserCheck, chips: STATUS_CHIPS },
];

/** 1,786 -> "1.8K": the strip is tight and the exact figure is in the tooltip. */
const compact = (n) => (n >= 1000 ? `${+(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : String(n));

function Segment({ label, short, count, active, onClick, hint }) {
  const empty = count === 0 && !active;
  const tip = empty ? `No leads match "${label}"` : count != null ? `${label}: ${count.toLocaleString()} leads${hint ? `. ${hint}` : ''}` : hint || label;
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      disabled={empty}
      title={tip}
      onClick={onClick}
      className={[
        'inline-flex items-center gap-1.5 h-6 px-2.5 rounded-[var(--ui-radius-sm)] whitespace-nowrap text-[length:var(--ui-t-label)] font-medium',
        'border transition-[background-color,border-color,color,box-shadow] duration-[var(--ui-dur-fast)]',
        'focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)]',
        active
          ? 'bg-[var(--h)] border-[var(--h)] text-white shadow-[0_2px_6px_-1px_color-mix(in_srgb,var(--h)_55%,transparent)]'
          : empty
            ? 'border-transparent text-[var(--ui-text-disabled)] cursor-not-allowed'
            : 'border-transparent text-[var(--ui-text-secondary)] hover:bg-[color-mix(in_srgb,var(--h)_14%,transparent)] hover:text-[color-mix(in_srgb,var(--h)_85%,#1b1f3a)]',
      ].join(' ')}
    >
      <span aria-hidden="true">{short}</span>
      {count != null && (
        <span
          aria-hidden="true"
          className={`font-[family-name:var(--ui-font-mono)] text-[length:var(--ui-t-micro)] tabular-nums font-normal ${active ? 'text-white/85' : 'text-[color-mix(in_srgb,var(--h)_70%,var(--ui-neutral-400))]'}`}
        >
          {compact(count)}
        </span>
      )}
      {count != null && <span className="sr-only">{count.toLocaleString()}</span>}
    </button>
  );
}

export function QuickFilters({ value, onChange, counts = null, trailing = null, children = null }) {
  return (
    <div className="flex items-center gap-3 px-[var(--ui-card-x)] py-1.5 border-b border-[var(--ui-neutral-150)] bg-[var(--ui-surface-card)]">
      <div className="flex items-center gap-2 flex-1 min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {GROUPS.map(({ key, label, tone, Icon, chips, hint }) => (
          <div
            key={key}
            role="group"
            aria-label={label}
            style={toneVar(tone)}
            className="shrink-0 inline-flex items-center gap-0.5 p-0.5 rounded-[var(--ui-radius-btn)] border border-[color-mix(in_srgb,var(--h)_22%,transparent)] bg-[color-mix(in_srgb,var(--h)_7%,var(--ui-surface-card))]"
          >
            <span title={label} className="grid place-items-center w-6 h-6 text-[var(--h)]">
              <Icon size={13} strokeWidth={1.9} aria-hidden="true" />
            </span>
            {chips.map((c) => (
              <Segment
                key={c.value}
                label={c.label}
                short={SHORT[c.value] || c.label}
                count={counts?.[key]?.[c.value] ?? null}
                active={(value[key] || []).includes(c.value)}
                hint={hint}
                onClick={() => onChange((prev) => ({ ...prev, [key]: toggleIn(prev[key], c.value) }))}
              />
            ))}
          </div>
        ))}
        {children}
      </div>
      {trailing && <div className="shrink-0 flex items-center gap-1.5">{trailing}</div>}
    </div>
  );
}

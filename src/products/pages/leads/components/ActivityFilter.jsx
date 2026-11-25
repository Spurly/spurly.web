import { useRef, useState } from 'react';
import { Popover } from 'src/core/primitives';
import { ChevronDownIcon, CheckIcon } from 'src/core/icons';
import { ACTIVITY_TYPES } from 'src/products/leads/constants/constants.js';

/**
 * The table's "Activity ▾" filter — multi-select on what the Last activity
 * column says — Invite sent, Message sent, Imported (neither sent yet) — plus
 * Enriched. Same popover shape as DegreeFilter; picking several shows leads
 * matching any of them.
 *
 * Server-side (GET /hub/leads?activityType=invite,message), not a re-filter
 * of the loaded page, because the table is paginated. `value` is a plain
 * array of ACTIVITY_TYPES values; useLeadsPage joins it for the server.
 */
export function ActivityFilter({ value = [], onChange, label = 'Filter by last activity' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const toggle = (val) => {
    onChange(value.includes(val) ? value.filter((v) => v !== val) : [...value, val]);
  };

  const summary =
    value.length === 0
      ? 'All'
      : ACTIVITY_TYPES.filter((o) => value.includes(o.value)).map((o) => o.label).join(', ');

  const row =
    'w-full flex items-center gap-2.5 min-h-[36px] px-2 py-1.5 rounded-[var(--ui-radius-xs)] text-left transition-colors duration-[140ms] hover:bg-[var(--ui-surface-hover)] focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)]';

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-[7px] h-[var(--ui-ctl-h)] px-2.5 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-card)] text-[length:var(--ui-t-label)] text-[var(--ui-text-body)] whitespace-nowrap transition-[border-color,box-shadow] duration-[var(--ui-dur-fast)] hover:border-[var(--ui-accent-border)] hover:shadow-[var(--ui-hover-ring)] focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)]"
      >
        <span className="text-[var(--ui-text-quaternary)]">Activity</span>
        <span className="max-w-[160px] truncate">{summary}</span>
        <ChevronDownIcon size={12} strokeWidth={2.2} className="text-[var(--ui-neutral-400)]" />
      </button>

      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref} placement="bottom-end" width={240} role="presentation">
        <div role="listbox" aria-multiselectable="true" aria-label={label} className="p-1.5 overflow-y-auto">
          {ACTIVITY_TYPES.map((opt) => {
            const selected = value.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => toggle(opt.value)}
                className={row}
              >
                <span className="flex-1 text-[length:var(--ui-t-control)] text-[var(--ui-text-primary)]">{opt.label}</span>
                {selected && <CheckIcon size={14} strokeWidth={2.4} className="text-[var(--ui-accent)] shrink-0" />}
              </button>
            );
          })}
        </div>
      </Popover>
    </div>
  );
}

import { useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Input, Popover } from 'src/core/primitives';
import { useFilterOptions } from 'src/products/leads/hooks/useFilterOptions.js';

/**
 * A searchable multi-select for a filter whose values come from the user's own leads (skills, schools, previous companies).
 * Nothing loads until the box is focused. Picked values sit above as removable pills, so a selection never disappears when the
 * search changes; the list under the box shows the most common values, with how many leads have each.
 */
export function OptionPicker({ label, field, value = [], onChange, searchId, placeholder, placement = 'bottom-start' }) {
  const [focused, setFocused] = useState(false);
  const { query, setQuery, items, loading, error } = useFilterOptions({ field, enabled: focused, searchId });
  const anchorRef = useRef(null);
  const picked = new Set(value);
  // A blank value (a profile entry with no name) is not something you can filter by.
  const choices = items.filter((o) => String(o.value || '').trim() && !picked.has(o.value));

  // The list floats in its own layer under the box (a nested Popover), so the filter panel's scroll area and footer
  // cannot cut it off, and opening it never scrolls the panel. Outside click / Escape close just the list.
  const close = () => setFocused(false);

  const add = (v) => onChange([...value, v]);
  const drop = (v) => onChange(value.filter((x) => x !== v));

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((v) => (
            <span
              key={v}
              className="inline-flex items-center gap-1 h-6 pl-2.5 pr-1 rounded-[var(--ui-radius-pill)] border border-[var(--ui-accent-border)] bg-[var(--ui-accent-tint)] text-[length:var(--ui-t-label)] text-[var(--ui-accent-fg)]"
            >
              <span className="max-w-[240px] truncate" title={v}>{v}</span>
              <button
                type="button"
                aria-label={`Remove ${label}: ${v}`}
                onClick={() => drop(v)}
                className="inline-grid place-items-center w-4 h-4 rounded-full hover:bg-[var(--ui-accent)] hover:text-[var(--ui-accent-on)] focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)]"
              >
                <X size={11} strokeWidth={2.4} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div ref={anchorRef}>
      <Input
        size="sm"
        fullWidth
        leadingIcon={<Search size={13} />}
        value={query}
        placeholder={placeholder}
        aria-label={`Search ${label}`}
        aria-expanded={focused}
        onFocus={() => setFocused(true)}
        onClick={() => setFocused(true)}
        onKeyDown={(e) => { if (e.key === 'Tab') close(); }}
        onChange={(e) => { setQuery(e.target.value); setFocused(true); }}
      />
      </div>
      <Popover open={focused} onClose={close} anchorRef={anchorRef} placement={placement} offset={4} matchAnchorWidth maxHeight={280} returnFocus={false} role="presentation">
        <div role="listbox" aria-label={label} aria-busy={loading} className="flex flex-col p-1 min-h-0 overflow-y-auto overscroll-contain" tabIndex={-1}>
          {error && <p className="px-1.5 py-1 text-[length:var(--ui-t-label)] text-[var(--ui-danger-fg)]">{error}</p>}
          {!error && !loading && choices.length === 0 && (
            <p className="px-1.5 py-1 text-[length:var(--ui-t-label)] text-[var(--ui-text-tertiary)]">
              {query ? 'Nothing matches' : items.length === 0 ? 'No values yet. Enrich leads to fill this in.' : 'All shown values are picked'}
            </p>
          )}
          {choices.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected="false"
              onClick={() => add(o.value)}
              className="flex items-center gap-2 min-h-[30px] px-1.5 rounded-[var(--ui-radius-xs)] text-left hover:bg-[var(--ui-surface-hover)] focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)]"
            >
              <span className="flex-1 min-w-0 truncate text-[length:var(--ui-t-control)] text-[var(--ui-text-primary)]" title={o.value}>{o.value}</span>
              <span className="shrink-0 ui-num text-[length:var(--ui-t-meta)] text-[var(--ui-text-tertiary)]">{o.count.toLocaleString()}</span>
            </button>
          ))}
          {loading && choices.length === 0 && <p className="px-1.5 py-1 text-[length:var(--ui-t-label)] text-[var(--ui-text-tertiary)]">Loading…</p>}
        </div>
      </Popover>
    </div>
  );
}

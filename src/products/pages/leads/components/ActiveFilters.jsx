import { X } from 'lucide-react';
import { Button } from 'src/core/primitives';
import { toneVar } from 'src/products/leads/filterTones.js';

/**
 * "What is filtering this list", kept to a single slim line with the quick filters.
 *
 *   ActiveFilters   a removable, colour-coded chip for each filter that has no control of its own on the page (the quick
 *                   segments already show as pressed). Sits inline in the strip's scroller.
 *   ActiveSummary   the live result count and Clear all, pinned to the strip's right edge.
 */
export function ActiveFilters({ chips = [] }) {
  if (chips.length === 0) return null;
  return (
    <>
      <span aria-hidden="true" className="shrink-0 w-px h-4 bg-[var(--ui-border)]" />
      {chips.map((c) => (
        <span
          key={c.id}
          style={toneVar(c.tone)}
          className="shrink-0 inline-flex items-center gap-1 h-6 pl-2.5 pr-1 rounded-[var(--ui-radius-pill)] border border-[color-mix(in_srgb,var(--h)_30%,transparent)] bg-[color-mix(in_srgb,var(--h)_11%,var(--ui-surface-card))] text-[length:var(--ui-t-label)] font-medium text-[color-mix(in_srgb,var(--h)_82%,#1b1f3a)]"
        >
          <span className="max-w-[220px] truncate">{c.label}</span>
          <button
            type="button"
            aria-label={`Remove filter: ${c.label}`}
            onClick={c.onRemove}
            className="inline-grid place-items-center w-4 h-4 rounded-full hover:bg-[var(--h)] hover:text-white focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)] transition-colors duration-[var(--ui-dur-fast)]"
          >
            <X size={11} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </span>
      ))}
    </>
  );
}

export function ActiveSummary({ total = 0, loading = false, onClearAll, trailing = null }) {
  return (
    <>
      <span
        aria-live="polite"
        className="font-[family-name:var(--ui-font-mono)] text-[length:var(--ui-t-label)] tabular-nums text-[var(--ui-text-secondary)] whitespace-nowrap"
      >
        {loading ? 'Filtering…' : `${total.toLocaleString()} ${total === 1 ? 'lead' : 'leads'}`}
      </span>
      <Button size="sm" variant="ghost" onClick={onClearAll}>Clear all</Button>
      {trailing}
    </>
  );
}

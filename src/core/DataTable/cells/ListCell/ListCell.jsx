import { ChevronDown } from 'lucide-react';
import { HoverCard } from 'src/core/primitives';

/**
 * A cell holding a LIST (roles, schools, skills): the first entry inline, and a small "+N" pill that opens a popover
 * with all of them (see primitives/HoverCard for the open/close behaviour).
 *
 *   items         the list; empty renders a dash
 *   renderFirst   (item) -> node for the inline entry
 *   renderAll     (items) -> node for the popover body (the caller owns the layout: rows, chips, a timeline)
 *   title         the popover's heading, with the count beside it
 */
export function ListCell({ items = [], renderFirst, renderAll, title = '', width = 360 }) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [];
  if (list.length === 0) return <span className="text-[var(--ui-text-tertiary)]">—</span>;

  const more = list.length - 1;

  return (
    <span className="flex items-center gap-2 min-w-0">
      <span className="min-w-0 flex-1">{renderFirst(list[0])}</span>

      <HoverCard
        title={title}
        badge={list.length}
        width={width}
        renderTrigger={({ triggerProps, shown }) => (
          <button
            type="button"
            aria-label={`${title || 'Show all'}: ${list.length}`}
            {...triggerProps}
            // Real borders only: the table cell clips anything painted outside its box (shadows, rings).
            className={[
              'shrink-0 inline-flex items-center gap-0.5 h-6 pl-1.5 pr-1 rounded-[var(--ui-radius-pill)] border focus:outline-none transition-[background-color,border-color,color] duration-[140ms]',
              shown
                ? 'border-[var(--ui-accent)] bg-[var(--ui-accent)] text-[var(--ui-accent-on)]'
                : 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-wash)] text-[var(--ui-accent-fg)] hover:bg-[var(--ui-accent-tint)] hover:border-[var(--ui-accent)] focus-visible:border-[var(--ui-accent)]',
            ].join(' ')}
          >
            {more > 0 && (
              <span className="text-[length:var(--ui-t-meta)] tabular-nums" style={{ fontFamily: 'var(--ui-font-mono)' }}>
                +{more}
              </span>
            )}
            <ChevronDown
              size={14}
              strokeWidth={2}
              aria-hidden="true"
              className={`transition-transform duration-[160ms] ease-[var(--ui-ease)] ${shown ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      >
        {renderAll(list)}
      </HoverCard>
    </span>
  );
}

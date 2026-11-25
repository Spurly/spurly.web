import { SortIcon } from './SortIcon';
import { resolveDensity } from 'src/core/tokens';

const ALIGN = { left: 'text-left', center: 'text-center', right: 'text-right' };
const JUSTIFY = { left: 'justify-start', center: 'justify-center', right: 'justify-end' };

/**
 * Typography lives on the inner element, not the <th>.
 *
 * It used to sit on the <th> and be inherited - which silently produced two
 * different-looking headers, because a sortable column renders its label inside
 * a <button> and a plain one doesn't. Setting it on the content guarantees both
 * branches render identically.
 *
 * v3 (Blue identity): mono micro-caps. "Readings in mono" — a column header
 * set in the mono face can never be mistaken for data (spurlyDESIGN.md).
 */
export const MIN_COL_WIDTH = 60;
export const MAX_COL_WIDTH = 640;

const LABEL =
  'text-[length:var(--ui-t-micro)] font-medium';

/**
 * REORDERING
 *
 * The <th> itself is the drag handle rather than a separate grip affordance:
 * a grip would need permanent space in a 40px band that is already tight, and
 * every table users compare this to (Airtable, Linear, Notion) drags the whole
 * header. Sorting still works because a click without movement never becomes a
 * drag.
 *
 * The drop indicator is a hairline on the leading or trailing edge of the
 * column being hovered, not a ghost of the dragged column. It answers the only
 * question the user has mid-drag - where will this land - in one pixel column.
 */
export function HeaderCell({
  column = {},
  sort = {},
  onSort,
  density = 'default',
  reorderable = false,
  isDragging = false,
  dropEdge = null, // 'before' | 'after' | null
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onKeyDown,
  resizable = false,
  onResize,
  onResizeReset,
}) {
  const d = resolveDensity(density);
  const active = sort.key === column.key;
  const draggable = reorderable && !column.locked;

  const ariaSort = !column.sortable
    ? undefined
    : active
      ? sort.direction === 'asc'
        ? 'ascending'
        : 'descending'
      : 'none';

  /* Drag the right edge to set the width. Pointer events on `window` (not the handle) so a fast drag that outruns the
     6px handle keeps tracking. preventDefault stops the <th>'s own drag-to-reorder from starting under the pointer. */
  const startResize = (event) => {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startWidth = event.currentTarget.parentElement.getBoundingClientRect().width;
    const move = (e) => {
      onResize?.(column.key, Math.min(MAX_COL_WIDTH, Math.max(MIN_COL_WIDTH, Math.round(startWidth + e.clientX - startX))));
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };

  return (
    <th
      scope="col"
      data-column-id={column.key}
      aria-sort={ariaSort}
      draggable={draggable || undefined}
      tabIndex={draggable && !column.sortable ? 0 : undefined}
      title={draggable ? 'Drag to reorder (or Alt + arrow keys)' : undefined}
      onDragStart={draggable ? (e) => onDragStart?.(e, column) : undefined}
      onDragOver={reorderable ? (e) => onDragOver?.(e, column) : undefined}
      onDrop={reorderable ? (e) => onDrop?.(e, column) : undefined}
      onDragEnd={draggable ? onDragEnd : undefined}
      onKeyDown={draggable ? (e) => onKeyDown?.(e, column) : undefined}
      className={[
        'ui-th relative whitespace-nowrap bg-[var(--ui-surface-header)] border-b border-[var(--ui-border)]',
        ALIGN[column.align] || ALIGN.left,
        draggable ? 'cursor-grab active:cursor-grabbing select-none' : '',
        isDragging ? 'opacity-40' : '',
        column.headerClassName || '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ height: d.header, padding: `0 ${d.padX}px` }}
    >
      {column.sortable ? (
        <button
          type="button"
          onClick={() => onSort?.(column.key)}
          className={[
            'group/sort inline-flex items-center gap-1 w-full',
            JUSTIFY[column.align] || JUSTIFY.left,
            LABEL,
            active ? 'text-[var(--ui-accent-fg)]' : 'text-[var(--ui-text-quaternary)] hover:text-[var(--ui-text-secondary)]',
            'transition-colors',
            'focus:outline-none focus-visible:text-[var(--ui-accent-fg)]',
          ].join(' ')}
        >
          {column.label}
          <SortIcon active={active} direction={sort.direction} />
        </button>
      ) : (
        <span className={`inline-flex items-center ${LABEL} text-[var(--ui-text-quaternary)]`}>{column.label}</span>
      )}

      {resizable && column.resizable !== false && (
        <span
          role="separator"
          aria-orientation="vertical"
          aria-label={`Resize ${typeof column.label === 'string' ? column.label : column.key} column`}
          title="Drag to resize, double-click to reset"
          draggable={false}
          onPointerDown={startResize}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={() => onResizeReset?.(column.key)}
          className="absolute top-0 right-0 bottom-0 w-[6px] z-10 cursor-col-resize select-none touch-none hover:bg-[var(--ui-accent-fg)] hover:opacity-40"
        />
      )}

      {dropEdge && (
        <span
          aria-hidden="true"
          className={[
            'absolute top-0 bottom-0 w-[2px] bg-[var(--ui-accent-fg)] pointer-events-none',
            dropEdge === 'before' ? 'left-0' : 'right-0',
          ].join(' ')}
        />
      )}
    </th>
  );
}

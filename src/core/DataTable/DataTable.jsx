import { useCallback, useMemo, useState } from 'react';
import { useDataTable } from './useDataTable';
import { applyColumnOrder } from './columnOrder';
import { Colgroup, Header, Body, TableToolbar, Pagination, BulkActionBar } from './parts';
import { DEFAULT_DENSITY } from 'src/core/tokens';

const SELECTION_WIDTH = 44;

/**
 * Server-side oriented data table.
 *
 * The contract that makes it look right, enforced here rather than trusted to
 * call sites:
 *
 *   - `table-layout: fixed`, so the widths declared in a column definition are
 *     binding. Under `auto` (what the old table used) the browser treats them
 *     as hints and lets a long cell blow the column out, which is what produced
 *     240px rows next to 40px ones.
 *   - Row height comes from the density token. Cells cannot change it.
 *   - When declared widths exceed the container the table scrolls horizontally
 *     instead of squashing columns.
 *
 * COLUMN SHAPE
 *   key        string                     unique, maps to row[key]
 *   label      string | node
 *   width      number                     px. REQUIRED — fixed layout needs it.
 *   render?    (value, row) => node
 *   sortable?  boolean
 *   align?     'left' | 'center' | 'right'
 *   wrap?      boolean                    two lines instead of one, still clamped
 *   title?     (row) => string            hover text; defaults to the raw value
 *   headerClassName? / cellClassName?
 *   locked?    boolean                    excluded from drag-to-reorder; keeps
 *                                         its position in the definition array
 *
 * COLUMN REORDERING
 *   Pass `reorderable` to let the user drag a header into a new position. The
 *   resulting key order is handed to `onColumnOrderChange` - the caller owns
 *   persistence (see useTableColumnOrder for the server-backed version). With
 *   `reorderable` but no handler the table keeps the order in local state,
 *   which is enough for a preview or a throwaway table.
 *
 * COLUMN RESIZING
 *   Pass `resizable` to let the user drag a header's right edge to set the width (double-click restores the
 *   column's declared width). Widths live in the table for the life of the mount; they are not persisted.
 */
export function DataTable({
  columns = [],
  data = [],
  rowKey = (row) => row._id ?? row.id,
  reorderable = false,
  resizable = false,
  columnOrder,
  onColumnOrderChange,
  density = DEFAULT_DENSITY,
  loading = false,
  error = null,
  selectable = false,
  selectedKeys,
  onSelectionChange,
  onRowClick,
  rowTone = null,
  rowActions = null,
  sort,
  onSortChange,
  pagination,
  toolbar,
  banner = null,
  stickyHeader = true,
  emptyMessage = 'Nothing here yet',
  emptyHint,
  emptyAction = null,
  emptyIcon = null,
  className = '',
}) {
  const table = useDataTable({ data, rowKey, selectedKeys, onSelectionChange, sort, onSortChange });

  /* Order is controlled when the caller passes `columnOrder`; otherwise the
     table remembers it for the life of the mount. */
  const [internalOrder, setInternalOrder] = useState(null);
  const activeOrder = columnOrder ?? internalOrder;

  const reorderedColumns = useMemo(
    () => (reorderable ? applyColumnOrder(columns, activeOrder) : columns),
    [reorderable, columns, activeOrder],
  );

  /* Widths the user has dragged, by column key. Kept for the life of the mount; the column definition's own `width`
     is the default and what double-click restores. */
  const [widths, setWidths] = useState({});
  const handleResize = useCallback((key, width) => setWidths((w) => ({ ...w, [key]: width })), []);
  const handleResizeReset = useCallback(
    (key) =>
      setWidths((w) => {
        const { [key]: _dropped, ...rest } = w;
        return rest;
      }),
    [],
  );
  const orderedColumns = useMemo(
    () => (resizable ? reorderedColumns.map((c) => (widths[c.key] ? { ...c, width: widths[c.key] } : c)) : reorderedColumns),
    [resizable, reorderedColumns, widths],
  );

  const handleReorder = useCallback(
    (nextKeys) => {
      if (columnOrder == null) setInternalOrder(nextKeys);
      onColumnOrderChange?.(nextKeys);
    },
    [columnOrder, onColumnOrderChange],
  );

  const totalWidth = useMemo(
    () =>
      orderedColumns.reduce((sum, col) => sum + (Number(col.width) || 160), 0) +
      (selectable ? SELECTION_WIDTH : 0),
    [orderedColumns, selectable],
  );

  if (import.meta.env?.DEV) {
    const missing = orderedColumns.filter((c) => !c.width).map((c) => c.key);
    if (missing.length) {
      console.warn(
        `[DataTable] Columns without an explicit width fall back to 160px under ` +
          `table-layout: fixed. Set one for: ${missing.join(', ')}`,
      );
    }
  }

  const colCount = orderedColumns.length + (selectable ? 1 : 0);

  /**
   * Lift the toolbar once rows pass under it.
   *
   * Only sets state when the boolean actually flips, so a scroll gesture
   * triggers at most two renders rather than one per frame.
   */
  const [scrolled, setScrolled] = useState(false);
  const handleScroll = useCallback((e) => {
    const past = e.currentTarget.scrollTop > 0;
    setScrolled((prev) => (prev === past ? prev : past));
  }, []);

  return (
    <div
      /* The skeleton body below is a LOADING state, and nothing about a grey
         bar says so to a screen reader — or to a test. One attribute on the
         container covers every table in the app. */
      aria-busy={loading ? 'true' : undefined}
      role={loading ? 'status' : undefined}
      className={`flex flex-col min-h-0 h-full bg-[var(--ui-surface-card)] ${className}`}
    >
      {toolbar && (
        <div
          className={`shrink-0 relative z-[3] transition-shadow duration-[var(--ui-dur-base)] ${
            scrolled ? 'shadow-[0_1px_3px_rgba(24,24,27,0.07)]' : ''
          }`}
        >
          <TableToolbar
            searchValue={toolbar.searchValue}
            onSearch={toolbar.onSearch}
            searchPlaceholder={toolbar.searchPlaceholder}
            searchDebounce={toolbar.searchDebounce}
            chips={toolbar.chips}
            filters={toolbar.filters}
            actions={toolbar.actions}
            below={toolbar.below}
          />
        </div>
      )}

      {/* A band between the toolbar and the rows for whatever Spurly is doing
          to this list right now (the working line). Owned by the page. */}
      {banner}

      {selectable && table.selectedCount > 0 && (
        <BulkActionBar count={table.selectedCount} onClear={table.clearSelection}>
          {toolbar?.bulkActions}
        </BulkActionBar>
      )}

      {error && (
        <div
          role="alert"
          className="mx-3 my-2 px-3 py-2 rounded-[var(--ui-radius-sm)] text-[length:var(--ui-t-label)] bg-[var(--ui-danger-tint)] text-[var(--ui-danger-fg)]"
        >
          {error}
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-auto" onScroll={handleScroll}>
        <table
          className="w-full"
          style={{
            tableLayout: 'fixed',
            minWidth: totalWidth,
            /* `separate` with zero spacing looks identical to `collapse` here —
               cell borders do the drawing — but lets a <tr> paint the inset
               shadow used for the hover and selection edge. */
            borderCollapse: 'separate',
            borderSpacing: 0,
          }}
        >
          <Colgroup
            columns={orderedColumns}
            selectable={selectable}
            selectionWidth={SELECTION_WIDTH}
          />
          <Header
            columns={orderedColumns}
            selectable={selectable}
            sort={table.sort}
            onSort={table.requestSort}
            allSelected={table.allSelected}
            someSelected={table.someSelected}
            onToggleAll={table.toggleAll}
            density={density}
            sticky={stickyHeader}
            reorderable={reorderable}
            onReorder={handleReorder}
            resizable={resizable}
            onResize={handleResize}
            onResizeReset={handleResizeReset}
          />
          <Body
            data={data}
            columns={orderedColumns}
            rowKey={rowKey}
            density={density}
            selectable={selectable}
            selectedKeys={table.selected}
            onToggleSelect={table.toggleRow}
            onRowClick={onRowClick}
            rowTone={rowTone}
            rowActions={rowActions}
            loading={loading}
            emptyMessage={emptyMessage}
            emptyHint={emptyHint}
            emptyAction={emptyAction}
            emptyIcon={emptyIcon}
            colCount={colCount}
          />
        </table>
      </div>

      {pagination && !loading && data.length > 0 && <Pagination {...pagination} />}
    </div>
  );
}

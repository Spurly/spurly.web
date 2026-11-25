import { Cell } from './Cell';
import { SelectionCheckbox } from './SelectionCheckbox';
import { resolveDensity } from 'src/core/tokens';

export function Row({
  row = {},
  columns = [],
  density = 'default',
  selectable = false,
  isSelected = false,
  onRowClick = null,
  onToggleSelect = null,
  rowId,
  index = 0,
  tone = null,
  actions = null,
}) {
  const d = resolveDensity(density);

  return (
    <tr
      onClick={onRowClick ? () => onRowClick(row) : undefined}
      /* Quick actions follow the pointer: publish its x (relative to the row)
         as --mx; .ui-row-actions positions itself from it. */
      onMouseMove={actions ? (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
      } : undefined}
      aria-selected={selectable ? isSelected : undefined}
      data-tone={tone || undefined}
      /* Hover LIFT: 3px up, a 0.4% scale and a layered shadow (tight contact + coloured mid + wide ambient) so the row comes
         forward with depth. Centred scale is about 3px per side, so it never reads as a sideways nudge. Off for reduced-motion. */
      /* The accent edge is an INSET SHADOW, not a border or a pseudo-element:
         a border would shift every cell by 2px on hover, and a row that nudges
         sideways under the cursor feels broken. Shadows don't affect layout, so
         this is free. Requires border-collapse: separate on the table — under
         `collapse`, shadows on a <tr> don't paint reliably. */
      className={[
        'group ui-row relative transition-[background-color,box-shadow,transform] duration-[180ms] ease-[var(--ui-ease)] hover:-translate-y-[3px] hover:scale-[1.004] hover:z-[2] motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100',
        index % 2 === 1 ? 'ui-row--alt' : '',
        onRowClick ? 'cursor-pointer' : '',
        isSelected
          ? 'bg-[var(--ui-accent-tint)] shadow-[inset_2px_0_0_var(--ui-accent)]'
          : 'hover:bg-[color-mix(in_srgb,var(--ui-accent-tint)_45%,var(--ui-surface-hover))] hover:shadow-[inset_2px_0_0_var(--ui-accent),0_1px_2px_rgba(25,35,95,0.10),0_10px_22px_-6px_rgba(59,91,219,0.30),0_22px_44px_-16px_rgba(25,35,95,0.28)]',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ height: d.row, '--i': Math.min(index, 14) }}
    >
      {selectable && (
        <td
          className="border-b border-[var(--ui-border-hairline)]"
          style={{ padding: `0 0 0 ${d.padX}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center h-full">
            <SelectionCheckbox
              checked={isSelected}
              onChange={() => onToggleSelect?.(rowId)}
              label={`Select row`}
            />
          </div>
        </td>
      )}

      {columns.map((column, i) => (
        <Cell
          key={column.key}
          row={row}
          column={column}
          density={density}
          actions={i === columns.length - 1 ? actions : null}
        />
      ))}
    </tr>
  );
}

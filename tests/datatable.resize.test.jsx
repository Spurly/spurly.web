import { describe, test, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DataTable } from 'src/core/DataTable';

const columns = [
  { key: 'a', label: 'Alpha', width: 200, render: (v) => v },
  { key: 'b', label: 'Beta', width: 150, render: (v) => v },
];
const data = [{ _id: '1', a: 'x', b: 'y' }];

function widthOf(container, i) {
  return container.querySelectorAll('col')[i].style.width;
}

describe('DataTable resizable', () => {
  test('no handles unless resizable', () => {
    render(<DataTable columns={columns} data={data} />);
    expect(screen.queryAllByRole('separator')).toHaveLength(0);
  });

  test('dragging a handle changes that column only; double-click restores', () => {
    const { container } = render(<DataTable columns={columns} data={data} resizable />);
    const handle = screen.getByRole('separator', { name: /resize alpha/i });
    fireEvent.pointerDown(handle, { clientX: 100 });
    fireEvent(window, new MouseEvent('pointermove', { clientX: 160 }));
    fireEvent(window, new MouseEvent('pointerup'));
    // jsdom has no layout, so the start width reads 0: 0 + 60 clamps up to the 60px minimum.
    expect(widthOf(container, 0)).toBe('60px');
    expect(widthOf(container, 1)).toBe('150px');
    fireEvent.doubleClick(handle);
    expect(widthOf(container, 0)).toBe('200px');
  });
});

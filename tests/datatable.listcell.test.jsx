import { describe, test, expect } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ListCell, NumberCell } from 'src/core/DataTable';

const wait = (ms) => act(() => new Promise((r) => setTimeout(r, ms)));

function Cell({ items }) {
  return <ListCell items={items} title="Skills" renderFirst={(i) => <span>{i}</span>} renderAll={(all) => all.map((i) => <p key={i}>all:{i}</p>)} />;
}

describe('ListCell', () => {
  test('empty list is a dash', () => {
    render(<Cell items={[]} />);
    expect(screen.getByText('—')).toBeTruthy();
  });

  test('shows the first entry and a +N pill; the rest wait for hover', async () => {
    render(<Cell items={['a', 'b', 'c']} />);
    expect(screen.getByText('a')).toBeTruthy();
    expect(screen.getByText('+2')).toBeTruthy();
    expect(screen.queryByText('all:b')).toBeNull();
    fireEvent.mouseEnter(screen.getByRole('button'));
    await wait(200);
    expect(screen.getByText('all:b')).toBeTruthy();
    expect(screen.getByText('all:c')).toBeTruthy();
  });

  test('clicking the pill does not bubble to the row', () => {
    let rowClicks = 0;
    render(<div onClick={() => (rowClicks += 1)}><Cell items={['a', 'b']} /></div>);
    fireEvent.click(screen.getByRole('button'));
    expect(rowClicks).toBe(0);
  });

  test('closes after the pointer leaves', async () => {
    render(<Cell items={['a', 'b']} />);
    const pill = screen.getByRole('button');
    fireEvent.mouseEnter(pill);
    await wait(200);
    fireEvent.mouseLeave(pill);
    await wait(500);
    expect(screen.queryByText('all:b')).toBeNull();
  });
});

describe('NumberCell mono', () => {
  test('blank is a dash', () => {
    render(<NumberCell mono value={null} />);
    expect(screen.getByText('—')).toBeTruthy();
  });
  test('units are drawn smaller than the digits, in the same colour', () => {
    const { container } = render(<NumberCell mono value="4y 10m" />);
    expect(screen.getByText('4y 10m')).toBeTruthy(); // the single accessible string
    const parts = [...container.querySelectorAll('[aria-hidden] span')];
    expect(parts.map((p) => p.textContent)).toEqual(['4', 'y ', '10', 'm']);
    expect(parts.filter((p) => p.style.fontSize === '0.8em').map((p) => p.textContent)).toEqual(['y ', 'm']);
    expect(parts.every((p) => !p.style.color && !p.className)).toBe(true); // no per-part colour
  });
});

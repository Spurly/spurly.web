import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PinnedLists } from 'src/products/pages/leads/components/PinnedLists.jsx';
import { audienceLabel, audienceOwner } from 'src/products/leads/hooks/audience.js';

const searches = [
  { _id: 'a', mode: 'followers', followersSource: 'own', leadCount: 1800 },
  { _id: 'b', mode: 'network', leadCount: 1100 },
  { _id: 'c', mode: 'post', leadCount: 50 },
];
const accounts = [{ id: 'x1', name: 'Asha Rao' }, { id: 'x2', name: 'Ben Cole' }];
const orgNetworks = [
  { _id: 'n1', mode: 'network', orgAccountId: 'x1', leadCount: 1700 },
  { _id: 'n2', mode: 'network', orgAccountId: 'x2', leadCount: 2600 },
];

describe('PinnedLists', () => {
  it('shows only the Followers and Connections lists, with counts', () => {
    render(<PinnedLists searches={searches} activeSearchId={null} onPick={() => {}} />);
    expect(screen.getByRole('button', { name: /Followers/ })).toHaveTextContent('1.8K');
    expect(screen.getByRole('button', { name: /Connections/ })).toBeInTheDocument();
    expect(screen.queryByText(/post/i)).toBeNull();
  });
  it('picks a list, and clicking the active one goes back to everyone', async () => {
    const onPick = vi.fn();
    const { rerender } = render(<PinnedLists searches={searches} activeSearchId={null} onPick={onPick} />);
    await userEvent.click(screen.getByRole('button', { name: /Connections/ }));
    expect(onPick).toHaveBeenLastCalledWith('b');
    rerender(<PinnedLists searches={searches} activeSearchId="b" onPick={onPick} />);
    expect(screen.getByRole('button', { name: /Connections/ })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: /Connections/ }));
    expect(onPick).toHaveBeenLastCalledWith(null);
  });
  it('renders nothing when neither list exists', () => {
    const { container } = render(<PinnedLists searches={[searches[2]]} activeSearchId={null} onPick={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
  it('several accounts: ONE Connections pill that says whose is whose', async () => {
    const onPick = vi.fn();
    render(<PinnedLists searches={orgNetworks} accounts={accounts} activeSearchId={null} onPick={onPick} />);
    expect(screen.getAllByRole('button', { name: /Connections/ })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: /Connections/ }));
    await userEvent.click(screen.getByRole('option', { name: /Ben Cole/ }));
    expect(onPick).toHaveBeenCalledWith('n2');
  });
  it('names the selected account on the pill', () => {
    render(<PinnedLists searches={orgNetworks} accounts={accounts} activeSearchId="n1" onPick={() => {}} />);
    expect(screen.getByRole('button', { name: /Connections · Asha Rao/ })).toBeInTheDocument();
  });
});

describe('audienceLabel', () => {
  it('adds the owning account only when there are several', () => {
    const s = { name: 'Your LinkedIn connections', orgAccountId: 'x2' };
    expect(audienceLabel(s, accounts)).toBe('Your LinkedIn connections · Ben Cole');
    expect(audienceLabel(s, [accounts[0]])).toBe('Your LinkedIn connections');
    expect(audienceOwner({}, accounts)).toBe('');
  });
});

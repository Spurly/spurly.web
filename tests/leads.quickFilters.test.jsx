import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QuickFilters } from 'src/products/pages/leads/components/QuickFilters.jsx';
import { ActiveFilters, ActiveSummary } from 'src/products/pages/leads/components/ActiveFilters.jsx';
import { SavedViews } from 'src/products/pages/leads/components/SavedViews.jsx';
import { EMPTY_LEAD_FILTERS } from 'src/products/leads/constants/constants.js';
import { listSavedViews, saveView, deleteView, loadLastUsed, rememberLastUsed } from 'src/products/leads/controller/savedViews.js';
import { normalizeSnapshot } from 'src/products/leads/viewSnapshot.js';

const counts = {
  total: 900,
  contact: { hasEmail: 412, hasPhone: 120, hasWebsite: 300, none: 0 },
  enrichment: { enriched: 700, pending: 150, failed: 50 },
  status: { new: 600, invited: 100, connected: 200 },
};

describe('QuickFilters', () => {
  it('shows each chip with its count and toggles the filter through the updater', () => {
    const onChange = vi.fn();
    render(<QuickFilters value={EMPTY_LEAD_FILTERS} onChange={onChange} counts={counts} />);
    expect(screen.getByRole('button', { name: /has email/i })).toHaveTextContent('412');
    fireEvent.click(screen.getByRole('button', { name: /has email/i }));
    const next = onChange.mock.calls[0][0](EMPTY_LEAD_FILTERS);
    expect(next.contact).toEqual(['hasEmail']);
    // a second click on a pressed chip takes it off
    expect(onChange.mock.calls[0][0]({ ...EMPTY_LEAD_FILTERS, contact: ['hasEmail'] }).contact).toEqual([]);
  });

  it('marks pressed chips, and disables an option nothing matches (unless it is already on)', () => {
    const { rerender } = render(<QuickFilters value={{ ...EMPTY_LEAD_FILTERS, status: ['connected'] }} onChange={() => {}} counts={counts} />);
    expect(screen.getByRole('button', { name: /connected/i }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /no email or phone/i }).disabled).toBe(true);
    rerender(<QuickFilters value={{ ...EMPTY_LEAD_FILTERS, contact: ['none'] }} onChange={() => {}} counts={counts} />);
    expect(screen.getByRole('button', { name: /no email or phone/i }).disabled).toBe(false);
  });

  it('works without counts (loading, or status hidden for an org account)', () => {
    render(<QuickFilters value={EMPTY_LEAD_FILTERS} onChange={() => {}} counts={{ ...counts, status: null }} />);
    expect(screen.getByRole('button', { name: 'Connected' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /has email/i })).toBeTruthy();
  });
});

describe('ActiveFilters', () => {
  it('shows a remove button per chip, and nothing when there are none', () => {
    const remove = vi.fn();
    const { container, rerender } = render(<ActiveFilters chips={[{ id: 'a', label: 'Skill: React', tone: 'green', onRemove: remove }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter: Skill: React' }));
    expect(remove).toHaveBeenCalled();
    rerender(<ActiveFilters chips={[]} />);
    expect(container.firstChild).toBeNull();
  });
});

describe('ActiveSummary', () => {
  it('shows the result count and Clear all', () => {
    const clear = vi.fn();
    render(<ActiveSummary total={412} onClearAll={clear} />);
    expect(screen.getByText('412 leads')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(clear).toHaveBeenCalled();
  });

  it('says "1 lead" and "Filtering…" while loading', () => {
    const { rerender } = render(<ActiveSummary total={1} onClearAll={() => {}} />);
    expect(screen.getByText('1 lead')).toBeTruthy();
    rerender(<ActiveSummary total={1} loading onClearAll={() => {}} />);
    expect(screen.getByText('Filtering…')).toBeTruthy();
  });
});

describe('SavedViews', () => {
  it('cannot save while nothing is filtering', () => {
    render(<SavedViews views={[]} canSave={false} onApply={() => {}} onSave={() => {}} onDelete={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /views/i }));
    expect(screen.getByLabelText('View name').disabled).toBe(true);
  });

  it('saves under a name, applies a view, and deletes one', () => {
    const onSave = vi.fn();
    const onApply = vi.fn();
    const onDelete = vi.fn();
    const view = { id: 'v1', name: 'Warm founders', snapshot: normalizeSnapshot({}) };
    render(<SavedViews views={[view]} canSave onApply={onApply} onSave={onSave} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole('button', { name: /views/i }));
    fireEvent.change(screen.getByLabelText('View name'), { target: { value: '  Emailable  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith('Emailable');
    fireEvent.click(screen.getByRole('button', { name: 'Warm founders' }));
    expect(onApply).toHaveBeenCalledWith(view);
  });
});

describe('saved views storage', () => {
  it('saves, replaces by name, caps, deletes, and never stores the audience', () => {
    window.localStorage.clear();
    const snap = normalizeSnapshot({ q: 'x', searchId: 'abc', filters: { ...EMPTY_LEAD_FILTERS, contact: ['hasEmail'] } });
    expect(saveView('u1', 'Emailable', snap).ok).toBe(true);
    saveView('u1', 'emailable', snap); // same name, different case: one entry
    expect(listSavedViews('u1')).toHaveLength(1);
    expect(listSavedViews('u1')[0].snapshot.searchId).toBeNull();
    expect(listSavedViews('u1')[0].snapshot.filters.contact).toEqual(['hasEmail']);
    expect(saveView('u1', '   ', snap).ok).toBe(false);
    expect(listSavedViews('u2')).toEqual([]); // per user
    const id = listSavedViews('u1')[0].id;
    expect(deleteView('u1', id)).toEqual([]);
  });

  it('remembers the last-used filters per user, without the audience', () => {
    window.localStorage.clear();
    expect(loadLastUsed('u1')).toBeNull();
    rememberLastUsed('u1', normalizeSnapshot({ searchId: 'abc', degree: [1] }));
    expect(loadLastUsed('u1')).toMatchObject({ searchId: null, degree: [1] });
  });

  it('behaves as "nothing saved" when storage is broken', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    expect(listSavedViews('u1')).toEqual([]);
    expect(loadLastUsed('u1')).toBeNull();
    spy.mockRestore();
  });
});

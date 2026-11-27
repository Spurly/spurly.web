import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { screen, fireEvent, act } from '@testing-library/react';
import { renderWithProviders } from './helpers.jsx';
import { LeadFilterMenu } from 'src/products/pages/leads/components/LeadFilterMenu.jsx';
import { EMPTY_LEAD_FILTERS, leadFilterParams, countLeadFilters, countMenuFilters } from 'src/products/leads/constants/constants.js';

/**
 * Leads → Filter menu (Title, Seniority, Function, Location, Last activity).
 * The menu edits a draft and hands the whole object over on Apply; leadFilterParams turns it into the query the server reads.
 */

describe('leadFilterParams', () => {
  it('sends only what is set, with lists comma-joined', () => {
    expect(leadFilterParams(EMPTY_LEAD_FILTERS)).toEqual({});
    expect(leadFilterParams({ title: [' CTO '], seniority: ['c_level', 'vp'], jobFunction: ['hr'], location: [' Berlin '], lastActivity: 'd30' })).toEqual({
      title: ['CTO'], seniority: 'c_level,vp', jobFunction: 'hr', location: ['Berlin'], lastActivity: 'd30',
    });
    expect(countLeadFilters({ ...EMPTY_LEAD_FILTERS, title: ['x'], lastActivity: 'd7' })).toBe(2);
  });

  it('title and location take several values as lists (blanks and repeats dropped), and an old single string still works', () => {
    expect(leadFilterParams({ ...EMPTY_LEAD_FILTERS, title: ['CTO', ' cto ', '', 'Head of Sales'], location: ['Germany', 'Austria'] })).toEqual({
      title: ['CTO', 'Head of Sales'], location: ['Germany', 'Austria'],
    });
    expect(leadFilterParams({ ...EMPTY_LEAD_FILTERS, title: ' CTO ', location: 'Berlin, Germany' })).toEqual({ title: ['CTO'], location: ['Berlin, Germany'] });
    // Several values are still ONE filter in the badge.
    expect(countLeadFilters({ ...EMPTY_LEAD_FILTERS, location: ['Germany', 'Austria'] })).toBe(1);
  });

  it('sends the new filters: chips comma-joined, ranges as min/max, list values as arrays', () => {
    expect(leadFilterParams({
      ...EMPTY_LEAD_FILTERS,
      contact: ['hasEmail', 'hasPhone'], enrichment: ['enriched'], status: ['connected'],
      followersMin: '500', followersMax: '5000', connectionsMin: '200', roleTenure: 'm6',
      skills: ['React', 'Node, JS'], schools: ['MIT'], previousCompanies: ['Acme'],
    })).toEqual({
      contact: 'hasEmail,hasPhone', enrichment: 'enriched', status: 'connected',
      followersMin: '500', followersMax: '5000', connectionsMin: '200', roleTenure: 'm6',
      skills: ['React', 'Node, JS'], schools: ['MIT'], previousCompanies: ['Acme'],
    });
  });

  it('counts a min/max pair as one filter, and the menu badge leaves out the quick chips', () => {
    const f = { ...EMPTY_LEAD_FILTERS, followersMin: '1', followersMax: '9', contact: ['hasEmail'], skills: ['A', 'B'] };
    expect(countLeadFilters(f)).toBe(3); // followers pair, contact, skills
    expect(countMenuFilters(f)).toBe(2); // followers pair, skills
  });
});

describe('LeadFilterMenu', () => {
  /** The menu hands its state setter an updater; run it against the current value like React would. */
  const apply = (onChange, from = EMPTY_LEAD_FILTERS) => onChange.mock.calls.reduce((acc, [next]) => (typeof next === 'function' ? next(acc) : next), from);

  it('applies each change at once: picked boxes, a last-activity window, then a typed title when Enter adds it', () => {
    const onChange = vi.fn();
    renderWithProviders(<LeadFilterMenu value={EMPTY_LEAD_FILTERS} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: /filter leads/i }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'C-level' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'HR & Recruiting' }));
    fireEvent.click(screen.getByRole('radio', { name: '30 days' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'CTO' } });
    expect(apply(onChange).title).toEqual([]); // still typing: nothing is applied half-typed
    fireEvent.keyDown(screen.getByLabelText('Title'), { key: 'Enter' });

    expect(apply(onChange)).toEqual({ ...EMPTY_LEAD_FILTERS, title: ['CTO'], seniority: ['c_level'], jobFunction: ['hr'], lastActivity: 'd30' });
  });

  describe('several titles and locations', () => {
    /** A real state holder, so each chip is added on top of the last one the way the page does it. */
    function Harness({ initial = EMPTY_LEAD_FILTERS, probe }) {
      const [filters, setFilters] = useState(initial);
      probe.current = filters;
      return <LeadFilterMenu value={filters} onChange={setFilters} />;
    }
    const open = (initial) => {
      const probe = { current: null };
      renderWithProviders(<Harness initial={initial} probe={probe} />);
      fireEvent.click(screen.getByRole('button', { name: /filter leads/i }));
      return probe;
    };

    it('adds a chip on Enter, on a comma and on the Add button, ignores repeats, and splits a pasted list', () => {
      const probe = open();
      const box = screen.getByLabelText('Location');

      fireEvent.change(box, { target: { value: 'Germany' } });
      fireEvent.keyDown(box, { key: 'Enter' });
      fireEvent.change(box, { target: { value: 'Austria,' } });
      fireEvent.change(box, { target: { value: 'germany' } });
      fireEvent.keyDown(box, { key: 'Enter' }); // same place in another casing: ignored
      fireEvent.change(box, { target: { value: 'Switzerland' } });
      fireEvent.click(screen.getByRole('button', { name: 'Add Switzerland' }));
      expect(probe.current.location).toEqual(['Germany', 'Austria', 'Switzerland']);

      fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'CTO; Head of Sales, VP Engineering' } });
      expect(probe.current.title).toEqual(['CTO', 'Head of Sales', 'VP Engineering']);
    });

    it('removes one chip without touching the others, and Backspace on an empty box removes the last', () => {
      const probe = open({ ...EMPTY_LEAD_FILTERS, location: ['Germany', 'Austria', 'France'] });
      fireEvent.click(screen.getByRole('button', { name: 'Remove Austria' }));
      expect(probe.current.location).toEqual(['Germany', 'France']);
      fireEvent.keyDown(screen.getByLabelText('Location'), { key: 'Backspace' });
      expect(probe.current.location).toEqual(['Germany']);
    });

    it('tells a first-time user that several are allowed, and that location needs enrichment', () => {
      open();
      expect(screen.getByPlaceholderText('Type a title, press Enter')).toBeInTheDocument();
      expect(screen.getByText(/add as many as you like/i)).toBeInTheDocument();
      expect(screen.getByText(/only enriched leads have a location/i)).toBeInTheDocument();
    });

    it('turns text typed but not yet added into a chip when the box loses focus', () => {
      const probe = open();
      const box = screen.getByLabelText('Title');
      fireEvent.change(box, { target: { value: 'CFO' } });
      fireEvent.blur(box);
      expect(probe.current.title).toEqual(['CFO']);
    });
  });

  it('shows how many filters are on, and Clear all resets them', () => {
    const onChange = vi.fn();
    renderWithProviders(<LeadFilterMenu value={{ ...EMPTY_LEAD_FILTERS, title: ['CTO'], location: ['Berlin'] }} onChange={onChange} />);

    expect(screen.getByRole('button', { name: /filter leads/i })).toHaveTextContent('2');
    fireEvent.click(screen.getByRole('button', { name: /filter leads/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(apply(onChange, { ...EMPTY_LEAD_FILTERS, title: ['CTO'], location: ['Berlin'] })).toEqual(EMPTY_LEAD_FILTERS);
  });

  it('Clear all leaves the quick chips (contact, enrichment, status) alone', () => {
    const onChange = vi.fn();
    const from = { ...EMPTY_LEAD_FILTERS, title: ['CTO'], contact: ['hasEmail'], status: ['connected'] };
    renderWithProviders(<LeadFilterMenu value={from} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /filter leads/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(apply(onChange, from)).toEqual({ ...EMPTY_LEAD_FILTERS, contact: ['hasEmail'], status: ['connected'] });
  });

  it('presets set a followers range and a time-in-role pill', () => {
    const onChange = vi.fn();
    renderWithProviders(<LeadFilterMenu value={EMPTY_LEAD_FILTERS} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /filter leads/i }));
    fireEvent.click(screen.getByRole('button', { name: '5K+' }));
    fireEvent.click(screen.getByRole('radio', { name: /under 1 year/i }));
    expect(apply(onChange)).toMatchObject({ followersMin: '5000', followersMax: '', roleTenure: 'lt1' });
  });

  it('a preset that is already on shows as pressed, and clicking it clears the range', () => {
    const onChange = vi.fn();
    const from = { ...EMPTY_LEAD_FILTERS, followersMin: '5000' };
    renderWithProviders(<LeadFilterMenu value={from} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /filter leads/i }));
    const preset = screen.getByRole('button', { name: '5K+' });
    expect(preset.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(preset);
    expect(apply(onChange, from)).toMatchObject({ followersMin: '', followersMax: '' });
  });

  it('typing a range keeps digits only and applies after a short wait', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    renderWithProviders(<LeadFilterMenu value={EMPTY_LEAD_FILTERS} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /filter leads/i }));
    fireEvent.change(screen.getByLabelText('Connections minimum'), { target: { value: '2a0b0' } });
    expect(onChange).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(400); });
    vi.useRealTimers();
    expect(apply(onChange)).toMatchObject({ connectionsMin: '200' });
  });
});

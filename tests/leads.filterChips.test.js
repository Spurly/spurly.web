import { describe, it, expect, vi } from 'vitest';
import { describeLeadFilters, describePageFilters, describeRange, toggleIn } from 'src/products/leads/filterChips.js';
import { EMPTY_LEAD_FILTERS } from 'src/products/leads/constants/constants.js';
import {
  EMPTY_SNAPSHOT, isEmptySnapshot, snapshotToParams, paramsToSnapshot, withSnapshotParams, normalizeSnapshot,
} from 'src/products/leads/viewSnapshot.js';

describe('describeRange', () => {
  it('reads naturally on either side', () => {
    expect(describeRange('500', '5000')).toBe('500 to 5K');
    expect(describeRange('5000', '')).toBe('5K or more');
    expect(describeRange('', '499')).toBe('up to 499');
    expect(describeRange('', '')).toBe('');
  });
});

describe('describeLeadFilters', () => {
  it('has no chips for an empty filter, and leaves the quick chips out', () => {
    expect(describeLeadFilters(EMPTY_LEAD_FILTERS)).toEqual([]);
    expect(describeLeadFilters({ ...EMPTY_LEAD_FILTERS, contact: ['hasEmail'], enrichment: ['failed'], status: ['new'] })).toEqual([]);
  });

  it('makes one chip per value, in plain words, and each removes only itself', () => {
    const f = { ...EMPTY_LEAD_FILTERS, title: ['CTO', 'CFO'], location: ['Germany', 'Austria'], seniority: ['c_level', 'vp'], followersMin: '5000', roleTenure: 'm6', skills: ['React', 'Go'], previousCompanies: ['Acme'] };
    const chips = describeLeadFilters(f);
    expect(chips.map((c) => c.label)).toEqual([
      'Title: CTO', 'Title: CFO', 'Seniority: C-level', 'Seniority: VP', 'Location: Germany', 'Location: Austria', 'Followers: 5K or more',
      'In role: New in role (under 6 months)', 'Skill: React', 'Skill: Go', 'Previously at: Acme',
    ]);
    // Each title and location is its own chip, and removing one leaves the others.
    expect(chips.find((c) => c.label === 'Title: CTO').remove(f).title).toEqual(['CFO']);
    expect(chips.find((c) => c.label === 'Location: Austria').remove(f).location).toEqual(['Germany']);
    const vp = chips.find((c) => c.label === 'Seniority: VP');
    expect(vp.remove(f).seniority).toEqual(['c_level']);
    const fol = chips.find((c) => c.id === 'followers');
    expect(fol.remove(f)).toMatchObject({ followersMin: '', followersMax: '' });
    expect(chips.find((c) => c.id === 'skill:Go').remove(f).skills).toEqual(['React']);
    // each kind of filter wears its own hue
    expect(Object.fromEntries(chips.map((c) => [c.group, c.tone]))).toMatchObject({ title: 'blue', followers: 'violet', roleTenure: 'amber', skills: 'green' });
  });
});

describe('describePageFilters', () => {
  it('covers search, list, degree, activity and company, each with its own remover', () => {
    const set = { setQuery: vi.fn(), setActiveSearchId: vi.fn(), setConnectionDegree: vi.fn(), setActivityType: vi.fn(), setCompanies: vi.fn(), setLeadFilters: vi.fn() };
    const chips = describePageFilters(
      { q: 'ana', searchId: 's1', degree: [1, 2], activity: ['invite'], companies: ['Acme'], filters: { ...EMPTY_LEAD_FILTERS, location: ['Berlin'] } },
      { audienceName: 'Founders', set },
    );
    expect(chips.map((c) => c.label)).toEqual(['Search: ana', 'List: Founders', 'Degree: 1st', 'Degree: 2nd', 'Activity: Invite sent', 'Company: Acme', 'Location: Berlin']);
    chips[0].onRemove();
    chips[1].onRemove();
    expect(set.setQuery).toHaveBeenCalledWith('');
    expect(set.setActiveSearchId).toHaveBeenCalledWith(null);
    chips[2].onRemove();
    expect(set.setConnectionDegree.mock.calls[0][0]([1, 2])).toEqual([2]);
  });
});

describe('toggleIn', () => {
  it('adds and removes', () => {
    expect(toggleIn(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleIn(['a', 'b'], 'a')).toEqual(['b']);
    expect(toggleIn(undefined, 'a')).toEqual(['a']);
  });
});

describe('view snapshot <-> URL', () => {
  const view = normalizeSnapshot({
    q: 'ana', searchId: 'abc', degree: [1], activity: ['message'], companies: ['Acme, Inc.'],
    filters: { ...EMPTY_LEAD_FILTERS, contact: ['hasEmail'], followersMin: '500', skills: ['Node, JS', 'React'], title: ['CTO', 'VP, Sales'], location: ['Germany', 'Austria'] },
  });

  it('round-trips everything, including values with commas', () => {
    const params = new URLSearchParams(snapshotToParams(view));
    expect(paramsToSnapshot(params)).toEqual(view);
  });

  it('an empty view writes no params, and a URL with none reads as null', () => {
    expect(snapshotToParams(EMPTY_SNAPSHOT)).toEqual([]);
    expect(paramsToSnapshot(new URLSearchParams('lead=abc'))).toBeNull();
    expect(isEmptySnapshot(EMPTY_SNAPSHOT)).toBe(true);
    expect(isEmptySnapshot(view)).toBe(false);
  });

  it('keeps other params (?lead=) and replaces stale filter params', () => {
    const next = withSnapshotParams(new URLSearchParams('lead=9&f_title=old&f_skills=Stale'), normalizeSnapshot({ filters: { ...EMPTY_LEAD_FILTERS, location: ['Berlin', 'Munich'] } }));
    expect(next.get('lead')).toBe('9');
    expect(next.get('f_title')).toBeNull();
    expect(next.getAll('f_skills')).toEqual([]);
    expect(next.getAll('f_location')).toEqual(['Berlin', 'Munich']);
  });

  it('reads an older link or saved view that held one title / location as a string', () => {
    expect(paramsToSnapshot(new URLSearchParams('f_title=CTO&f_location=Berlin')).filters).toMatchObject({ title: ['CTO'], location: ['Berlin'] });
    expect(normalizeSnapshot({ filters: { title: ' CTO ', location: '' } }).filters).toMatchObject({ title: ['CTO'], location: [] });
    expect(isEmptySnapshot({ filters: { title: '', location: '  ' } })).toBe(true);
  });

  it('ignores junk in a hand-edited URL', () => {
    const s = paramsToSnapshot(new URLSearchParams('f_degree=7&f_degree=2&f_contact=bogus'));
    expect(s.degree).toEqual([2]);
  });
});

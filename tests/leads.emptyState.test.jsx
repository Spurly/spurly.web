import { describe, it, expect } from 'vitest';
import { emptyKind, emptyReason, hasValue } from 'src/products/leads/emptyState.js';

describe('emptyState', () => {
  it('returns null when there is a value', () => {
    expect(emptyKind({ currentTitle: 'CTO' }, 'currentTitle')).toBeNull();
    expect(emptyKind({ skills: ['a'] }, 'skills')).toBeNull();
    expect(hasValue({ followersCount: 0 }, 'followersCount')).toBe(false);
  });
  it.each([
    ['queued', 'queued'], ['enriching', 'enriching'], ['failed', 'failed'], ['none', 'notEnriched'], [undefined, 'notEnriched'],
  ])('status %s -> %s', (status, kind) => {
    expect(emptyKind({ enrichmentStatus: status }, 'location')).toBe(kind);
  });
  it('enriched list field: absent array is notRead, empty is notListed', () => {
    expect(emptyKind({ enrichmentStatus: 'enriched' }, 'skills')).toBe('notRead');
    expect(emptyKind({ enrichmentStatus: 'enriched', skills: [] }, 'skills')).toBe('notListed');
  });
  it('role start: noRole vs notListed', () => {
    expect(emptyKind({ enrichmentStatus: 'enriched' }, 'roleStartedAt')).toBe('noRole');
    expect(emptyKind({ enrichmentStatus: 'enriched', currentTitle: 'x' }, 'roleStartedAt')).toBe('notListed');
  });
  it('counts are notShown when enriched', () => {
    expect(emptyKind({ enrichmentStatus: 'enriched' }, 'connectionsCount')).toBe('notShown');
  });
  it('queued offers Enrich now so the user can skip the wait', () => {
    expect(emptyReason({ enrichmentStatus: 'queued' }, 'location').action).toBe('Enrich now');
  });
  it('failed shows the stored error and a retry', () => {
    const r = emptyReason({ name: 'Ann', enrichmentStatus: 'failed', lastEnrichError: 'rate limited' }, 'currentTitle');
    expect(r.body).toContain('rate limited');
    expect(r.action).toBe('Retry');
  });
});

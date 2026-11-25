import { describe, test, expect } from 'vitest';
import { contactState, safeWebUrl, displayUrl, isEmail, isPhone } from 'src/products/leads/contactState.js';

const enriched = { enrichmentStatus: 'enriched' };

describe('contactState', () => {
  test('shows values whenever LinkedIn gave some, whatever the degree', () => {
    expect(contactState({ ...enriched, connectionDegree: 3, emails: ['a@x.com'] }, 'emails')).toEqual({ kind: 'values', values: ['a@x.com'] });
  });

  test('not enriched: we do not know yet', () => {
    expect(contactState({ enrichmentStatus: 'none', connectionDegree: 1 }, 'emails').kind).toBe('notEnriched');
    expect(contactState({ enrichmentStatus: 'queued', emails: [] }, 'phones').kind).toBe('notEnriched');
  });

  test('enriched before contact details were saved (field absent) is "not loaded", not "not shared"', () => {
    expect(contactState({ ...enriched, connectionDegree: 1 }, 'emails').kind).toBe('notRead');
  });

  test('2nd/3rd degree with nothing: not a connection, carrying the degree', () => {
    expect(contactState({ ...enriched, connectionDegree: 2, emails: [] }, 'emails')).toEqual({ kind: 'notConnection', degree: 2 });
    expect(contactState({ ...enriched, connectionDegree: 3, phones: [] }, 'phones')).toEqual({ kind: 'notConnection', degree: 3 });
  });

  test('1st degree with nothing: connected but not shared', () => {
    expect(contactState({ ...enriched, connectionDegree: 1, emails: [] }, 'emails').kind).toBe('notShared');
  });

  test('websites have no degree rule: just none listed', () => {
    expect(contactState({ ...enriched, connectionDegree: 3, websites: [] }, 'websites').kind).toBe('noneListed');
  });
});

describe('link safety', () => {
  test('only http(s) websites are linkable', () => {
    expect(safeWebUrl('example.com/a')).toBe('https://example.com/a');
    expect(safeWebUrl('http://example.com')).toBe('http://example.com/');
    expect(safeWebUrl('javascript:alert(1)')).toBeNull();
    expect(safeWebUrl('data:text/html,hi')).toBeNull();
    expect(safeWebUrl('')).toBeNull();
  });
  test('display strips scheme, www and trailing slash', () => {
    expect(displayUrl('https://www.example.com/')).toBe('example.com');
    expect(displayUrl('https://example.com/about')).toBe('example.com/about');
  });
  test('email and phone shape checks', () => {
    expect(isEmail('a@x.com')).toBe(true);
    expect(isEmail('a@x.com" onmouseover="x')).toBe(false);
    expect(isPhone('+91 98765 43210')).toBe(true);
    expect(isPhone('call me')).toBe(false);
  });
});

import { describe, test, expect } from 'vitest';
import { formatTenure, formatDateRange, formatDuration, formatYearRange, formatMonthYear } from 'src/products/leads/formatTenure.js';

const now = new Date('2026-11-25T12:00:00Z');

describe('formatTenure', () => {
  test('years and months', () => expect(formatTenure('2024-08-10T00:00:00Z', now)).toBe('2y 3m'));
  test('whole years drop the months', () => expect(formatTenure('2024-11-01T00:00:00Z', now)).toBe('2y'));
  test('under a month', () => expect(formatTenure('2026-11-01T00:00:00Z', now)).toBe('<1m'));
  test('months only', () => expect(formatTenure('2026-06-01T00:00:00Z', now)).toBe('5m'));
  test('missing, junk or future is null', () => {
    expect(formatTenure(null, now)).toBeNull();
    expect(formatTenure('nope', now)).toBeNull();
    expect(formatTenure('2027-01-01T00:00:00Z', now)).toBeNull();
  });
});

describe('profile date formatting', () => {
  test('month and year', () => {
    expect(formatMonthYear('10/1/2026')).toBe('Oct 2026');
    expect(formatMonthYear('2021')).toBe('Jan 2021');
    expect(formatMonthYear('nope')).toBeNull();
  });
  test('ranges, current role reads Present', () => {
    expect(formatDateRange('8/1/2025', '1/1/2026')).toBe('Aug 2025 – Jan 2026');
    expect(formatDateRange('10/1/2026', '')).toBe('Oct 2026 – Present');
    expect(formatDateRange('', '')).toBeNull();
  });
  test('year range for education', () => {
    expect(formatYearRange('9/1/2021', '9/1/2025')).toBe('2021 – 2025');
  });
  test('duration', () => {
    expect(formatDuration('8/1/2025', '1/1/2026')).toBe('5 mos');
    expect(formatDuration('1/1/2024', '3/1/2026')).toBe('2 yrs 2 mos');
    expect(formatDuration('1/1/2025', '1/1/2026')).toBe('1 yr');
    expect(formatDuration('1/1/2026', '1/20/2026')).toBe('<1 mo');
    expect(formatDuration('x', '1/1/2026')).toBeNull();
  });
});

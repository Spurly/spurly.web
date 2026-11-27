import { EMPTY_LEAD_FILTERS, toValueList } from './constants/constants.js';

/**
 * A "view" is everything that narrows the Leads table: the search box, the audience, Degree, Activity, Company and every
 * filter in the Filters menu and quick chips. Pure helpers to turn one into URL params (so a filtered list can be shared or
 * reloaded) and back. Params are prefixed `f_` so they never collide with the page's own (`?lead=`).
 *
 *   snapshot = { q, searchId, degree: number[], activity: string[], companies: string[], filters: leadFilters }
 */
export const EMPTY_SNAPSHOT = { q: '', searchId: null, degree: [], activity: [], companies: [], filters: EMPTY_LEAD_FILTERS };

const PREFIX = 'f_';
const LIST_FILTER_KEYS = ['title', 'location', 'seniority', 'jobFunction', 'contact', 'enrichment', 'status', 'skills', 'schools', 'previousCompanies'];
const TEXT_FILTER_KEYS = ['lastActivity', 'followersMin', 'followersMax', 'connectionsMin', 'connectionsMax', 'roleTenure'];

export function normalizeSnapshot(s = {}) {
  const arr = (v) => (Array.isArray(v) ? v : []);
  return {
    q: typeof s.q === 'string' ? s.q : '',
    searchId: s.searchId || null,
    degree: arr(s.degree).map(Number).filter((d) => [1, 2, 3].includes(d)),
    activity: arr(s.activity).filter((a) => typeof a === 'string'),
    companies: arr(s.companies).filter((c) => typeof c === 'string'),
    // Title and location used to be one string; a saved view or an old link may still carry that.
    filters: { ...EMPTY_LEAD_FILTERS, ...(s.filters || {}), title: toValueList(s.filters?.title), location: toValueList(s.filters?.location) },
  };
}

/** True when nothing narrows the list. */
export function isEmptySnapshot(snapshot) {
  const s = normalizeSnapshot(snapshot);
  if (s.q.trim() || s.searchId || s.degree.length || s.activity.length || s.companies.length) return false;
  return !TEXT_FILTER_KEYS.some((k) => String(s.filters[k] ?? '').trim()) && !LIST_FILTER_KEYS.some((k) => s.filters[k]?.length);
}

/** The snapshot as URLSearchParams entries (only what is set). */
export function snapshotToParams(snapshot) {
  const s = normalizeSnapshot(snapshot);
  const out = [];
  const put = (k, v) => out.push([PREFIX + k, String(v)]);
  if (s.q.trim()) put('q', s.q.trim());
  if (s.searchId) put('list', s.searchId);
  s.degree.forEach((d) => put('degree', d));
  s.activity.forEach((a) => put('activity', a));
  s.companies.forEach((c) => put('company', c));
  TEXT_FILTER_KEYS.forEach((k) => { const v = String(s.filters[k] ?? '').trim(); if (v) put(k, v); });
  LIST_FILTER_KEYS.forEach((k) => s.filters[k].forEach((v) => put(k, v)));
  return out;
}

/** Read a snapshot back out of URLSearchParams; null when the URL carries no filters. */
export function paramsToSnapshot(searchParams) {
  const get = (k) => searchParams.get(PREFIX + k) || '';
  const all = (k) => searchParams.getAll(PREFIX + k);
  const any = [...searchParams.keys()].some((k) => k.startsWith(PREFIX));
  if (!any) return null;
  const filters = { ...EMPTY_LEAD_FILTERS };
  TEXT_FILTER_KEYS.forEach((k) => { filters[k] = get(k); });
  LIST_FILTER_KEYS.forEach((k) => { filters[k] = all(k); });
  return normalizeSnapshot({ q: get('q'), searchId: get('list') || null, degree: all('degree'), activity: all('activity'), companies: all('company'), filters });
}

/** Replace every filter param in `searchParams` with the snapshot's, leaving other params (like ?lead=) alone. Returns a new URLSearchParams. */
export function withSnapshotParams(searchParams, snapshot) {
  const next = new URLSearchParams(searchParams);
  [...next.keys()].filter((k) => k.startsWith(PREFIX)).forEach((k) => next.delete(k));
  snapshotToParams(snapshot).forEach(([k, v]) => next.append(k, v));
  return next;
}

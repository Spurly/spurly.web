import {
  LEAD_SENIORITY_OPTIONS, LEAD_FUNCTION_OPTIONS, LAST_ACTIVITY_WINDOWS, ROLE_TENURE_OPTIONS, EMPTY_LEAD_FILTERS, toValueList,
} from './constants/constants.js';

/**
 * The removable "what is filtering this list" chips, in plain language. Pure: no React, so it is unit-tested.
 *
 * Only the filters that have no control of their own on the page are described here. The quick chips (contact info,
 * enrichment, status) already show as pressed buttons, so they are left out and never appear twice.
 *
 * Each chip is { id, group, label, remove(prevFilters) -> nextFilters }.
 */

const GROUP_TONE = {
  title: 'blue', seniority: 'blue', jobFunction: 'blue',
  location: 'amber', lastActivity: 'amber', roleTenure: 'amber',
  followers: 'violet', connections: 'violet',
  skills: 'green', schools: 'green', previousCompanies: 'green',
};

const labelOf = (options, value) => options.find((o) => o.value === value)?.label ?? value;

const compact = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return String(n);
  if (v >= 1_000_000) return `${+(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${+(v / 1_000).toFixed(1)}K`;
  return String(v);
};

/** "500 to 5K", "5K or more", "under 500"; the box values are whole numbers. */
export function describeRange(min, max) {
  const lo = String(min ?? '').trim();
  const hi = String(max ?? '').trim();
  if (lo && hi) return `${compact(lo)} to ${compact(hi)}`;
  if (lo) return `${compact(lo)} or more`;
  if (hi) return `up to ${compact(hi)}`;
  return '';
}

const dropFrom = (key, value) => (prev) => ({ ...prev, [key]: (prev[key] || []).filter((x) => x !== value) });
const clearKeys = (...keys) => (prev) => ({ ...prev, ...Object.fromEntries(keys.map((k) => [k, EMPTY_LEAD_FILTERS[k]])) });

export function describeLeadFilters(f = EMPTY_LEAD_FILTERS) {
  const chips = [];
  const add = (id, group, label, remove) => chips.push({ id, group, label, remove, tone: GROUP_TONE[group] || 'blue' });

  for (const v of toValueList(f.title)) add(`title:${v}`, 'title', `Title: ${v}`, dropFrom('title', v));
  for (const v of f.seniority || []) add(`seniority:${v}`, 'seniority', `Seniority: ${labelOf(LEAD_SENIORITY_OPTIONS, v)}`, dropFrom('seniority', v));
  for (const v of f.jobFunction || []) add(`fn:${v}`, 'jobFunction', `Function: ${labelOf(LEAD_FUNCTION_OPTIONS, v)}`, dropFrom('jobFunction', v));
  for (const v of toValueList(f.location)) add(`location:${v}`, 'location', `Location: ${v}`, dropFrom('location', v));
  if (f.lastActivity) add('lastActivity', 'lastActivity', `Last activity: ${labelOf(LAST_ACTIVITY_WINDOWS, f.lastActivity)}`, clearKeys('lastActivity'));
  const followers = describeRange(f.followersMin, f.followersMax);
  if (followers) add('followers', 'followers', `Followers: ${followers}`, clearKeys('followersMin', 'followersMax'));
  const connections = describeRange(f.connectionsMin, f.connectionsMax);
  if (connections) add('connections', 'connections', `Connections: ${connections}`, clearKeys('connectionsMin', 'connectionsMax'));
  if (f.roleTenure) add('roleTenure', 'roleTenure', `In role: ${labelOf(ROLE_TENURE_OPTIONS, f.roleTenure)}`, clearKeys('roleTenure'));
  for (const v of f.skills || []) add(`skill:${v}`, 'skills', `Skill: ${v}`, dropFrom('skills', v));
  for (const v of f.schools || []) add(`school:${v}`, 'schools', `School: ${v}`, dropFrom('schools', v));
  for (const v of f.previousCompanies || []) add(`prev:${v}`, 'previousCompanies', `Previously at: ${v}`, dropFrom('previousCompanies', v));
  return chips;
}

/** Toggle one value in a list filter. */
export const toggleIn = (list = [], value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

const DEGREE_WORD = { 1: '1st', 2: '2nd', 3: '3rd' };
const ACTIVITY_WORD = { invite: 'Invite sent', message: 'Message sent', imported: 'Imported', enriched: 'Enriched' };

/**
 * Every removable chip for the whole view: the page-level filters (search, audience, Degree, Activity, Company) plus the Filters
 * menu's (describeLeadFilters). `set` is the setters from useLeadsPage. Each chip carries its own onRemove.
 */
export function describePageFilters(snapshot, { audienceName = '', set }) {
  const out = [];
  const add = (id, label, onRemove, tone = 'blue') => out.push({ id, label, onRemove, tone });
  if (snapshot.q?.trim()) add('q', `Search: ${snapshot.q.trim()}`, () => set.setQuery(''), 'blue');
  if (snapshot.searchId) add('list', `List: ${audienceName || 'Selected list'}`, () => set.setActiveSearchId(null), 'blue');
  for (const d of snapshot.degree || []) add(`degree:${d}`, `Degree: ${DEGREE_WORD[d] || d}`, () => set.setConnectionDegree((prev) => prev.filter((x) => x !== d)), 'green');
  for (const a of snapshot.activity || []) add(`activity:${a}`, `Activity: ${ACTIVITY_WORD[a] || a}`, () => set.setActivityType((prev) => prev.filter((x) => x !== a)), 'green');
  for (const c of snapshot.companies || []) add(`company:${c}`, `Company: ${c}`, () => set.setCompanies((prev) => prev.filter((x) => x !== c)), 'violet');
  for (const chip of describeLeadFilters(snapshot.filters)) add(chip.id, chip.label, () => set.setLeadFilters(chip.remove), chip.tone);
  return out;
}

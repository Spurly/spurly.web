export const PAGE_SIZE = 50;
/** Rows per page the All leads table offers; the server takes it as `limit` (it allows up to 200). */
export const LEAD_PAGE_SIZES = [50, 75, 100];
export const POLL_MS = 5000;

export const LEAD_EVENTS = {
  CREATE_SEARCH_SUCCESS: 'LEAD_CREATE_SEARCH_SUCCESS',
  CREATE_SEARCH_FAILURE: 'LEAD_CREATE_SEARCH_FAILURE',
  SEARCH_AUDIENCE_PARAMS_SUCCESS: 'LEAD_SEARCH_AUDIENCE_PARAMS_SUCCESS',
  SEARCH_AUDIENCE_PARAMS_FAILURE: 'LEAD_SEARCH_AUDIENCE_PARAMS_FAILURE',
  LIST_SEARCHES_SUCCESS: 'LEAD_LIST_SEARCHES_SUCCESS',
  LIST_SEARCHES_FAILURE: 'LEAD_LIST_SEARCHES_FAILURE',
  GET_SEARCH_SUCCESS: 'LEAD_GET_SEARCH_SUCCESS',
  GET_SEARCH_FAILURE: 'LEAD_GET_SEARCH_FAILURE',
  RUN_SEARCH_SUCCESS: 'LEAD_RUN_SEARCH_SUCCESS',
  RUN_SEARCH_FAILURE: 'LEAD_RUN_SEARCH_FAILURE',
  DELETE_SEARCH_SUCCESS: 'LEAD_DELETE_SEARCH_SUCCESS',
  DELETE_SEARCH_FAILURE: 'LEAD_DELETE_SEARCH_FAILURE',
  LIST_LEADS_SUCCESS: 'LEAD_LIST_LEADS_SUCCESS',
  LIST_LEADS_FAILURE: 'LEAD_LIST_LEADS_FAILURE',
  LIST_COMPANIES_SUCCESS: 'LEAD_LIST_COMPANIES_SUCCESS',
  LIST_COMPANIES_FAILURE: 'LEAD_LIST_COMPANIES_FAILURE',
  FILTER_COUNTS_SUCCESS: 'LEAD_FILTER_COUNTS_SUCCESS',
  FILTER_COUNTS_FAILURE: 'LEAD_FILTER_COUNTS_FAILURE',
  FILTER_OPTIONS_SUCCESS: 'LEAD_FILTER_OPTIONS_SUCCESS',
  FILTER_OPTIONS_FAILURE: 'LEAD_FILTER_OPTIONS_FAILURE',
  EXPORT_LEADS_SUCCESS: 'LEAD_EXPORT_LEADS_SUCCESS',
  EXPORT_LEADS_FAILURE: 'LEAD_EXPORT_LEADS_FAILURE',
  RESOLVE_PROFILE_SUCCESS: 'LEAD_RESOLVE_PROFILE_SUCCESS',
  RESOLVE_PROFILE_FAILURE: 'LEAD_RESOLVE_PROFILE_FAILURE',
  WITHDRAW_INVITATION_SUCCESS: 'LEAD_WITHDRAW_INVITATION_SUCCESS',
  WITHDRAW_INVITATION_FAILURE: 'LEAD_WITHDRAW_INVITATION_FAILURE',
  CREATE_LIST_SUCCESS: 'LEAD_CREATE_LIST_SUCCESS',
  CREATE_LIST_FAILURE: 'LEAD_CREATE_LIST_FAILURE',
  ADD_TO_AUDIENCE_SUCCESS: 'LEAD_ADD_TO_AUDIENCE_SUCCESS',
  ADD_TO_AUDIENCE_FAILURE: 'LEAD_ADD_TO_AUDIENCE_FAILURE',
  REMOVE_FROM_AUDIENCE_SUCCESS: 'LEAD_REMOVE_FROM_AUDIENCE_SUCCESS',
  REMOVE_FROM_AUDIENCE_FAILURE: 'LEAD_REMOVE_FROM_AUDIENCE_FAILURE',
  SOURCING_USAGE_SUCCESS: 'LEAD_SOURCING_USAGE_SUCCESS',
  SOURCING_USAGE_FAILURE: 'LEAD_SOURCING_USAGE_FAILURE',
  FOLLOWER_SOURCES_SUCCESS: 'LEAD_FOLLOWER_SOURCES_SUCCESS',
  FOLLOWER_SOURCES_FAILURE: 'LEAD_FOLLOWER_SOURCES_FAILURE',
};

/** Export: rows per request (the server's page ceiling) and the most rows one export reads. */
export const EXPORT_PAGE_SIZE = 200;
export const EXPORT_MAX_ROWS = 10000;

/** Default "profiles to fetch" — the old fixed import size. */
export const DEFAULT_FETCH_COUNT = 30;

/** Default "followers to import" — bigger than a search's: a follower list is cheap to page and the audience is usually the point. */
export const DEFAULT_FOLLOWERS_COUNT = 100;

/** Options for the table's "Last activity" type filter (server param `activityType`). */
export const ACTIVITY_TYPES = [
  { value: 'invite', label: 'Invite sent' },
  { value: 'message', label: 'Message sent' },
  { value: 'imported', label: 'Imported' },
  { value: 'enriched', label: 'Enriched' },
];

/**
 * Title-column filters. The `value` keys are the server's (spurly.backend products/hub/sourcing/constants/titleTaxonomy.js);
 * a key the server does not know is ignored there, so keep the two lists in step.
 */
export const LEAD_SENIORITY_OPTIONS = [
  { value: 'owner', label: 'Founder / Owner' },
  { value: 'c_level', label: 'C-level' },
  { value: 'vp', label: 'VP' },
  { value: 'director', label: 'Director / Head' },
  { value: 'manager', label: 'Manager' },
  { value: 'senior', label: 'Senior' },
  { value: 'entry', label: 'Entry / Intern' },
];

export const LEAD_FUNCTION_OPTIONS = [
  { value: 'engineering', label: 'Engineering / IT' },
  { value: 'product_design', label: 'Product & Design' },
  { value: 'sales', label: 'Sales & BD' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'hr', label: 'HR & Recruiting' },
  { value: 'finance', label: 'Finance' },
  { value: 'operations', label: 'Operations' },
  { value: 'customer', label: 'Support & CS' },
  { value: 'legal', label: 'Legal' },
  { value: 'healthcare', label: 'Healthcare' },
  { value: 'education', label: 'Education' },
  { value: 'consulting', label: 'Consulting' },
  { value: 'executive', label: 'General mgmt' },
];

/** "Last activity" as a date window; the server reads these presets (d7 | d30 | d90 | older90). */
export const LAST_ACTIVITY_WINDOWS = [
  { value: '', label: 'Any time' },
  { value: 'd7', label: '7 days' },
  { value: 'd30', label: '30 days' },
  { value: 'd90', label: '90 days' },
  { value: 'older90', label: 'Idle 90d+' },
];

/** Quick chips above the table. The `value` keys are the server's (spurly.backend sourcing/service/leadFilters.js). */
export const CONTACT_CHIPS = [
  { value: 'hasEmail', label: 'Has email' },
  { value: 'hasPhone', label: 'Has phone' },
  { value: 'hasWebsite', label: 'Has website' },
  { value: 'none', label: 'No email or phone' },
];
export const ENRICHMENT_CHIPS = [
  { value: 'enriched', label: 'Enriched' },
  { value: 'pending', label: 'Not enriched yet' },
  { value: 'failed', label: 'Failed' },
];
export const STATUS_CHIPS = [
  { value: 'new', label: 'Not contacted' },
  { value: 'invited', label: 'Invited' },
  { value: 'connected', label: 'Connected' },
];

/** Time in the current role (from "In role"). The server reads roleTenure presets m6 | lt1 | y1_3 | y3plus. */
export const ROLE_TENURE_OPTIONS = [
  { value: 'm6', label: 'New in role (under 6 months)' },
  { value: 'lt1', label: 'Under 1 year' },
  { value: 'y1_3', label: '1 to 3 years' },
  { value: 'y3plus', label: '3 years or more' },
];

/** One-click ranges for the Followers and Connections filters; the boxes under them take any min/max. */
export const FOLLOWER_PRESETS = [
  { label: 'Under 500', min: '', max: '499' },
  { label: '500 to 5K', min: '500', max: '5000' },
  { label: '5K+', min: '5000', max: '' },
];
/** LinkedIn reports connections up to 500 and "500+" beyond, so the top preset is open-ended at 500. */
export const CONNECTION_PRESETS = [
  { label: 'Under 200', min: '', max: '199' },
  { label: '200 to 499', min: '200', max: '499' },
  { label: '500+', min: '500', max: '' },
];

export const EMPTY_LEAD_FILTERS = {
  title: [], seniority: [], jobFunction: [], location: [], lastActivity: '',
  contact: [], enrichment: [], status: [],
  followersMin: '', followersMax: '', connectionsMin: '', connectionsMax: '',
  roleTenure: '', skills: [], schools: [], previousCompanies: [],
};

const has = (v) => Array.isArray(v) && v.length > 0;
const text = (v) => (typeof v === 'string' ? v.trim() : '');

/** Most values the Title and Location boxes take; the server caps at the same number. */
export const MAX_MULTI_VALUES = 10;

/**
 * Title and Location hold a LIST of typed values (matched as "any of"). Older saved views and links stored one string, so a
 * string becomes a one-item list. Blanks and case-insensitive repeats are dropped.
 */
export function toValueList(raw) {
  const list = Array.isArray(raw) ? raw : [raw];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const value = text(item).replace(/\s+/g, ' ');
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out.slice(0, MAX_MULTI_VALUES);
}

/** The query params for a leadFilters object; only the filters that are set. List values for title, location, skills, schools and previous companies stay arrays (values can contain commas). */
export function leadFilterParams(f = EMPTY_LEAD_FILTERS) {
  const out = {};
  if (toValueList(f.title).length) out.title = toValueList(f.title);
  if (has(f.seniority)) out.seniority = f.seniority.join(',');
  if (has(f.jobFunction)) out.jobFunction = f.jobFunction.join(',');
  if (toValueList(f.location).length) out.location = toValueList(f.location);
  if (f.lastActivity) out.lastActivity = f.lastActivity;
  if (has(f.contact)) out.contact = f.contact.join(',');
  if (has(f.enrichment)) out.enrichment = f.enrichment.join(',');
  if (has(f.status)) out.status = f.status.join(',');
  if (text(f.followersMin)) out.followersMin = text(f.followersMin);
  if (text(f.followersMax)) out.followersMax = text(f.followersMax);
  if (text(f.connectionsMin)) out.connectionsMin = text(f.connectionsMin);
  if (text(f.connectionsMax)) out.connectionsMax = text(f.connectionsMax);
  if (f.roleTenure) out.roleTenure = f.roleTenure;
  if (has(f.skills)) out.skills = f.skills;
  if (has(f.schools)) out.schools = f.schools;
  if (has(f.previousCompanies)) out.previousCompanies = f.previousCompanies;
  return out;
}

/** How many filters are set, counting a min/max pair as one (the badge on the Filters button). The quick chips count too. */
export function countLeadFilters(f = EMPTY_LEAD_FILTERS) {
  const p = leadFilterParams(f);
  const pair = (a, b) => (a in p || b in p ? 1 : 0);
  const rest = Object.keys(p).filter((k) => !['followersMin', 'followersMax', 'connectionsMin', 'connectionsMax'].includes(k)).length;
  return rest + pair('followersMin', 'followersMax') + pair('connectionsMin', 'connectionsMax');
}

/** Filters that live inside the Filters menu (not the quick chips): what the menu's own badge counts. */
export function countMenuFilters(f = EMPTY_LEAD_FILTERS) {
  return countLeadFilters({ ...f, contact: [], enrichment: [], status: [] });
}

/**
 * Why a Leads-table cell is empty, for every column that can be (contact details have their own rules in
 * contactState.js). Pure: returns null when the field has a value, else the reason to explain.
 *
 * The scenarios, in the order they are checked:
 *   queued / enriching   a lookup is in flight — "check back in a moment"
 *   failed               the last lookup failed — shows the stored error and offers a retry
 *   notEnriched          never read — we simply do not know yet
 *   notRead              enriched before this field was saved (list fields only: the array is absent, not empty)
 *   notListed / noRole / notShown   enriched, and LinkedIn really has nothing — nothing to retry
 */
const NOUN = {
  currentTitle: { label: 'job title', empty: 'a current job title', chip: 'No title' },
  companyName: { label: 'company', empty: 'a current company', chip: 'No company' },
  location: { label: 'location', empty: 'a location', chip: 'Not listed' },
  followersCount: { label: 'follower count', empty: 'a follower count', chip: 'Not shown' },
  connectionsCount: { label: 'connection count', empty: 'a connection count', chip: 'Not shown' },
  roleStartedAt: { label: 'start date', empty: 'a start date for the current role', chip: 'No start date' },
  experience: { label: 'work history', empty: 'any work experience', chip: 'None listed' },
  education: { label: 'education', empty: 'any education', chip: 'None listed' },
  skills: { label: 'skills', empty: 'any skills', chip: 'None listed' },
};
const LISTS = new Set(['experience', 'education', 'skills']);

export function hasValue(row = {}, field) {
  const v = row[field];
  if (Array.isArray(v)) return v.filter(Boolean).length > 0;
  if (field === 'followersCount') return Number(v) > 0;
  if (typeof v === 'number') return true;
  return v != null && String(v).trim() !== '';
}

/** The kind only, for tests and callers that don't need the copy. */
export function emptyKind(row = {}, field) {
  if (hasValue(row, field)) return null;
  const status = row.enrichmentStatus;
  if (status === 'queued') return 'queued';
  if (status === 'enriching') return 'enriching';
  if (status === 'failed') return 'failed';
  if (status !== 'enriched') return 'notEnriched';
  if (LISTS.has(field) && !Array.isArray(row[field])) return 'notRead';
  if (field === 'roleStartedAt') {
    const hasRole = Boolean(row.currentTitle || row.companyName);
    return hasRole ? 'notListed' : 'noRole';
  }
  if (field === 'followersCount' || field === 'connectionsCount') return 'notShown';
  return 'notListed';
}

export function emptyReason(row = {}, field) {
  const kind = emptyKind(row, field);
  const n = NOUN[field] || { label: 'value', empty: 'this', chip: 'None' };
  const name = row.name || 'This person';
  switch (kind) {
    case 'queued':
      return { chip: 'Queued', tone: 'neutral', title: 'Waiting to be enriched', body: `${name} is in the enrichment queue. Their ${n.label} will appear once LinkedIn has been read.`, steps: ['Wait for the queue to reach them, or enrich now to skip ahead'], action: 'Enrich now' };
    case 'enriching':
      return { chip: 'Enriching…', tone: 'neutral', title: 'Enriching now', body: `We're reading ${name}'s LinkedIn profile right now. Their ${n.label} will fill in when it finishes.` };
    case 'failed':
      return {
        chip: 'Failed',
        tone: 'danger',
        title: 'Enrichment failed',
        body: row.lastEnrichError
          ? `We couldn't read ${name}'s profile: ${row.lastEnrichError}`
          : `We couldn't read ${name}'s LinkedIn profile, so their ${n.label} is unknown.`,
        steps: ['Try enriching again'],
        action: 'Retry',
      };
    case 'notRead':
      return {
        chip: 'Not loaded',
        tone: 'neutral',
        title: `${n.label[0].toUpperCase()}${n.label.slice(1)} not loaded`,
        body: `${name} was enriched before Spurly saved ${n.label}, so it hasn't been read from the stored profile.`,
        steps: ['Enrich this lead again to load it'],
        action: 'Enrich again',
      };
    case 'noRole':
      return { chip: 'No current role', tone: 'neutral', title: 'No current role', body: `${name}'s LinkedIn profile doesn't show a current position, so there's no time-in-role to calculate.` };
    case 'notShown':
      return { chip: n.chip, tone: 'neutral', title: `No ${n.label} to show`, body: `LinkedIn returned no ${n.label} for ${name}. Some profiles hide it.` };
    case 'notListed':
      return { chip: n.chip, tone: 'neutral', title: `No ${n.label} listed`, body: `${name}'s LinkedIn profile doesn't include ${n.empty}.` };
    default:
      return {
        chip: 'Not enriched',
        tone: 'neutral',
        title: 'Not enriched yet',
        body: `We haven't read ${name}'s full LinkedIn profile yet, so we don't know their ${n.label}.`,
        steps: ['Enrich this lead', `Their ${n.label}, if LinkedIn has one, appears here`],
        action: 'Enrich now',
      };
  }
}

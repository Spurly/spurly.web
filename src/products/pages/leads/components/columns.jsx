import { Badge } from 'src/core/primitives';
import {
  ChipCell,
  CompanyCell,
  TextCell,
  NumberCell,
  PersonCell,
  LocationCell,
  ActivityCell,
} from 'src/core/DataTable';
import { formatTenure } from 'src/products/leads/formatTenure.js';
import { EmptyCell } from './EmptyCell.jsx';
import { hasValue } from 'src/products/leads/emptyState.js';
import { ExperienceCell, EducationCell, SkillsCell } from './ProfileListCells.jsx';
import { WebsiteCell } from './ContactCells.jsx';

/** 1st / 2nd / 3rd, from the normalised degree the backend stores. */
const DEGREE_LABEL = { 1: '1st', 2: '2nd', 3: '3rd' };
const DEGREE_TONE = { 1: 'success', 2: 'accent', 3: 'neutral' };

/**
 * Follower counts are BUCKETS, not counts.
 *
 * LinkedIn returned 3000, 21000, 2000 — round numbers because that is what it
 * publishes, the same way a profile reads "3K followers". Rendering "21,000"
 * claims a precision nobody has, and a comma-formatted figure is exactly the
 * kind of number someone quotes in a pitch. "21K" says what we actually know.
 */
export function formatFollowers(n) {
  if (n == null) return '—';
  if (n >= 1_000_000) return `${Math.round(n / 100_000) / 10}M`;
  if (n >= 1_000) {
    const k = n / 1000;
    // 1.5K reads as measured; 21.0K reads as false precision.
    return `${k < 10 ? Math.round(k * 10) / 10 : Math.round(k)}K`;
  }
  return String(n);
}

/**
 * Columns for hub leads.
 *
 * COMPANY AND TITLE, PHASE 6 (1b) — these are populated by the LAZY resolve
 * pass (opening the lead drawer fires `GET /hub/leads/:id/profile`, see
 * LeadDrawer.jsx), not by the search import. A search-only row has neither:
 * there is no `current_positions`/`work_experience` on a search result (only
 * on the full-profile endpoint), which is exactly why this column used to not
 * exist at all — "empty on every row is worse than no column." That reasoning
 * no longer holds now that the fields fill in for real once a row is opened,
 * but it means these two columns are correctly blank for a lead nobody has
 * looked at yet, not broken. There is still deliberately no `industry`
 * column: verified live 2026-09-10 (see [[hub_phase6_kickoff]]) that neither
 * endpoint returns one.
 *
 * The company/title are still legible in the headline
 * ("Head of Sales at Energy One Ltd") for a row that hasn't been resolved —
 * this column is a faster scan once it has been, not a replacement.
 *
 * Close to the Contacts columns but not the same table and not the same data:
 * these people came from a search the user ran, not from a profile they chose
 * to capture, so there is no outreach status yet and no notes. Both arrive with
 * the sending engine; columns for them now would be empty forever.
 *
 * Degree is present here and absent on Connections for the opposite reason —
 * there every row is 1st by definition, here it is the single most useful
 * filter, because a 1st-degree lead cannot be invited and a 3rd may not be
 * reachable at all.
 */
/*
 * v3 (Blue identity) — the Leads v2 table, column for column:
 *
 *   Name (+ headline under it) · Title · Company · Location · Deg ·
 *   Fit · Signal · Status · Enrichment · Last activity
 *
 * Fit and Signal were drawn as SOON placeholders and have been removed (no scoring pass exists yet — see
 * docs/UI_REDESIGN_DEFERRED_FEATURES.md §1); add them back when there is something real to show.
 *
 * Status is DERIVED from real fields, never guessed: a 1st-degree lead is
 * Connected; one with an invitation out is Invited; everyone else is New.
 * Last activity is the latest invite / message sent, else when the lead was
 * imported. The LinkedIn link lives on the lead drawer (one click away) —
 * the handoff's table has no link column.
 *
 * Followers dropped off the table (it was never in the handoff). The value
 * is still in the lead drawer's profile block.
 */
const STATUS_VIEW = {
  connected: { label: 'Connected', tone: 'success' },
  invited: { label: 'Invited', tone: 'accent' },
  new: { label: 'New', tone: 'neutral' },
};

/** Row stripe colour: connected leads green, invited blue, new leads none. */
export function leadRowTone(row = {}) {
  const s = leadStatus(row);
  return s === 'connected' ? 'success' : s === 'invited' ? 'accent' : null;
}

export function leadStatus(row = {}) {
  if (row.connectionDegree === 1) return 'connected';
  if (row.pendingInvitationSentAt || row.pendingInvitationId) return 'invited';
  return 'new';
}

function StatusCell({ row }) {
  const view = STATUS_VIEW[leadStatus(row)];
  return (
    <Badge tone={view.tone} dot>
      {view.label}
    </Badge>
  );
}

function activityOf(row = {}) {
  // Whichever of invite / message happened most recently; else the import.
  const sent = [
    row.pendingInvitationSentAt && { label: 'Invite sent', at: row.pendingInvitationSentAt },
    row.lastMessageSentAt && { label: 'Message sent', at: row.lastMessageSentAt },
  ].filter(Boolean);
  if (sent.length > 0) return sent.reduce((a, b) => (new Date(b.at) > new Date(a.at) ? b : a));
  if (row.createdAt) return { label: 'Imported', at: row.createdAt };
  return { label: null, at: null };
}

/** Names of the accounts that hold a lead, for the all-accounts view. */
function foundByText(row, names) {
  const list = (row.orgAccountIds || []).map((id) => names.get(String(id))).filter(Boolean);
  return list.join(', ');
}

export const hubLeadColumns = [
  {
    key: 'name',
    label: 'Name',
    width: 250,
    locked: true, // identity column: stays at the left edge while the rest are reordered
    sortable: true,
    title: (row) => [row.name, row.headline].filter(Boolean).join(' — '),
    render: (value, row) => (
      <PersonCell name={value} avatar={row.profilePictureUrl} profileUrl={row.profileUrl} subtitle={row.headline} />
    ),
  },
  {
    key: 'currentTitle',
    label: 'Title',
    width: 176,
    title: (row) => row.currentTitle,
    // Blank until the lead's full profile has been resolved (open the
    // drawer, or enrich) — correctly empty, not broken.
    render: (value, row) => (hasValue(row, 'currentTitle') ? <TextCell value={value} tone="primary" /> : <EmptyCell row={row} field="currentTitle" />),
  },
  {
    key: 'companyName',
    label: 'Company',
    width: 180,
    sortable: true,
    title: (row) => row.companyName,
    render: (value, row) => (hasValue(row, 'companyName') ? <CompanyCell value={value} /> : <EmptyCell row={row} field="companyName" />),
  },
  {
    key: 'location',
    label: 'Location',
    width: 200,
    sortable: true,
    render: (value, row) => (hasValue(row, 'location') ? <LocationCell value={value} flag /> : <EmptyCell row={row} field="location" />),
  },
  // Contact details: the cell reads the whole row (it needs degree and enrichment state to explain an empty one), so
  // the column keys are the lead's own arrays but render ignores the value.
  // Email and Phone columns are hidden for now (product decision). Restore these two entries to bring them back.
  // {
  //   key: 'emails',
  //   label: 'Email',
  //   width: 240,
  //   render: (_v, row) => <EmailCell row={row} />,
  // },
  // {
  //   key: 'phones',
  //   label: 'Phone',
  //   width: 210,
  //   render: (_v, row) => <PhoneCell row={row} />,
  // },
  {
    key: 'websites',
    label: 'Website',
    width: 220,
    render: (_v, row) => <WebsiteCell row={row} />,
  },
  {
    key: 'connectionDegree',
    label: 'Degree',
    width: 100,
    align: 'center',
    render: (value) => (
      <ChipCell value={DEGREE_LABEL[value] ?? null} mono tone={DEGREE_TONE[value]} dot />
    ),
  },
  {
    key: 'followersCount',
    label: 'Followers',
    width: 110,
    align: 'right',
    sortable: true,
    // A bucket ("21K"), not a count — see formatFollowers.
    render: (value, row) => (hasValue(row, 'followersCount') ? <NumberCell mono value={value} format={formatFollowers} /> : <EmptyCell row={row} field="followersCount" />),
  },
  {
    key: 'connectionsCount',
    label: 'Connections',
    width: 124,
    align: 'right',
    // Only on an enriched lead — blank otherwise.
    render: (value, row) => (hasValue(row, 'connectionsCount') ? <NumberCell mono value={value} /> : <EmptyCell row={row} field="connectionsCount" />),
  },
  {
    key: 'roleStartedAt',
    label: 'In role',
    width: 100,
    align: 'right',
    title: (row) => (row.roleStartedAt ? `Since ${new Date(row.roleStartedAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}` : ''),
    render: (value, row) => (hasValue(row, 'roleStartedAt') && formatTenure(value) ? <NumberCell mono value={formatTenure(value)} /> : <EmptyCell row={row} field="roleStartedAt" />),
  },
  {
    key: 'experience',
    label: 'Experience',
    width: 270,
    render: (value, row) => (hasValue(row, 'experience') ? <ExperienceCell value={value} /> : <EmptyCell row={row} field="experience" />),
  },
  {
    key: 'education',
    label: 'Education',
    width: 270,
    render: (value, row) => (hasValue(row, 'education') ? <EducationCell value={value} /> : <EmptyCell row={row} field="education" />),
  },
  {
    key: 'skills',
    label: 'Skills',
    width: 230,
    render: (value, row) => (hasValue(row, 'skills') ? <SkillsCell value={value} /> : <EmptyCell row={row} field="skills" />),
  },
  {
    key: 'leadStatus',
    label: 'Status',
    width: 128,
    render: (_value, row) => <StatusCell row={row} />,
  },
  {
    key: 'enrichmentStatus',
    label: 'Enrichment',
    width: 150,
    render: (value, row) => <EnrichStatusCell value={value} row={row} />,
  },
  {
    key: 'lastActivity',
    label: 'Last activity',
    width: 140,
    render: (_value, row) => {
      const a = activityOf(row);
      return <ActivityCell label={a.label} at={a.at} />;
    },
  },
];

/**
 * Enrichment status, one badge per state — same shape as importedLeads'
 * own EnrichStatusCell (stagingColumns.jsx), reused here rather than shared
 * because the two enums differ ('none'/'failed' carry a `lastEnrichError`
 * here; ImportedLead's is 'pending'/'enrichError').
 */
const ENRICH_STATUS = {
  none:      { label: 'Not enriched', tone: 'neutral', dot: true },
  queued:    { label: 'Queued',       tone: 'warning', dot: true },
  enriching: { label: 'Enriching',    tone: 'info',    dot: true, pulse: true },
  enriched:  { label: 'Enriched',     tone: 'success', dot: true },
  failed:    { label: 'Failed',       tone: 'danger',  dot: true },
};

export function EnrichStatusCell({ value, row = {} }) {
  const s = ENRICH_STATUS[value] || ENRICH_STATUS.none;
  // The failure reason is the most useful thing here, and a tooltip keeps it
  // out of the way until something has actually gone wrong.
  const title = value === 'failed' && row.lastEnrichError ? row.lastEnrichError : undefined;
  // Queued by the automatic daily sweep rather than by a person: say so, so a lead nobody selected does not look like a mystery.
  const auto = value === 'queued' && row.enrichAuto === true;
  return <Badge variant="minimal" tone={s.tone} dot={s.dot} pulse={s.pulse} title={auto ? 'Queued automatically' : title}>{auto ? 'Queued · auto' : s.label}</Badge>;
}

/**
 * Columns for the "Needs enrichment" tab — the same table. Enrichment is
 * already a column in v3, so this is the one array under a second name
 * (kept so the page, and anything importing it, stays unchanged).
 */
export const hubLeadEnrichColumns = hubLeadColumns;

/**
 * The leads table for the all-accounts view: how far each account is connected to a person is different per account, so
 * the single "Degree" column makes no sense here and is dropped; "Found by" says which accounts hold each person.
 */
export function hubLeadColumnsForAllAccounts(accounts = []) {
  const names = new Map(accounts.map((a) => [String(a.id), a.name || a.publicIdentifier || 'LinkedIn account']));
  const found = {
    key: 'orgAccountIds',
    label: 'Found by',
    width: 170,
    title: (row) => foundByText(row, names),
    render: (value, row) => <TextCell value={foundByText(row, names) || null} tone="secondary" />,
  };
  const rest = hubLeadColumns.filter((col) => col.key !== 'connectionDegree');
  const at = rest.findIndex((col) => col.key === 'location');
  return [...rest.slice(0, at + 1), found, ...rest.slice(at + 1)];
}

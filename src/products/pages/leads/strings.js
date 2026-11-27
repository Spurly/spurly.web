/**
 * Static UI copy for the leads page.
 *
 * STATIC only — see campaigns/strings.js for the scope this follows across
 * the app: no i18n library is installed, so this is one reviewable place for
 * fixed copy, not a translation layer. The page subtitle (people/audience
 * counts) and the toast messages built from a request's result stay inline
 * where they're assembled.
 */
export const leadsStrings = {
  pageTitle: 'Leads',
  // The handoff's line is "…sourced for you, scored against your ICP". Fit
  // scoring is not built yet, so the scoring clause waits for it.
  pageSubtitle: 'Everyone Spurly has sourced for you. Imports keep running in the background — the list fills in as pages come back.',
  newAudience: 'New audience',
  exportCsv: 'Export CSV',
  exportHint: 'Download leads as a spreadsheet',
  exportPage: 'Export this page',
  exportPageHint: (n) => `${n.toLocaleString()} ${n === 1 ? 'lead' : 'leads'} shown, with your current filters`,
  exportAll: 'Bulk export',
  exportAllHint: (n) => `All ${n.toLocaleString()} ${n === 1 ? 'lead' : 'leads'} matching your current filters`,
  tabs: {
    all: 'All leads',
    enrich: 'Needs enrichment',
  },
  enrichTab: {
    searchPlaceholder: 'Search name, headline, company',
    emptyMessage: 'Nothing needs enrichment',
    emptyHint: 'Every captured lead here already has a full profile.',
    enrichSelected: 'Create enrichment campaign',
  },
  connectLinkedIn: {
    title: 'Connect LinkedIn first',
    body: 'Connect your LinkedIn account before importing.',
    hint: 'Searches run through your own account, so there is nothing to read results with until it is linked.',
    cta: 'Go to LinkedIn settings',
  },
  // The Filter menu (Title, Seniority, Function, Location, Last activity).
  filterMenu: {
    button: 'Filters',
    title: 'Filter leads by title, location and activity',
    titleLabel: 'Title',
    titlePlaceholder: 'Type a title, press Enter',
    titleHint: 'Add as many as you like: leads matching any one are shown. CTO also finds Chief Technical Officer.',
    addAnother: 'Add another…',
    limitReached: 'Limit reached',
    seniorityLabel: 'Seniority',
    functionLabel: 'Function',
    groupHint: 'Read from the job title, in English and German. A title can match more than one.',
    locationLabel: 'Location',
    locationPlaceholder: 'Type a place, press Enter',
    locationHint: 'Add several, like Germany and Austria. Only enriched leads have a location, so leads not enriched yet will not match.',
    activityLabel: 'Last activity',
    clear: 'Clear all',
  },
  filteredBy: 'Filtered by',
  untitledAudience: 'Untitled audience',
  table: {
    searchPlaceholder: 'Search by name, headline or company',
    emptyMessageFiltered: 'No leads from this audience yet',
    emptyMessageAll: 'No leads yet',
    emptyForAccount: (name) => `No leads from ${name} yet`,
    emptyForAccountHint: 'This account has not fetched or imported anyone. Switch Acting as to another account, see everyone from every account, or fetch an audience for this one.',
    viewAllAccounts: 'View all accounts’ leads',
    emptyHintNoAudience: 'Paste a LinkedIn search you already trust, or build one from LinkedIn’s filters. Imports run in the background — this fills in as pages come back.',
    emptyHintImporting: 'Imports run in the background — this fills in as pages come back.',
    createCampaign: 'Send requests',
    draftOpeners: 'Draft openers',
    createMessageCampaign: 'Send messages',
    createEnrichmentCampaign: 'Enrich',
    enrollPlaceholder: 'Enroll in sequence…',
    enrolling: 'Enrolling…',
    enrollTitleDisabled: 'Create a sequence first',
    enrollTitleEnabled: 'Enroll the selection in a sequence',
    // The "which audience am I looking at" picker, right on the table —
    // moved out of the dock so filtering the list doesn't require opening a
    // panel first. Defaults to everyone.
    listFilterLabel: 'Filter by list',
    listFilterAll: 'All people',
    addToList: 'Add to list…',
    addingToList: 'Saving…',
    newList: '+ New list',
    removeFromList: 'Remove from list',
  },
  dock: {
    label: 'Audiences',
    saved: 'saved',
    buildNew: 'Build a new one',
  },
};

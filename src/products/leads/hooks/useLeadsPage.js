import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast, useConfirm } from 'src/core/primitives';
import { getToastError } from 'src/shared/utils/apiError';
import EventEmitter from 'src/shared/utils/EventEmitter.js';
import leadController from '../controller/lead.js';
import campaignController from 'src/products/campaigns/controller/campaign.js';
import { CAMPAIGN_EVENTS } from 'src/products/campaigns/constants/constants.js';
import enrichmentCampaignController from 'src/products/enrichment/controller/campaign.js';
import { ENRICHMENT_EVENTS } from 'src/products/enrichment/constants/constants.js';
import sequenceController from 'src/products/sequences/controller/sequence.js';
import { SEQUENCE_EVENTS } from 'src/products/sequences/constants/constants.js';
import { isBusy } from './audience.js';
import { PAGE_SIZE, POLL_MS, LEAD_EVENTS, EMPTY_LEAD_FILTERS, leadFilterParams } from '../constants/constants.js';
import { normalizeSnapshot } from '../viewSnapshot.js';
import { buildLeadsCsv, leadsExportFilename } from '../exportCsv.js';
import { downloadFile } from 'src/shared/utils/csvExport.js';

/**
 * All state and orchestration for the hub leads page — importing an
 * audience, the leads table, selection actions (create campaign / enroll in
 * a sequence), and the lead drawer. Moved out of the page component itself
 * so the page is UI only; every effect, poll, and error-toast path below is
 * unchanged from when it lived there.
 *
 * Every server call goes through a controller, which reports back over an
 * EventEmitter instead of returning a promise — this hook has no
 * async/await or try/catch of its own. Loaders that can overlap
 * (loadSearches/loadLeads/loadEnrichLeads race against typing and polling)
 * use a fresh, one-shot EventEmitter per call plus a "latest call wins"
 * token ref — the event-driven replacement for the AbortController this
 * hook used to carry, since none of these gateway calls ever actually
 * supported real request cancellation; the signal only ever gated which
 * response's setState calls survived.
 */
export function useLeadsPage({ initialSnapshot = null } = {}) {
  const init = initialSnapshot ? normalizeSnapshot(initialSnapshot) : null;
  const [searches, setSearches] = useState([]);
  const [leads, setLeads] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0 });
  const [activeSearchId, setActiveSearchId] = useState(init?.searchId ?? null);
  const [query, setQuery] = useState(init?.q ?? '');
  // Degree-of-connection filter (the table's Degree control) — an array
  // of numbers (1/2/3), sent to the server as a comma-separated list.
  // Server-side like every other filter here: the table is paginated, so
  // filtering only the page already in memory would silently hide matches
  // sitting on other pages.
  const [connectionDegree, setConnectionDegree] = useState(init?.degree ?? []);
  // "Last activity" type filter — an array of 'invite' / 'message', sent
  // comma-separated. Server-side for the same pagination reason as above.
  const [activityType, setActivityType] = useState(init?.activity ?? []);
  // Company filter — exact company names (the Company dropdown, which pages
  // its options from GET /hub/lead-companies). Server-side like the rest.
  const [companies, setCompanies] = useState(init?.companies ?? []);
  // The Filter menu: Title (synonym-aware), Seniority, Function, Location and a Last-activity window. Server-side, same reason.
  const [leadFilters, setLeadFilters] = useState(init?.filters ?? EMPTY_LEAD_FILTERS);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  // Rows per page on the All leads table (50 / 75 / 100). The server takes it as `limit`.
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [submitting, setSubmitting] = useState(false);
  const [needsAccount, setNeedsAccount] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [creating, setCreating] = useState(false);
  const [creatingEnrichment, setCreatingEnrichment] = useState(false);
  const [selectedLead, setSelectedLead] = useState(null);
  const [sequences, setSequences] = useState([]);
  const [poolCreateError, setPoolCreateError] = useState(null);
  const [enrolling, setEnrolling] = useState(false);

  // ---- Sourcing: fetch counts, same-search choice, custom lists ----
  // `usage` is the server's budget (per-fetch max, today/month remaining);
  // null until loaded, and the UI falls back to sensible defaults.
  const [usage, setUsage] = useState(null);
  // Company pages the account administers, for the "Import followers" picker.
  const [companyPages, setCompanyPages] = useState([]);
  // Set when creating an audience hit 409 DUPLICATE_SEARCH: the payload the
  // user submitted and the existing audience, so the page can ask
  // "add to that one, or start a new one with the next people?".
  const [duplicate, setDuplicate] = useState(null);
  // The audience whose "Fetch more" dialog is open.
  const [fetchMoreTarget, setFetchMoreTarget] = useState(null);
  const [fetchingMore, setFetchingMore] = useState(false);
  const [savingList, setSavingList] = useState(false);

  // ---- Enrich tab (HUB_CAPTURE_RESTRUCTURE_PLAN.md §11) ----
  // Its own list/pagination/loading, separate from the "All leads" state
  // above: this tab always shows every not-yet-enriched lead, server-side
  // filtered, regardless of whatever search/audience filter or page the
  // "All leads" tab currently has selected.
  const [activeTab, setActiveTab] = useState('all');
  const [enrichLeads, setEnrichLeads] = useState([]);
  const [enrichPagination, setEnrichPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0 });
  const [enrichLoading, setEnrichLoading] = useState(true);
  const [enrichQuery, setEnrichQuery] = useState('');
  // Separate Set from `selected` above on purpose: selecting rows to enrich
  // must not also leave them selected for "Create Campaign" (or vice versa)
  // when the user switches tabs.
  const [enrichSelected, setEnrichSelected] = useState(() => new Set());
  const [queuingEnrich, setQueuingEnrich] = useState(false);

  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const pollRef = useRef(null);

  /**
   * Whether this component is still on screen. Every load below checks this
   * before writing state, same as it always did.
   */
  const mountedRef = useRef(true);
  /**
   * Set on every mount, not only cleared on unmount.
   *
   * StrictMode mounts, unmounts and remounts in development. A cleanup-only
   * version leaves this false for the life of the real mount, so every "am I
   * still on screen?" guard fails, every response is discarded, and the page
   * sits on its loading state over requests that plainly succeeded. It is
   * invisible in production, where the double invoke does not happen — which
   * is exactly what makes it worth a comment.
   */
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const loadSearchesTokenRef = useRef(null);
  const loadSearches = useCallback(() => {
    const token = {};
    loadSearchesTokenRef.current = token;
    const callEmitter = new EventEmitter();
    callEmitter.once(LEAD_EVENTS.LIST_SEARCHES_SUCCESS, (next) => {
      if (!mountedRef.current || loadSearchesTokenRef.current !== token) return;
      setSearches(next);
    });
    callEmitter.once(LEAD_EVENTS.LIST_SEARCHES_FAILURE, (error) => {
      if (!mountedRef.current || loadSearchesTokenRef.current !== token) return;
      toast.error(getToastError(error, 'Could not load your audiences'));
    });
    leadController.listSearches(callEmitter);
  }, [toast]);

  /** Everything narrowing the table right now, as one value: what the URL, saved views and the "last used" memory store. */
  const snapshot = useMemo(
    () => ({ q: query, searchId: activeSearchId, degree: connectionDegree, activity: activityType, companies, filters: leadFilters }),
    [query, activeSearchId, connectionDegree, activityType, companies, leadFilters],
  );
  /** Put a whole view on at once (a saved view, or Clear all with an empty one). */
  const applySnapshot = useCallback((next) => {
    const s = normalizeSnapshot(next);
    setQuery(s.q);
    setActiveSearchId(s.searchId);
    setConnectionDegree(s.degree);
    setActivityType(s.activity);
    setCompanies(s.companies);
    setLeadFilters(s.filters);
  }, []);

  /** The audience filter, search box, degree and activity filters the table is showing right now. */
  const currentFilters = useCallback(() => ({
    searchId: activeSearchId,
    q: query,
    connectionDegree: connectionDegree.length > 0 ? connectionDegree.join(',') : undefined,
    activityType: activityType.length > 0 ? activityType.join(',') : undefined,
    companies: companies.length > 0 ? companies : undefined,
    ...leadFilterParams(leadFilters),
  }), [activeSearchId, query, connectionDegree, activityType, companies, leadFilters]);

  const download = useCallback((rows) => {
    const csv = buildLeadsCsv(rows);
    if (!csv) { toast.error('There are no leads to export'); return false; }
    const audience = searches.find((s) => s._id === activeSearchId);
    downloadFile(csv, leadsExportFilename(audience?.name));
    return true;
  }, [searches, activeSearchId, toast]);

  /**
   * Export CSV. scope 'page': exactly the rows on screen (the current page, with
   * the filters and page size in use), no request. scope 'all': every lead
   * matching the same filters across all pages (bulk), read from the server.
   */
  const exportLeads = useCallback((scope) => {
    if (exporting) return;
    if (scope === 'page') {
      if (download(leads)) toast.success(`Exported ${leads.length.toLocaleString()} ${leads.length === 1 ? 'lead' : 'leads'} from this page`);
      return;
    }
    setExporting(true);
    const callEmitter = new EventEmitter();
    callEmitter.once(LEAD_EVENTS.EXPORT_LEADS_SUCCESS, ({ leads: rows, total, truncated }) => {
      if (!mountedRef.current) return;
      setExporting(false);
      if (!download(rows)) return;
      toast.success(truncated
        ? `Exported the first ${rows.length.toLocaleString()} of ${total.toLocaleString()} leads. Narrow the filters to export the rest.`
        : `Exported ${rows.length.toLocaleString()} ${rows.length === 1 ? 'lead' : 'leads'} to CSV`);
    });
    callEmitter.once(LEAD_EVENTS.EXPORT_LEADS_FAILURE, (error) => {
      if (!mountedRef.current) return;
      setExporting(false);
      toast.error(getToastError(error, 'Could not export leads'));
    });
    leadController.exportLeads(callEmitter, currentFilters());
  }, [exporting, leads, download, currentFilters, toast]);

  const loadLeadsTokenRef = useRef(null);
  const loadLeads = useCallback(({ page = 1 } = {}) => {
    const token = {};
    loadLeadsTokenRef.current = token;
    const callEmitter = new EventEmitter();
    callEmitter.once(LEAD_EVENTS.LIST_LEADS_SUCCESS, (res) => {
      if (!mountedRef.current || loadLeadsTokenRef.current !== token) return;
      setLeads(res.leads ?? []);
      setPagination(res.pagination ?? { page, limit: pageSize, total: 0 });
      setLoading(false);
    });
    callEmitter.once(LEAD_EVENTS.LIST_LEADS_FAILURE, (error) => {
      if (!mountedRef.current || loadLeadsTokenRef.current !== token) return;
      toast.error(getToastError(error, 'Could not load leads'));
      setLoading(false);
    });
    leadController.listLeads(callEmitter, {
      searchId: activeSearchId,
      q: query,
      connectionDegree: connectionDegree.length > 0 ? connectionDegree.join(',') : undefined,
      activityType: activityType.length > 0 ? activityType.join(',') : undefined,
      companies: companies.length > 0 ? companies : undefined,
      ...leadFilterParams(leadFilters),
      page,
      limit: pageSize,
    });
  }, [activeSearchId, query, connectionDegree, activityType, companies, leadFilters, pageSize, toast]);

  useEffect(() => {
    loadSearches();
  }, [loadSearches]);

  const loadUsage = useCallback(() => {
    const callEmitter = new EventEmitter();
    callEmitter.once(LEAD_EVENTS.SOURCING_USAGE_SUCCESS, (next) => {
      if (mountedRef.current) setUsage(next);
    });
    // Silent on failure: limits still apply server-side; the UI only loses
    // its "N left today" line.
    leadController.getSourcingUsage(callEmitter);
  }, []);

  useEffect(() => {
    loadUsage();
  }, [loadUsage]);

  // Once, on mount. Silent on failure: the picker then offers "My followers"
  // alone, and the server re-checks page ownership on submit anyway.
  useEffect(() => {
    const callEmitter = new EventEmitter();
    callEmitter.once(LEAD_EVENTS.FOLLOWER_SOURCES_SUCCESS, (pages) => {
      if (mountedRef.current) setCompanyPages(Array.isArray(pages) ? pages : []);
    });
    leadController.getFollowerSources(callEmitter);
  }, []);

  // Comma-separated allow-list the server's enrichmentStatus filter accepts —
  // everything short of 'enriched'. 'none' is the (rare, pre-backfill) state
  // for a lead created before the enrichmentStatus field existed.
  const NEEDS_ENRICHMENT_STATUSES = 'none,queued,enriching,failed';

  const loadEnrichLeadsTokenRef = useRef(null);
  const loadEnrichLeads = useCallback(({ page = 1 } = {}) => {
    const token = {};
    loadEnrichLeadsTokenRef.current = token;
    // No setEnrichLoading(true) here — same convention as loadLeads above:
    // `enrichLoading` starts true from useState and only ever goes false, in
    // the success/failure handler below. Setting it back to true on every
    // call (including from a synchronous effect body) is what trips
    // react-hooks/set-state-in-effect for no benefit — a poll tick or a
    // page change re-fetching in the background shouldn't flash the table
    // back to a loading state anyway.
    const callEmitter = new EventEmitter();
    callEmitter.once(LEAD_EVENTS.LIST_LEADS_SUCCESS, (res) => {
      if (!mountedRef.current || loadEnrichLeadsTokenRef.current !== token) return;
      setEnrichLeads(res.leads ?? []);
      setEnrichPagination(res.pagination ?? { page, limit: PAGE_SIZE, total: 0 });
      setEnrichLoading(false);
    });
    callEmitter.once(LEAD_EVENTS.LIST_LEADS_FAILURE, (error) => {
      if (!mountedRef.current || loadEnrichLeadsTokenRef.current !== token) return;
      toast.error(getToastError(error, 'Could not load leads'));
      setEnrichLoading(false);
    });
    leadController.listLeads(callEmitter, { enrichmentStatus: NEEDS_ENRICHMENT_STATUSES, q: enrichQuery, page, limit: PAGE_SIZE });
  }, [toast, enrichQuery]);

  // Same debounced-search shape as the "All leads" effect below (a zero
  // delay when the query is empty covers the initial load too — this is the
  // ONLY load-triggering effect for this tab, deliberately, same as
  // loadLeads' own single effect below it: a second "just load once on
  // mount" effect keyed on loadEnrichLeads would double-fetch every time
  // enrichQuery changes and gives this callback a new identity). Loaded
  // regardless of which tab is active — not gated on activeTab — so the tab
  // strip's own count badge is right before the user ever switches to it.
  useEffect(() => {
    const timer = setTimeout(() => loadEnrichLeads({ page: 1 }), enrichQuery ? 300 : 0);
    return () => clearTimeout(timer);
  }, [loadEnrichLeads, enrichQuery]);

  // Sequences to enroll a selection into, from the picker in the table
  // toolbar. Loaded once — the list is short and this page already polls
  // elsewhere for things that actually change on their own; a sequence being
  // created/deleted mid-visit here is rare enough not to warrant a poll.
  useEffect(() => {
    const callEmitter = new EventEmitter();
    callEmitter.once(SEQUENCE_EVENTS.LIST_SEQUENCES_SUCCESS, (next) => {
      if (mountedRef.current) setSequences(next);
    });
    // Silent on failure: the picker just stays empty, not a page-breaking error.
    sequenceController.listSequences(callEmitter);
  }, []);

  useEffect(() => {
    // Debounced so typing in the search box is not one request per keystroke.
    // `loadLeads` itself changes identity when `connectionDegree` changes (it's
    // in that callback's own dep array), so toggling a degree chip reruns this
    // effect too — no separate effect needed, and no debounce for it either
    // since a chip click isn't typing.
    const t = setTimeout(() => loadLeads({ page: 1 }), query ? 300 : 0);
    return () => clearTimeout(t);
  }, [loadLeads, query]);

  /**
   * Poll only while something is actually importing, and stop when it settles.
   *
   * A permanent 5-second timer against a page most users leave open all day is
   * a cost with no reader; an import that finished has nothing left to report.
   */
  // Extended (HUB_CAPTURE_RESTRUCTURE_PLAN.md §11) beyond just audience
  // imports: also keep polling while any loaded lead — in either tab — is
  // 'queued' or 'enriching', so a bulk enrichment run updates both tabs live
  // and a freshly-resolved lead is already cached by the time the user opens
  // it from the sidebar (see LeadDrawer's resolveLeadProfile short-circuit).
  const anyBusy = useMemo(
    () =>
      searches.some(isBusy) ||
      leads.some((l) => ['queued', 'enriching'].includes(l.enrichmentStatus)) ||
      enrichLeads.some((l) => ['queued', 'enriching'].includes(l.enrichmentStatus)),
    [searches, leads, enrichLeads],
  );

  useEffect(() => {
    if (!anyBusy) return undefined;

    /**
     * The tick deliberately does not chain off one another the way the old
     * promise-based version did (`loadSearches().then(() => loadLeads(...))`)
     * — these are now fire-and-forget dispatches, and there was never a hard
     * ordering requirement between the two: each one lands the moment its
     * own response arrives, guarded by the same "latest call wins" token
     * every loader already carries. A poll tick that lands after the page
     * moved to a different search/query is simply the stale side of that
     * same guard — this is a short GET with nothing to cancel; `mountedRef`
     * and the token refs already stop it writing anything wrong.
     */
    pollRef.current = setInterval(() => {
      loadSearches();
      loadUsage();
      loadLeads({ page: pagination.page });
      loadEnrichLeads({ page: enrichPagination.page });
    }, POLL_MS);

    return () => clearInterval(pollRef.current);
  }, [anyBusy, loadSearches, loadUsage, loadLeads, pagination.page, loadEnrichLeads, enrichPagination.page]);

  /**
   * One path in, whichever way the audience was described.
   *
   * There used to be two near-identical handlers — `submit` for a pasted URL
   * and `submitStructured` for filters — differing only in the body they
   * POSTed and each carrying its own copy of the NO_LINKEDIN_ACCOUNT
   * handling. AudienceForm decides which shape it is producing and hands over
   * exactly one of `searchUrl` or `filters`; the endpoint has always accepted
   * either. Two copies of error handling is two places for it to drift.
   */
  const createAudience = useCallback((payload) => {
    if (submitting) return;
    setSubmitting(true);
    setNeedsAccount(false);
    const callEmitter = new EventEmitter();
    callEmitter.once(LEAD_EVENTS.CREATE_SEARCH_SUCCESS, ({ audience, appended } = {}) => {
      toast.success(
        appended
          ? `Fetching ${payload.count ? `${payload.count} more profiles` : 'more profiles'} into "${audience?.name || 'your audience'}".`
          : 'Queued. Importing starts within a minute.',
      );
      if (mountedRef.current) {
        setSubmitting(false);
        setDuplicate(null);
        if (appended && audience?._id) setActiveSearchId(audience._id);
      }
      loadSearches();
      loadUsage();
    });
    callEmitter.once(LEAD_EVENTS.CREATE_SEARCH_FAILURE, (error) => {
      // The interceptor rejects with the response BODY, so the code sits on
      // the error itself; `response.data` is kept for anything that did not
      // go through the interceptor.
      const code = error?.code ?? error?.response?.data?.code;
      const data = error?.data ?? error?.response?.data?.data;
      // Refusals worth handling rather than toasting: no usable LinkedIn
      // connection (the fix is a different page), and the same search already
      // having an audience (a question for the user, not an error).
      if (code === 'NO_LINKEDIN_ACCOUNT' || code === 'LINKEDIN_ACCOUNT_NOT_READY') setNeedsAccount(true);
      else if (code === 'DUPLICATE_SEARCH' && data?.audience) {
        if (mountedRef.current) setDuplicate({ payload, audience: data.audience });
      } else if (code === 'NOT_PAGE_ADMIN') {
        toast.error('Your LinkedIn account is not an admin of that page, so LinkedIn will not share its followers.');
      } else if (code === 'FETCH_LIMIT_MONTH' || code === 'SEARCH_EXHAUSTED' || code === 'FETCH_COUNT_TOO_LARGE' || code === 'INVALID_POST_URL') {
        toast.error(error?.message || 'Could not queue that search');
      } else toast.error(getToastError(error, 'Could not queue that search'));
      if (mountedRef.current) setSubmitting(false);
    });
    leadController.createSearch(callEmitter, payload);
  }, [submitting, toast, loadSearches, loadUsage]);

  /** Answer the "you already have an audience for this search" question. */
  const resolveDuplicate = useCallback((choice) => {
    if (!duplicate) return;
    if (choice !== 'append' && choice !== 'new') {
      setDuplicate(null);
      return;
    }
    createAudience({ ...duplicate.payload, onDuplicate: choice });
  }, [duplicate, createAudience]);

  /**
   * "Fetch more" — N more NEW profiles into an existing audience. The server
   * continues from the audience's cursor, so this never refetches people it
   * already has.
   */
  const runSearch = useCallback((search, count) => {
    setFetchingMore(true);
    const callEmitter = new EventEmitter();
    callEmitter.once(LEAD_EVENTS.RUN_SEARCH_SUCCESS, () => {
      toast.success(search.exhausted ? 'Checking the search again from the top for new people.' : `Fetching ${count} more.`);
      if (mountedRef.current) {
        setFetchingMore(false);
        setFetchMoreTarget(null);
      }
      loadSearches();
      loadUsage();
    });
    callEmitter.once(LEAD_EVENTS.RUN_SEARCH_FAILURE, (error) => {
      const code = error?.code ?? error?.response?.data?.code;
      if (code === 'FETCH_LIMIT_MONTH' || code === 'FETCH_COUNT_TOO_LARGE' || code === 'NOT_A_SEARCH') {
        toast.error(error?.message || 'Could not fetch more');
      } else toast.error(getToastError(error, 'Could not fetch more'));
      if (mountedRef.current) setFetchingMore(false);
    });
    leadController.runSearch(callEmitter, search._id, { count });
  }, [toast, loadSearches, loadUsage]);

  /** Selected rows → a new custom list. */
  const createList = useCallback((name) => {
    if (selected.size === 0 || savingList) return;
    setSavingList(true);
    const callEmitter = new EventEmitter();
    callEmitter.once(LEAD_EVENTS.CREATE_LIST_SUCCESS, ({ audience, added }) => {
      toast.success(`List "${audience?.name ?? ''}" created with ${added} lead${added === 1 ? '' : 's'}.`);
      if (mountedRef.current) {
        setSavingList(false);
        setSelected(new Set());
      }
      loadSearches();
    });
    callEmitter.once(LEAD_EVENTS.CREATE_LIST_FAILURE, (error) => {
      toast.error(getToastError(error, 'Could not create that list'));
      if (mountedRef.current) setSavingList(false);
    });
    leadController.createList(callEmitter, { name, leadIds: [...selected] });
  }, [selected, savingList, toast, loadSearches]);

  /** Selected rows → an existing audience or list. */
  const addToAudience = useCallback((searchId) => {
    if (!searchId || selected.size === 0 || savingList) return;
    const target = searches.find((s) => s._id === searchId);
    setSavingList(true);
    const callEmitter = new EventEmitter();
    callEmitter.once(LEAD_EVENTS.ADD_TO_AUDIENCE_SUCCESS, ({ added }) => {
      toast.success(
        added > 0
          ? `Added ${added} lead${added === 1 ? '' : 's'} to "${target?.name || 'the list'}".`
          : 'Everyone selected is already in that list.',
      );
      if (mountedRef.current) {
        setSavingList(false);
        setSelected(new Set());
      }
      loadSearches();
    });
    callEmitter.once(LEAD_EVENTS.ADD_TO_AUDIENCE_FAILURE, (error) => {
      toast.error(getToastError(error, 'Could not add those leads'));
      if (mountedRef.current) setSavingList(false);
    });
    leadController.addLeadsToAudience(callEmitter, searchId, { leadIds: [...selected] });
  }, [selected, savingList, searches, toast, loadSearches]);

  /** Selected rows out of the list currently being viewed. Leads are kept. */
  const removeFromActiveAudience = useCallback(() => {
    if (!activeSearchId || selected.size === 0 || savingList) return;
    setSavingList(true);
    const callEmitter = new EventEmitter();
    callEmitter.once(LEAD_EVENTS.REMOVE_FROM_AUDIENCE_SUCCESS, ({ removed }) => {
      toast.success(`Removed ${removed} lead${removed === 1 ? '' : 's'} from this list. They are still in All leads.`);
      if (mountedRef.current) {
        setSavingList(false);
        setSelected(new Set());
      }
      loadSearches();
      loadLeads({ page: 1 });
    });
    callEmitter.once(LEAD_EVENTS.REMOVE_FROM_AUDIENCE_FAILURE, (error) => {
      toast.error(getToastError(error, 'Could not remove those leads'));
      if (mountedRef.current) setSavingList(false);
    });
    leadController.removeLeadsFromAudience(callEmitter, activeSearchId, { leadIds: [...selected] });
  }, [activeSearchId, selected, savingList, toast, loadSearches, loadLeads]);

  const deleteSearch = useCallback((search) => {
    confirm({
      title: 'Remove this audience?',
      // Says exactly what survives. "Are you sure?" would leave the user
      // guessing whether their leads go with it — they do not.
      body: search.mode === 'list'
        ? `The ${(search.leadCount ?? 0).toLocaleString()} leads in it stay in All leads. Only the list is removed.`
        : `The ${(search.leadCount ?? search.importedCount ?? 0).toLocaleString()} leads it imported stay in your list. Only the saved search is removed.`,
      confirmLabel: 'Remove',
    }).then((ok) => {
      if (!ok) return;
      const callEmitter = new EventEmitter();
      callEmitter.once(LEAD_EVENTS.DELETE_SEARCH_SUCCESS, () => {
        setActiveSearchId((prev) => (prev === search._id ? null : prev));
        loadSearches();
      });
      callEmitter.once(LEAD_EVENTS.DELETE_SEARCH_FAILURE, (error) => {
        toast.error(getToastError(error, 'Could not remove that audience'));
      });
      leadController.deleteSearch(callEmitter, search._id);
    });
  }, [confirm, toast, loadSearches]);

  /**
   * Selection to campaign in one click, no dialog.
   *
   * The server names the campaign and enrols the selection; the user lands on
   * its page where the name, the note and the start button all are. A modal
   * asking for a name first would put a form between the decision that matters
   * — these people — and seeing what happens to them, and the same call was
   * already made for the extension's campaigns.
   *
   * Nothing is sent by this. The campaign starts as a draft, which is why this
   * button can be a single click at all.
   */
  const createCampaign = useCallback(() => {
    if (selected.size === 0 || creating) return;
    setCreating(true);
    const callEmitter = new EventEmitter();
    callEmitter.once(CAMPAIGN_EVENTS.CREATE_CAMPAIGN_SUCCESS, ({ campaign, enrolled }) => {
      if (!campaign?._id) {
        toast.error('Could not create that campaign');
        if (mountedRef.current) setCreating(false);
        return;
      }
      // Says what actually joined rather than what was selected — they differ
      // whenever a lead is already in that campaign.
      toast.success(`${enrolled} lead(s) added. Nothing sends until you start it.`);
      if (mountedRef.current) setCreating(false);
      navigate(`/hub/campaigns/${campaign._id}`);
    });
    callEmitter.once(CAMPAIGN_EVENTS.CREATE_CAMPAIGN_FAILURE, (error) => {
      const code = error?.response?.data?.code;
      if (code === 'NO_LINKEDIN_ACCOUNT' || code === 'LINKEDIN_ACCOUNT_NOT_READY') setNeedsAccount(true);
      else toast.error(getToastError(error, 'Could not create that campaign'));
      if (mountedRef.current) setCreating(false);
    });
    campaignController.createCampaign(callEmitter, { leadIds: [...selected] });
  }, [selected, creating, toast, navigate]);

  /**
   * Same one-click, no-dialog shape as createCampaign above, for a
   * `type: 'message'` campaign instead. No message text is asked for here —
   * exactly like a connect campaign never asks for its note upfront, the
   * server does not require one to create the campaign, only to start it.
   * The user lands on the campaign's page, writes the message there, then
   * presses Start. A message campaign is scoped to leads who are already
   * 1st-degree connections; anyone else in the selection is simply skipped
   * when the campaign runs (the detail page's member table says why, same as
   * every other skip reason).
   */
  const createMessageCampaign = useCallback(() => {
    if (selected.size === 0 || creating) return;
    setCreating(true);
    const callEmitter = new EventEmitter();
    callEmitter.once(CAMPAIGN_EVENTS.CREATE_CAMPAIGN_SUCCESS, ({ campaign, enrolled }) => {
      if (!campaign?._id) {
        toast.error('Could not create that campaign');
        if (mountedRef.current) setCreating(false);
        return;
      }
      toast.success(`${enrolled} lead(s) added. Write your message, then start it.`);
      if (mountedRef.current) setCreating(false);
      navigate(`/hub/campaigns/${campaign._id}`);
    });
    callEmitter.once(CAMPAIGN_EVENTS.CREATE_CAMPAIGN_FAILURE, (error) => {
      const code = error?.response?.data?.code;
      if (code === 'NO_LINKEDIN_ACCOUNT' || code === 'LINKEDIN_ACCOUNT_NOT_READY') setNeedsAccount(true);
      else toast.error(getToastError(error, 'Could not create that campaign'));
      if (mountedRef.current) setCreating(false);
    });
    campaignController.createCampaign(callEmitter, { type: 'message', leadIds: [...selected] });
  }, [selected, creating, toast, navigate]);

  /**
   * Create an enrichment campaign straight from the "All leads" selection —
   * same instant-action shape as createCampaign above, just for people whose
   * profile may already look complete on screen but haven't been resolved
   * through Unipile yet. Kept alongside (not instead of) the Enrich tab's own
   * bulk action below: that tab's selection (enrichSelected) is scoped to
   * leads the server has already flagged as needing it, while this one lets
   * you enrich ANY selection without switching tabs first.
   */
  const createEnrichmentCampaign = useCallback(() => {
    if (selected.size === 0 || creatingEnrichment) return;
    setCreatingEnrichment(true);
    const callEmitter = new EventEmitter();
    callEmitter.once(ENRICHMENT_EVENTS.CREATE_ENRICHMENT_CAMPAIGN_SUCCESS, ({ campaign, queued }) => {
      if (!campaign?._id) {
        toast.error('Could not create that enrichment campaign');
        if (mountedRef.current) setCreatingEnrichment(false);
        return;
      }
      toast.success(
        queued > 0
          ? `${queued} lead(s) queued for enrichment.`
          : 'Nothing to enrich — the selected leads are already enriched.',
      );
      if (mountedRef.current) setCreatingEnrichment(false);
      navigate(`/hub/enrichment/${campaign._id}`);
    });
    callEmitter.once(ENRICHMENT_EVENTS.CREATE_ENRICHMENT_CAMPAIGN_FAILURE, (error) => {
      const code = error?.response?.data?.code;
      if (code === 'NO_LINKEDIN_ACCOUNT' || code === 'LINKEDIN_ACCOUNT_NOT_READY') setNeedsAccount(true);
      else toast.error(getToastError(error, 'Could not create that enrichment campaign'));
      if (mountedRef.current) setCreatingEnrichment(false);
    });
    enrichmentCampaignController.createEnrichmentCampaign(callEmitter, { leadIds: [...selected] });
  }, [selected, creatingEnrichment, toast, navigate]);

  /**
   * Enroll the current selection into an existing sequence, picked from the
   * toolbar select. Sequences themselves are built on their own page
   * (/hub/sequences/new) — a lead selection has nothing to configure, so this
   * is deliberately the same "instant action, land on the result" shape as
   * createCampaign above, just against a sequence someone already made.
   */
  const doEnroll = useCallback((sequenceId) => {
    setEnrolling(true);
    const callEmitter = new EventEmitter();
    callEmitter.once(SEQUENCE_EVENTS.ENROLL_LEADS_SUCCESS, ({ enrolled }) => {
      toast.success(`${enrolled} lead(s) enrolled. Nothing runs until the sequence is started.`);
      if (mountedRef.current) setEnrolling(false);
      navigate(`/hub/sequences/${sequenceId}`);
    });
    callEmitter.once(SEQUENCE_EVENTS.ENROLL_LEADS_FAILURE, (error) => {
      toast.error(getToastError(error, 'Could not enroll those leads'));
      if (mountedRef.current) setEnrolling(false);
    });
    sequenceController.enrollLeads(callEmitter, sequenceId, { leadIds: [...selected] });
  }, [selected, toast, navigate]);

  /**
   * A sequence that sends from several accounts binds each lead to one of them when it is enrolled, so the person sees
   * the split first (read-only preview) and confirms. A single-account sequence enrols at once, exactly as before.
   */
  const enrollInSequence = useCallback((sequenceId) => {
    if (!sequenceId || selected.size === 0 || enrolling) return;
    const sequence = sequences.find((q) => String(q._id) === String(sequenceId));
    if (sequence?.senderMode !== 'pool') {
      doEnroll(sequenceId);
      return;
    }
    setEnrolling(true);
    const previewEmitter = new EventEmitter();
    previewEmitter.once(SEQUENCE_EVENTS.PREVIEW_SEQUENCE_SUCCESS, (summary) => {
      const lines = (summary.perAccount || []).map((r) => `${r.name || 'An account'}: ${r.count}`).join(', ');
      const left = (summary.refused || []).reduce((n, r) => n + r.count, 0);
      const picked = selected.size;
      if (mountedRef.current) setEnrolling(false);
      if (!summary.total) {
        toast.error('None of these people can be enrolled from this sequence\'s accounts right now. Try different leads.');
        return;
      }
      confirm({
        title: 'Enroll from several accounts?',
        body: `${picked} ${picked === 1 ? 'person' : 'people'} will be enrolled. Each account that can run the first step sends from its own account, under its own limits. Right now: ${lines}.${left ? ` ${left} cannot be reached from these accounts yet and will be skipped, with the reason shown.` : ''}`,
        confirmLabel: 'Enroll',
      }).then((ok) => { if (ok) doEnroll(sequenceId); });
    });
    previewEmitter.once(SEQUENCE_EVENTS.PREVIEW_SEQUENCE_FAILURE, (error) => {
      toast.error(getToastError(error, 'Could not work out who would send to whom. Nothing was enrolled.'));
      if (mountedRef.current) setEnrolling(false);
    });
    sequenceController.previewSequence(previewEmitter, { sequenceId, leadIds: [...selected] });
  }, [selected, enrolling, sequences, confirm, toast, doEnroll]);

  /** Create a campaign ready for several accounts. Nobody is assigned yet: the run decides, person by person, who sends. */
  const createPoolCampaign = useCallback(({ accountIds, type }) => {
    if (selected.size === 0 || creating) return;
    setCreating(true);
    setPoolCreateError(null);
    const callEmitter = new EventEmitter();
    callEmitter.once(CAMPAIGN_EVENTS.CREATE_CAMPAIGN_SUCCESS, ({ campaign, enrolled }) => {
      if (!campaign?._id) {
        setPoolCreateError(new Error('missing campaign'));
        if (mountedRef.current) setCreating(false);
        return;
      }
      toast.success(`${enrolled} lead(s) added. Nothing sends until you start it.`);
      if (mountedRef.current) setCreating(false);
      navigate(`/hub/campaigns/${campaign._id}`);
    });
    callEmitter.once(CAMPAIGN_EVENTS.CREATE_CAMPAIGN_FAILURE, (error) => {
      setPoolCreateError(error);
      toast.error(getToastError(error, 'Could not create that campaign. Nothing was sent.'));
      if (mountedRef.current) setCreating(false);
    });
    campaignController.createCampaign(callEmitter, { type, leadIds: [...selected], accountIds });
  }, [selected, creating, toast, navigate]);

  /**
   * Folds a resolved profile back into the table row that's already on
   * screen, so reopening the drawer (or just glancing at the row) reflects
   * the enrichment without a full reload — same shape as PeoplePage's
   * handleNotesSaved.
   */
  const handleLeadResolved = useCallback((updated) => {
    if (!updated?._id) return;
    setLeads((prev) => prev.map((l) => (l._id === updated._id ? { ...l, ...updated } : l)));
    setEnrichLeads((prev) => prev.map((l) => (l._id === updated._id ? { ...l, ...updated } : l)));
    setSelectedLead((prev) => (prev && prev._id === updated._id ? { ...prev, ...updated } : prev));
  }, []);

  /**
   * Read one lead's LinkedIn profile again (the deliberate `force` re-resolve). Used by the drawer's button and the
   * "Not a connection" / "Not loaded" popovers in the table. Costs one lookup from the same daily allowance bulk and
   * automatic enrichment use, so it never runs by itself. The response folds back into every list and the open drawer.
   */
  const [reEnrichingIds, setReEnrichingIds] = useState(() => new Set());
  const reEnrichLead = useCallback((lead) => {
    const id = lead?._id;
    if (!id) return;
    let alreadyRunning = false;
    setReEnrichingIds((prev) => {
      if (prev.has(id)) { alreadyRunning = true; return prev; }
      return new Set(prev).add(id);
    });
    if (alreadyRunning) return;
    const done = () => {
      if (!mountedRef.current) return;
      setReEnrichingIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
    };
    const callEmitter = new EventEmitter();
    callEmitter.once(LEAD_EVENTS.RESOLVE_PROFILE_SUCCESS, (updated) => {
      if (mountedRef.current && updated) handleLeadResolved(updated);
      done();
      toast.success(`${lead.name || 'Lead'} enriched again`);
    });
    callEmitter.once(LEAD_EVENTS.RESOLVE_PROFILE_FAILURE, (error) => {
      done();
      toast.error(getToastError(error, 'Could not enrich this lead again'));
    });
    leadController.resolveProfile(callEmitter, id, { force: true });
  }, [handleLeadResolved, toast]);
  const isReEnriching = useCallback((id) => reEnrichingIds.has(id), [reEnrichingIds]);

  /**
   * Create a named enrichment campaign from the Enrich tab's current
   * selection and land on its detail page — the same "instant action, land
   * on result" shape as createCampaign above, and the same
   * NO_LINKEDIN_ACCOUNT/LINKEDIN_ACCOUNT_NOT_READY handling as
   * createAudience/createCampaign: queuing an enrichment run costs a real
   * Unipile call per lead, so it fails at queue-time rather than stalling
   * silently in the worker.
   */
  const queueEnrichment = useCallback(() => {
    if (enrichSelected.size === 0 || queuingEnrich) return;
    const ids = [...enrichSelected];
    setQueuingEnrich(true);
    // Optimistic: mark them 'queued' locally in BOTH lists (a lead can be
    // showing on "All leads" too) so neither view waits on a round trip to
    // stop offering them, and so the anyBusy poll above has something to
    // key on immediately instead of waiting for the first tick.
    const markQueued = (list) =>
      list.map((l) => (ids.includes(l._id) ? { ...l, enrichmentStatus: 'queued' } : l));
    setLeads((prev) => markQueued(prev));
    setEnrichLeads((prev) => markQueued(prev));
    setEnrichSelected(new Set());
    const callEmitter = new EventEmitter();
    callEmitter.once(ENRICHMENT_EVENTS.CREATE_ENRICHMENT_CAMPAIGN_SUCCESS, ({ campaign, queued }) => {
      if (!campaign?._id) {
        toast.error('Could not create that enrichment campaign');
        if (mountedRef.current) setQueuingEnrich(false);
        return;
      }
      toast.success(
        queued > 0
          ? `${queued} lead(s) queued for enrichment.`
          : 'Nothing to enrich — the selected leads are already enriched.',
      );
      if (mountedRef.current) setQueuingEnrich(false);
      navigate(`/hub/enrichment/${campaign._id}`);
    });
    callEmitter.once(ENRICHMENT_EVENTS.CREATE_ENRICHMENT_CAMPAIGN_FAILURE, (error) => {
      const code = error?.response?.data?.code;
      if (code === 'NO_LINKEDIN_ACCOUNT' || code === 'LINKEDIN_ACCOUNT_NOT_READY') setNeedsAccount(true);
      else toast.error(getToastError(error, 'Could not create that enrichment campaign'));
      // No rollback of the optimistic status beyond that — the next poll
      // tick (anyBusy is already true, since these rows are 'queued' in
      // local state) corrects it from the server's real state either way.
      if (mountedRef.current) setQueuingEnrich(false);
    });
    enrichmentCampaignController.createEnrichmentCampaign(callEmitter, { leadIds: ids });
  }, [enrichSelected, queuingEnrich, navigate, toast]);

  /**
   * Whether the current selection is safe to message.
   *
   * The backend now rejects a `type: 'message'` enrollment outright if
   * anyone in it isn't already a 1st-degree connection (see
   * campaigns/service.js#enrollLeads) -- Sarthak's call was that a mixed
   * selection should never be allowed to become a message campaign at all,
   * not quietly skip the ones who aren't connected yet. This mirrors that
   * rule at the point of selection so the button itself says no, rather
   * than letting the click round-trip to the server for a rejection the
   * user could see coming from the Degree column.
   *
   * Selection can span searches and pages (the `selected` Set of ids is
   * deliberately kept when the query, degree filter, or page changes), so
   * the degree check can't rely on the rows currently on screen -- that
   * greyed the button out for 1st-degree leads picked under an earlier
   * search. Instead we remember each lead's degree as its row is loaded
   * (`degreeByIdRef`) and judge the whole selection from that. An id we have
   * never seen a row for still counts as "can't tell", not "fine".
   * Empty selection is never messageable; there is nothing to send.
   */
  const degreeByIdRef = useRef(new Map());
  const selectedAreAllFirstDegree = useMemo(() => {
    // Idempotent cache write: the latest loaded row wins, so a lead whose
    // degree changed (invite accepted) is corrected when it is next loaded.
    for (const l of leads) degreeByIdRef.current.set(l._id, l.connectionDegree);
    if (selected.size === 0) return false;
    return [...selected].every((id) => degreeByIdRef.current.get(id) === 1);
  }, [selected, leads]);

  const activeSearch = searches.find((s) => s._id === activeSearchId) ?? null;

  return {
    searches,
    leads,
    pagination,
    activeSearchId,
    setActiveSearchId,
    activeSearch,
    query,
    setQuery,
    connectionDegree,
    setConnectionDegree,
    activityType,
    setActivityType,
    companies,
    setCompanies,
    leadFilters,
    setLeadFilters,
    snapshot,
    applySnapshot,
    filterQuery: currentFilters(),
    loading,
    exporting,
    exportLeads,
    pageSize,
    setPageSize,
    submitting,
    needsAccount,
    selected,
    setSelected,
    creating,
    creatingEnrichment,
    createEnrichmentCampaign,
    selectedLead,
    setSelectedLead,
    sequences,
    enrolling,
    loadLeads,
    createAudience,
    runSearch,
    usage,
    companyPages,
    duplicate,
    resolveDuplicate,
    fetchMoreTarget,
    setFetchMoreTarget,
    fetchingMore,
    savingList,
    createList,
    addToAudience,
    removeFromActiveAudience,
    deleteSearch,
    createCampaign,
    createMessageCampaign,
    selectedAreAllFirstDegree,
    enrollInSequence,
    createPoolCampaign,
    poolCreateError,
    handleLeadResolved,
    reEnrichLead,
    isReEnriching,

    // Enrich tab
    activeTab,
    setActiveTab,
    enrichLeads,
    enrichPagination,
    enrichLoading,
    enrichQuery,
    setEnrichQuery,
    enrichSelected,
    setEnrichSelected,
    queuingEnrich,
    loadEnrichLeads,
    queueEnrichment,
  };
}

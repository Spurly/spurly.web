import { useCallback, useEffect, useRef, useState } from 'react';
import EventEmitter from 'src/shared/utils/EventEmitter.js';
import leadController from '../controller/lead.js';
import { LEAD_EVENTS } from '../constants/constants.js';

const COUNT_DEBOUNCE_MS = 250;

/**
 * The numbers beside the quick filter chips ("Has email 412").
 *
 * Counted over what the table is showing: every active filter applies, except that each chip group leaves out its own
 * selection (so "Email" does not make "Phone" read zero). Reloads when any filter changes (after a short pause, so typing in a
 * filter box does not fire a request per key) and when `refreshKey` does (the page passes how many rows on screen are enriched, so a finished
 * enrichment run updates the counts without polling). Silent on failure: the chips simply show no numbers.
 */
export function useLeadFilterCounts({ filters = {}, refreshKey = 0 } = {}) {
  const [counts, setCounts] = useState(null);
  const tokenRef = useRef(null);
  // A stable key, so a new-but-equal filters object does not refetch.
  const filtersKey = JSON.stringify(filters);

  const load = useCallback(() => {
    const token = {};
    tokenRef.current = token;
    const emitter = new EventEmitter();
    emitter.once(LEAD_EVENTS.FILTER_COUNTS_SUCCESS, (data) => {
      if (tokenRef.current === token) setCounts(data);
    });
    leadController.getLeadFilterCounts(emitter, JSON.parse(filtersKey));
  }, [filtersKey]);

  useEffect(() => {
    const id = setTimeout(load, COUNT_DEBOUNCE_MS);
    return () => { clearTimeout(id); tokenRef.current = null; };
  }, [load, refreshKey]);

  return counts;
}

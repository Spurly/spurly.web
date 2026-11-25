import { useEffect, useRef, useState } from 'react';
import EventEmitter from 'src/shared/utils/EventEmitter.js';
import leadController from '../controller/lead.js';
import { LEAD_EVENTS } from '../constants/constants.js';

/**
 * Options for one list filter (skills, schools, previousCompanies): the values that actually occur across the user's leads,
 * most common first, searched on the server as you type (debounced). Loads only while `enabled`. A response that arrives after
 * a newer search is dropped by a request token.
 */
const DEBOUNCE_MS = 250;

export function useFilterOptions({ field, enabled, searchId }) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const tokenRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    const id = setTimeout(() => {
      const token = {};
      tokenRef.current = token;
      setLoading(true);
      setError(null);
      const emitter = new EventEmitter();
      emitter.once(LEAD_EVENTS.FILTER_OPTIONS_SUCCESS, (data) => {
        if (tokenRef.current !== token) return;
        setItems(data.options ?? []);
        setLoading(false);
      });
      emitter.once(LEAD_EVENTS.FILTER_OPTIONS_FAILURE, () => {
        if (tokenRef.current !== token) return;
        setError('Couldn’t load options');
        setLoading(false);
      });
      leadController.listLeadFilterOptions(emitter, { field, q: query, searchId });
    }, query ? DEBOUNCE_MS : 0);
    return () => {
      clearTimeout(id);
      tokenRef.current = null;
    };
  }, [enabled, field, query, searchId]);

  return { query, setQuery, items, loading, error };
}

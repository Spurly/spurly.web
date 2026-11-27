import { useCallback, useEffect, useMemo, useState } from 'react';
import EventEmitter from 'src/shared/utils/EventEmitter.js';
import orgController from '../controller/org.js';
import { ORG_EVENTS, ORG_BILLING_PAGE_SIZE } from '../constants/constants.js';

/**
 * Owner billing hooks. Each is a small state machine over one controller call:
 * `status` is 'idle' (nothing to load) | 'loading' | 'ready' | 'error'. `reload` re-reads without flipping a
 * screen that already has data back to 'loading' (a refresh must not blank the page).
 */

/** The billing summary of `orgId`. `data.mode === 'complimentary'` means the org has no billing screen. */
export function useBillingSummary(orgId) {
  const emitter = useMemo(() => new EventEmitter(), []);
  // The result is stamped with the org it belongs to, so a switch of org reads as 'loading' without an effect resetting state.
  const [result, setResult] = useState({ key: '', data: null, error: null });

  useEffect(() => {
    const onLoaded = (data) => setResult({ key: orgId, data, error: null });
    const onFailed = (error) => setResult((prev) => ({ key: orgId, data: prev.key === orgId ? prev.data : null, error }));
    emitter.on(ORG_EVENTS.BILLING_SUMMARY_LOADED, onLoaded);
    emitter.on(ORG_EVENTS.BILLING_SUMMARY_FAILED, onFailed);
    if (orgId) orgController.loadBillingSummary(emitter, orgId);
    return () => {
      emitter.off(ORG_EVENTS.BILLING_SUMMARY_LOADED, onLoaded);
      emitter.off(ORG_EVENTS.BILLING_SUMMARY_FAILED, onFailed);
    };
  }, [emitter, orgId]);

  const reload = useCallback(() => { if (orgId) orgController.loadBillingSummary(emitter, orgId); }, [emitter, orgId]);
  const mine = result.key === orgId && orgId;
  const data = mine ? result.data : null;
  const error = mine ? result.error : null;
  let status = 'ready';
  if (!orgId) status = 'idle';
  else if (error) status = 'error';
  else if (!data) status = 'loading';
  return { status, data, error, reload };
}

/** One page of invoices, newest first. `enabled` false loads nothing (the org is not billed). */
export function useBillingInvoices(orgId, { enabled = true, page = 1, limit = ORG_BILLING_PAGE_SIZE } = {}) {
  const emitter = useMemo(() => new EventEmitter(), []);
  const active = Boolean(orgId && enabled);
  const key = `${orgId}:${page}:${limit}`;
  const [result, setResult] = useState({ key: '', items: [], total: 0, error: null, loaded: false });

  useEffect(() => {
    const onLoaded = (data) => setResult({ key, items: data.items || [], total: data.total || 0, error: null, loaded: true });
    const onFailed = (error) => setResult((prev) => ({ ...(prev.key === key ? prev : { items: [], total: 0, loaded: false }), key, error }));
    emitter.on(ORG_EVENTS.BILLING_INVOICES_LOADED, onLoaded);
    emitter.on(ORG_EVENTS.BILLING_INVOICES_FAILED, onFailed);
    if (active) orgController.loadBillingInvoices(emitter, { orgId, page, limit });
    return () => {
      emitter.off(ORG_EVENTS.BILLING_INVOICES_LOADED, onLoaded);
      emitter.off(ORG_EVENTS.BILLING_INVOICES_FAILED, onFailed);
    };
  }, [emitter, orgId, active, page, limit, key]);

  const reload = useCallback(() => { if (active) orgController.loadBillingInvoices(emitter, { orgId, page, limit }); }, [emitter, orgId, active, page, limit]);
  const mine = active && result.key === key;
  const items = mine ? result.items : [];
  const total = mine ? result.total : 0;
  const error = mine ? result.error : null;
  let status = 'ready';
  if (!active) status = 'idle';
  else if (error) status = 'error';
  else if (!mine || !result.loaded) status = 'loading';
  return { status, items, total, error, reload };
}

/** Save the billing details form. `onSaved(details)` runs after a success. */
export function useBillingDetailsSave(orgId, { onSaved } = {}) {
  const emitter = useMemo(() => new EventEmitter(), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const onDone = (details) => { setBusy(false); setError(null); onSaved?.(details); };
    const onFailed = (err) => { setBusy(false); setError(err); };
    emitter.on(ORG_EVENTS.BILLING_DETAILS_SAVED, onDone);
    emitter.on(ORG_EVENTS.BILLING_DETAILS_FAILED, onFailed);
    return () => {
      emitter.off(ORG_EVENTS.BILLING_DETAILS_SAVED, onDone);
      emitter.off(ORG_EVENTS.BILLING_DETAILS_FAILED, onFailed);
    };
  }, [emitter, onSaved]);

  const save = useCallback((details) => {
    setBusy(true);
    setError(null);
    orgController.saveBillingDetails(emitter, orgId, details);
  }, [emitter, orgId]);
  const clearError = useCallback(() => setError(null), []);
  return { save, busy, error, clearError };
}

/**
 * Open an invoice. `open(invoiceId)` must run inside the click: the blank window is opened first, then filled
 * once the invoice arrives (a window opened after an await is blocked as a popup).
 */
export function useInvoiceDocument(orgId) {
  const emitter = useMemo(() => new EventEmitter(), []);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    const onOpened = () => setBusyId('');
    const onFailed = (err) => { setBusyId(''); setError(err); };
    emitter.on(ORG_EVENTS.BILLING_DOCUMENT_OPENED, onOpened);
    emitter.on(ORG_EVENTS.BILLING_DOCUMENT_FAILED, onFailed);
    return () => {
      emitter.off(ORG_EVENTS.BILLING_DOCUMENT_OPENED, onOpened);
      emitter.off(ORG_EVENTS.BILLING_DOCUMENT_FAILED, onFailed);
    };
  }, [emitter]);

  const open = useCallback((invoiceId) => {
    const target = window.open('', '_blank');
    if (!target) { setError({ code: 'POPUP_BLOCKED', message: 'Your browser blocked the invoice window. Allow pop-ups for this site and try again.' }); return; }
    // The opener link is cut: the invoice page is ours, but it has no reason to reach back into this one.
    target.opener = null;
    setError(null);
    setBusyId(invoiceId);
    orgController.openInvoiceDocument(emitter, orgId, invoiceId, target);
  }, [emitter, orgId]);
  const clearError = useCallback(() => setError(null), []);
  return { open, busyId, error, clearError };
}

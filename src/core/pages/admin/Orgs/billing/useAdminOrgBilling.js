import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import EventEmitter from 'src/shared/utils/EventEmitter.js';
import adminController from 'src/core/admin/controller/admin.js';
import { ADMIN_EVENTS } from 'src/core/admin/constants/constants.js';
import { useConfirm, useToast } from 'src/core/primitives';
import { getApiErrorMessage } from 'src/shared/utils/apiError';
import { bodyFromForm, endOfIstDay, errorCode, errorField, FORM_FIELD_OF } from './billingAdminView.js';

const PAGE = 25;

/** What the one open dialog is for. `null` means none. */
export const DIALOGS = { MARK_PAID: 'mark-paid', VOID: 'void', EXTEND: 'extend', PAUSE: 'pause', UNPAUSE: 'unpause' };

/**
 * Everything the admin's Billing section needs for one org: the overview, invoices and event log, and every
 * action on them. Reports through its own emitter, so no async/await or try/catch here; the controller owns those.
 * A server refusal is shown in the words the server used, next to what the admin was doing.
 */
export function useAdminOrgBilling({ orgId, enabled, onChanged }) {
  const toast = useToast();
  const confirm = useConfirm();
  const eventEmitter = useMemo(() => new EventEmitter(), []);
  const lastForm = useRef(null);
  const dialogRef = useRef(null);

  const [overview, setOverview] = useState(null);
  const [overviewError, setOverviewError] = useState('');
  const [invoices, setInvoices] = useState({ items: [], total: 0, limit: PAGE, loading: true, error: '' });
  const [events, setEvents] = useState({ items: [], total: 0, limit: PAGE, loading: true, error: '' });
  const [busy, setBusy] = useState('');
  const [dialog, setDialog] = useState(null);
  const [dialogError, setDialogError] = useState('');
  dialogRef.current = dialog;
  const [formErrors, setFormErrors] = useState({});

  const loadOverview = useCallback(() => adminController.getOrgBilling(eventEmitter, orgId), [eventEmitter, orgId]);
  const loadInvoices = useCallback((limit = PAGE) => {
    setInvoices((s) => ({ ...s, loading: true, error: '' }));
    adminController.getOrgInvoices(eventEmitter, orgId, { page: 1, limit });
  }, [eventEmitter, orgId]);
  const loadEvents = useCallback((limit = PAGE) => {
    setEvents((s) => ({ ...s, loading: true, error: '' }));
    adminController.getOrgBillingEvents(eventEmitter, orgId, { page: 1, limit });
  }, [eventEmitter, orgId]);

  const retry = useCallback(() => {
    setOverviewError('');
    loadOverview();
    loadInvoices();
    loadEvents();
  }, [loadOverview, loadInvoices, loadEvents]);

  const closeDialog = useCallback(() => {
    setDialog(null);
    setDialogError('');
  }, []);

  useEffect(() => {
    const done = (message) => {
      setBusy('');
      closeDialog();
      if (message) toast.success(message);
    };

    function handleOverview(data) {
      setOverview(data);
      setOverviewError('');
    }
    function handleOverviewFailed(err) {
      setOverviewError(getApiErrorMessage(err, 'Failed to load billing'));
    }
    function handleInvoices(data) {
      setInvoices({ items: data.items || [], total: data.total || 0, limit: data.limit || PAGE, loading: false, error: '' });
    }
    function handleInvoicesFailed(err) {
      setInvoices((s) => ({ ...s, loading: false, error: getApiErrorMessage(err, 'Failed to load invoices') }));
    }
    function handleEvents(data) {
      setEvents({ items: data.items || [], total: data.total || 0, limit: data.limit || PAGE, loading: false, error: '' });
    }
    function handleEventsFailed(err) {
      setEvents((s) => ({ ...s, loading: false, error: getApiErrorMessage(err, 'Failed to load the billing log') }));
    }

    // Enable / save: the new overview comes back, so the list and the log are the only things to refresh.
    function handleConfigSaved(data) {
      setFormErrors({});
      setOverview(data);
      done('Billing settings saved');
      loadInvoices();
      loadEvents();
      onChanged?.();
    }
    function handleConfigFailed(err) {
      setBusy('');
      if (errorCode(err) === 'CONFIRM_PAST_START') {
        confirm({
          title: 'Start billing from a past date?',
          description: 'That date is already behind us, so usage that has already happened will be billed. Continue only if that is what you want.',
          confirmLabel: 'Bill from that date',
          tone: 'danger',
        }).then((ok) => {
          if (ok && lastForm.current) submitConfig(lastForm.current.form, lastForm.current.enabling, true);
        });
        return;
      }
      const message = getApiErrorMessage(err, "Couldn't save billing");
      const field = FORM_FIELD_OF[errorField(err)];
      if (field) setFormErrors({ [field]: message });
      else toast.error(message);
    }

    function handleSwitchedOff(data) {
      setOverview(data);
      done('Billing turned off');
      loadEvents();
      onChanged?.();
    }

    function handleInvoiceActed(message) {
      return (invoice) => {
        setInvoices((s) => ({ ...s, items: s.items.map((i) => (i.id === invoice.id ? invoice : i)) }));
        done(message);
        loadOverview();
        loadEvents();
        onChanged?.();
      };
    }
    function handlePauseActed(message) {
      return (data) => {
        setOverview(data);
        done(message);
        loadInvoices();
        loadEvents();
        onChanged?.();
      };
    }

    // An action's refusal (a payment that just arrived, a date too far out) stays in the dialog that asked for it.
    function handleActionFailed(err) {
      setBusy('');
      setDialogError(getApiErrorMessage(err, "That didn't work. Try again."));
      // A failure with no dialog open (turn off) has nowhere inline to show, so it is a toast.
      if (!dialogRef.current) toast.error(getApiErrorMessage(err, "That didn't work. Try again."));
    }

    const handlers = [
      [ADMIN_EVENTS.GET_ORG_BILLING_SUCCESS, handleOverview],
      [ADMIN_EVENTS.GET_ORG_BILLING_FAILURE, handleOverviewFailed],
      [ADMIN_EVENTS.GET_ORG_INVOICES_SUCCESS, handleInvoices],
      [ADMIN_EVENTS.GET_ORG_INVOICES_FAILURE, handleInvoicesFailed],
      [ADMIN_EVENTS.GET_ORG_BILLING_EVENTS_SUCCESS, handleEvents],
      [ADMIN_EVENTS.GET_ORG_BILLING_EVENTS_FAILURE, handleEventsFailed],
      [ADMIN_EVENTS.ENABLE_ORG_BILLING_SUCCESS, handleConfigSaved],
      [ADMIN_EVENTS.ENABLE_ORG_BILLING_FAILURE, handleConfigFailed],
      [ADMIN_EVENTS.SAVE_ORG_BILLING_SUCCESS, handleConfigSaved],
      [ADMIN_EVENTS.SAVE_ORG_BILLING_FAILURE, handleConfigFailed],
      [ADMIN_EVENTS.SET_ORG_BILLING_OFF_SUCCESS, handleSwitchedOff],
      [ADMIN_EVENTS.SET_ORG_BILLING_OFF_FAILURE, handleActionFailed],
      [ADMIN_EVENTS.MARK_INVOICE_PAID_SUCCESS, handleInvoiceActed('Invoice marked paid')],
      [ADMIN_EVENTS.MARK_INVOICE_PAID_FAILURE, handleActionFailed],
      [ADMIN_EVENTS.VOID_INVOICE_SUCCESS, handleInvoiceActed('Invoice voided')],
      [ADMIN_EVENTS.VOID_INVOICE_FAILURE, handleActionFailed],
      [ADMIN_EVENTS.EXTEND_INVOICE_SUCCESS, handleInvoiceActed('Due date extended')],
      [ADMIN_EVENTS.EXTEND_INVOICE_FAILURE, handleActionFailed],
      [ADMIN_EVENTS.PAUSE_ORG_BILLING_SUCCESS, handlePauseActed('Organization paused')],
      [ADMIN_EVENTS.PAUSE_ORG_BILLING_FAILURE, handleActionFailed],
      [ADMIN_EVENTS.UNPAUSE_ORG_BILLING_SUCCESS, handlePauseActed('Organization resumed')],
      [ADMIN_EVENTS.UNPAUSE_ORG_BILLING_FAILURE, handleActionFailed],
    ];
    handlers.forEach(([name, fn]) => eventEmitter.on(name, fn));
    return () => handlers.forEach(([name, fn]) => eventEmitter.off(name, fn));
    // submitConfig is a hoisted function that only reads the emitter and the org; it re-binds whenever the org changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventEmitter, toast, confirm, onChanged, loadOverview, loadInvoices, loadEvents, closeDialog]);

  // The section is keyed by org, so each org starts from the initial state above and only has to ask.
  useEffect(() => {
    if (!orgId || !enabled) return;
    adminController.getOrgBilling(eventEmitter, orgId);
    adminController.getOrgInvoices(eventEmitter, orgId, { page: 1, limit: PAGE });
    adminController.getOrgBillingEvents(eventEmitter, orgId, { page: 1, limit: PAGE });
  }, [eventEmitter, orgId, enabled]);

  function submitConfig(form, enabling, confirmPastStart = false) {
    lastForm.current = { form, enabling };
    setFormErrors({});
    setBusy('config');
    const body = bodyFromForm(form, { confirmPastStart });
    if (enabling) adminController.enableOrgBilling(eventEmitter, orgId, body);
    else adminController.saveOrgBilling(eventEmitter, orgId, body);
  }

  function turnOff() {
    confirm({
      title: 'Turn billing off for this organization?',
      description: 'No new invoices are issued and it is no longer paused for billing. Invoices already issued stay as they are.',
      confirmLabel: 'Turn off',
      tone: 'danger',
    }).then((ok) => {
      if (!ok) return;
      setBusy('off');
      adminController.disableOrgBilling(eventEmitter, orgId);
    });
  }

  const openDialog = useCallback((kind, invoice = null) => {
    setDialogError('');
    setDialog({ kind, invoice });
  }, []);

  function submitDialog(value) {
    if (!dialog) return;
    setDialogError('');
    setBusy(dialog.invoice?.id || dialog.kind);
    const { kind, invoice } = dialog;
    if (kind === DIALOGS.MARK_PAID) adminController.markInvoicePaid(eventEmitter, orgId, invoice.id, value);
    else if (kind === DIALOGS.VOID) adminController.voidInvoice(eventEmitter, orgId, invoice.id, value);
    else if (kind === DIALOGS.EXTEND) adminController.extendInvoiceDue(eventEmitter, orgId, invoice.id, endOfIstDay(value));
    else if (kind === DIALOGS.PAUSE) adminController.pauseOrgBilling(eventEmitter, orgId, value);
    else if (kind === DIALOGS.UNPAUSE) adminController.unpauseOrgBilling(eventEmitter, orgId, endOfIstDay(value));
  }

  /** Resume without a date (nothing is past due); the dialog is only for the case that needs one. */
  function unpauseNow() {
    confirm({
      title: 'Resume this organization?',
      description: 'Its campaigns and sequences stay paused; its owner can start them again.',
      confirmLabel: 'Resume',
    }).then((ok) => {
      if (!ok) return;
      setBusy(DIALOGS.UNPAUSE);
      adminController.unpauseOrgBilling(eventEmitter, orgId, '');
    });
  }

  return {
    overview, overviewError, invoices, events, busy, dialog, dialogError, formErrors,
    submitConfig, turnOff, openDialog, closeDialog, submitDialog, unpauseNow,
    moreInvoices: () => loadInvoices(invoices.limit + PAGE),
    moreEvents: () => loadEvents(events.limit + PAGE),
    retry,
  };
}

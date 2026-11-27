import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { stubGateway } from './gateway.js';

/**
 * B5.1: the owner billing gateway / controller / hooks (src/core/org) and the admin billing calls (src/core/admin).
 * Gateway paths and bodies, the loading / ready / error state machine of each hook, the invoice window
 * (opened inside the click, filled after the fetch, closed on failure), and the money formatter.
 */

const seen = [];
let summary;
let failSummary;
let documentHtml;

vi.mock('src/shared/gateway/apiGateway.js', () => stubGateway({
  'GET /org/billing/summary': (url) => {
    seen.push(['GET', url]);
    if (failSummary) { const e = new Error('Only the organization owner can view or change billing.'); e.status = 403; e.error = 'OWNER_ONLY'; throw e; }
    return { success: true, data: summary };
  },
  'GET /org/billing/invoices': (url) => { seen.push(['GET', url]); return { success: true, data: { items: [{ id: 'i1', number: 'INV-2627-000001' }], total: 1, page: 1, limit: 20 } }; },
  'PATCH /org/billing/details': (url, body) => { seen.push(['PATCH', url, body]); return { success: true, data: { billTo: { name: body.billTo?.name ?? '' }, invoiceEmails: body.invoiceEmails ?? [], poNote: '' } }; },
  'GET /org/billing/invoices/*/document': (url, config) => { seen.push(['GET', url, config]); return documentHtml; },
  'GET /admin/org-billing/*': (url) => { seen.push(['GET', url]); return { success: true, data: { ok: true } }; },
  'POST /admin/org-billing/*': (url, body) => { seen.push(['POST', url, body]); return { success: true, data: { ok: true } }; },
  'PATCH /admin/org-billing/*': (url, body) => { seen.push(['PATCH', url, body]); return { success: true, data: { ok: true } }; },
}));

const orgGateway = (await import('src/core/org/gateway/org.js')).default;
const { useBillingSummary, useBillingInvoices, useBillingDetailsSave, useInvoiceDocument } = await import('src/core/org/hooks/useOrgBilling.js');
const adminGateway = await import('src/core/admin/gateway/admin.js');
const adminController = (await import('src/core/admin/controller/admin.js')).default;
const { ADMIN_EVENTS } = await import('src/core/admin/constants/constants.js');
const EventEmitter = (await import('src/shared/utils/EventEmitter.js')).default;
const { formatMinor } = await import('src/shared/utils/money.js');

beforeEach(() => {
  seen.length = 0;
  failSummary = false;
  documentHtml = '<html><body>Invoice</body></html>';
  summary = { mode: 'postpaid', state: 'active', currency: 'INR', rateMinor: 250000, dueInvoices: [] };
});

describe('owner billing gateway', () => {
  it('sends the org id on every read and in the body of the save', async () => {
    await orgGateway.getBillingSummary('o1');
    await orgGateway.getBillingInvoices({ orgId: 'o1', page: 2, limit: 10 });
    await orgGateway.saveBillingDetails('o1', { poNote: 'PO 7' });
    expect(seen[0][1]).toBe('/org/billing/summary?orgId=o1');
    expect(seen[1][1]).toBe('/org/billing/invoices?orgId=o1&page=2&limit=10');
    expect(seen[2]).toEqual(['PATCH', '/org/billing/details', { orgId: 'o1', poNote: 'PO 7' }]);
  });

  it('fetches the invoice as untransformed text with the shared client (so the token travels in the header)', async () => {
    const html = await orgGateway.getInvoiceDocument('o1', 'inv 1');
    expect(html).toContain('Invoice');
    const call = seen.find((c) => c[1].includes('/document'));
    expect(call[1]).toBe('/org/billing/invoices/inv%201/document?orgId=o1');
    expect(call[2].responseType).toBe('text');
    expect(call[2].transformResponse[0]('<b>x</b>')).toBe('<b>x</b>');
  });

  it('turns a refusal into the shape the screens read (status, code, message)', async () => {
    failSummary = true;
    await expect(orgGateway.getBillingSummary('o1')).rejects.toMatchObject({ status: 403, code: 'OWNER_ONLY' });
  });
});

describe('useBillingSummary', () => {
  it('goes loading -> ready, and reload keeps the data on screen', async () => {
    const { result } = renderHook(() => useBillingSummary('o1'));
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.data.rateMinor).toBe(250000);
    summary = { ...summary, state: 'paused' };
    act(() => result.current.reload());
    expect(result.current.status).toBe('ready');
    await waitFor(() => expect(result.current.data.state).toBe('paused'));
  });

  it('reports a failure with the error and keeps any earlier data', async () => {
    const { result } = renderHook(() => useBillingSummary('o1'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    failSummary = true;
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error.code).toBe('OWNER_ONLY');
    expect(result.current.data.mode).toBe('postpaid');
  });

  it('does nothing without an org', () => {
    const { result } = renderHook(() => useBillingSummary(''));
    expect(result.current.status).toBe('idle');
    expect(seen).toHaveLength(0);
  });
});

describe('useBillingInvoices', () => {
  it('loads a page, and loads nothing when disabled', async () => {
    const { result } = renderHook(() => useBillingInvoices('o1'));
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.items).toHaveLength(1);
    expect(result.current.total).toBe(1);
    seen.length = 0;
    const off = renderHook(() => useBillingInvoices('o1', { enabled: false }));
    expect(off.result.current.status).toBe('idle');
    expect(seen).toHaveLength(0);
  });
});

describe('useBillingDetailsSave', () => {
  it('saves and hands the saved details to onSaved', async () => {
    const onSaved = vi.fn();
    const { result } = renderHook(() => useBillingDetailsSave('o1', { onSaved }));
    act(() => result.current.save({ billTo: { name: 'ABC Ltd' } }));
    expect(result.current.busy).toBe(true);
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ billTo: { name: 'ABC Ltd' } })));
    expect(result.current.busy).toBe(false);
  });
});

describe('useInvoiceDocument', () => {
  let target;
  beforeEach(() => {
    target = { closed: false, opener: 'x', location: { replace: vi.fn() }, close: vi.fn(() => { target.closed = true; }) };
    vi.spyOn(window, 'open').mockImplementation(() => target);
    URL.createObjectURL = vi.fn(() => 'blob:invoice');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it('opens the window inside the click, then shows the invoice from a local address', async () => {
    const { result } = renderHook(() => useInvoiceDocument('o1'));
    act(() => result.current.open('i1'));
    expect(window.open).toHaveBeenCalledWith('', '_blank');
    expect(target.opener).toBeNull();
    expect(result.current.busyId).toBe('i1');
    await waitFor(() => expect(target.location.replace).toHaveBeenCalledWith('blob:invoice'));
    await waitFor(() => expect(result.current.busyId).toBe(''));
  });

  it('closes the blank window and reports when the invoice cannot be fetched', async () => {
    documentHtml = '';
    const { result } = renderHook(() => useInvoiceDocument('o1'));
    act(() => result.current.open('i1'));
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(target.close).toHaveBeenCalled();
    expect(target.location.replace).not.toHaveBeenCalled();
  });

  it('says so when the browser blocks the window, and fetches nothing', () => {
    window.open.mockImplementation(() => null);
    const { result } = renderHook(() => useInvoiceDocument('o1'));
    act(() => result.current.open('i1'));
    expect(result.current.error.code).toBe('POPUP_BLOCKED');
    expect(seen).toHaveLength(0);
  });
});

describe('admin billing calls', () => {
  it('use the own prefix, with the bodies the server reads', async () => {
    await adminGateway.getOrgBilling('o1');
    await adminGateway.enableOrgBilling('o1', { currency: 'INR', rateMinor: 100 });
    await adminGateway.saveOrgBilling('o1', { rateMinor: 200 });
    await adminGateway.disableOrgBilling('o1');
    await adminGateway.getOrgInvoices('o1', { status: 'open', page: 2 });
    await adminGateway.markInvoicePaid('o1', 'i1', 'UTR 99');
    await adminGateway.voidInvoice('o1', 'i1', 'billed twice');
    await adminGateway.extendInvoiceDue('o1', 'i1', '2026-12-31T00:00:00.000Z');
    await adminGateway.pauseOrgBilling('o1', 'chargeback');
    await adminGateway.unpauseOrgBilling('o1', '2026-12-31T00:00:00.000Z');
    await adminGateway.unpauseOrgBilling('o1');
    await adminGateway.getOrgBillingEvents('o1', { invoiceId: 'i1' });
    expect(seen.map((c) => `${c[0]} ${c[1]}`)).toEqual([
      'GET /admin/org-billing/o1', 'POST /admin/org-billing/o1/enable', 'PATCH /admin/org-billing/o1', 'POST /admin/org-billing/o1/disable',
      'GET /admin/org-billing/o1/invoices?page=2&limit=25&status=open', 'POST /admin/org-billing/o1/invoices/i1/mark-paid',
      'POST /admin/org-billing/o1/invoices/i1/void', 'POST /admin/org-billing/o1/invoices/i1/extend', 'POST /admin/org-billing/o1/pause',
      'POST /admin/org-billing/o1/unpause', 'POST /admin/org-billing/o1/unpause', 'GET /admin/org-billing/o1/events?page=1&limit=25&invoiceId=i1',
    ]);
    expect(seen[5][2]).toEqual({ reference: 'UTR 99' });
    expect(seen[7][2]).toEqual({ dueAt: '2026-12-31T00:00:00.000Z' });
    expect(seen[9][2]).toEqual({ newDueAt: '2026-12-31T00:00:00.000Z' });
    expect(seen[10][2]).toEqual({});
  });

  it('the controller reports by event: success with the data, failure with the error', async () => {
    const emitter = new EventEmitter();
    const ok = vi.fn();
    const bad = vi.fn();
    emitter.on(ADMIN_EVENTS.GET_ORG_BILLING_SUCCESS, ok);
    emitter.on(ADMIN_EVENTS.MARK_INVOICE_PAID_FAILURE, bad);
    await adminController.getOrgBilling(emitter, 'o1');
    expect(ok).toHaveBeenCalledWith({ ok: true });
    const spy = vi.spyOn(adminGateway, 'markInvoicePaid');
    spy.mockRejectedValueOnce(new Error('nope'));
    await adminController.markInvoicePaid(emitter, 'o1', 'i1', 'x');
    expect(bad).toHaveBeenCalled();
  });
});

describe('formatMinor', () => {
  it('shows minor units as money, keeping paise when there are some', () => {
    expect(formatMinor(250000, 'INR')).toBe('₹2,500');
    expect(formatMinor(250050, 'INR')).toBe('₹2,500.50');
    expect(formatMinor(2500, 'USD')).toBe('$25.00');
    expect(formatMinor(null)).toBe('—');
  });
});

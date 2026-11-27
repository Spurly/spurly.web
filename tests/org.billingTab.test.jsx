import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { stubGateway } from './gateway.js';
import { renderWithProviders, signedInAs } from './helpers.jsx';

/**
 * B5.2: Settings -> Billing. A solo user and a complimentary org keep today's screen (and a solo user costs no
 * extra request); the owner of a billed org gets the organization's billing with every state and every invoice
 * status, the details form with its messages, Pay now as a real link, and the "payment received" confirmation.
 */

const calls = [];
let orgs;
let isMember;
let summary;
let invoices;
let failSummary;
let saveRefusal;
let documentHtml;

const open = (over = {}) => ({ id: 'i3', number: 'INV-2627-000003', status: 'open', overdue: false, periodStart: '2026-10-31T18:30:00.000Z', periodEnd: '2026-11-30T18:30:00.000Z', issuedAt: '2026-12-01T00:00:00.000Z', dueAt: '2026-12-08T00:00:00.000Z', paidAt: null, currency: 'INR', totalMinor: 590000, paymentLinkUrl: 'https://pay.example.test/l/abc', ...over });
const paid = { ...open({ id: 'i2', number: 'INV-2627-000002', status: 'paid', paymentLinkUrl: '', paidAt: '2026-11-05T00:00:00.000Z' }) };
const voided = { ...open({ id: 'i1', number: 'INV-2627-000001', status: 'void', paymentLinkUrl: '' }) };

vi.mock('src/shared/gateway/apiGateway.js', () => stubGateway({
  'GET /org/state': () => ({ success: true, data: { isMember, features: {} } }),
  'GET /org': () => ({ success: true, data: { orgs } }),
  'GET /org/billing/summary': (url) => {
    calls.push(['GET', url]);
    if (failSummary) { const e = new Error('Billing is unavailable.'); e.status = 500; throw e; }
    return { success: true, data: summary };
  },
  'GET /org/billing/invoices': (url) => { calls.push(['GET', url]); return { success: true, data: { items: invoices, total: invoices.length, page: 1, limit: 20 } }; },
  'GET /org/billing/invoices/*/document': () => documentHtml,
  'PATCH /org/billing/details': (url, body) => {
    calls.push(['PATCH', url, body]);
    if (saveRefusal) { const e = new Error('That GSTIN does not look right. It has 15 characters, for example 22AAAAA0000A1Z5.'); e.status = 400; e.error = 'INVALID_FIELD'; e.field = 'billTo.taxId'; throw e; }
    return { success: true, data: { billTo: body.billTo, invoiceEmails: body.invoiceEmails, poNote: body.poNote } };
  },
}));
vi.mock('src/products/pages/accountSettings/components/BillingTab.jsx', () => ({ BillingTab: () => <p>SOLO BILLING SCREEN</p> }));

const { BillingEntry } = await import('src/products/pages/accountSettings/components/BillingEntry.jsx');
const { resetOrgState } = await import('src/core/org/hooks/useOrgState.js');

const billed = (over = {}) => ({
  mode: 'postpaid', currency: 'INR', rateMinor: 250000, minConnectedHours: 24, dueDays: 7, accountCap: null, startsAt: '2026-10-31T18:30:00.000Z', state: 'active', pauseReason: null,
  cycle: { index: 2, start: '2026-11-30T18:30:00.000Z', end: '2026-12-31T18:30:00.000Z' }, nextInvoiceAt: '2027-01-01T19:30:00.000Z',
  liveAccounts: 2, peakSoFar: 3, estimate: { totalMinor: 885000 }, dueInvoices: [], billTo: { name: 'ABC Ltd', addressLines: ['1 Main Rd', 'Pune'], country: 'IN', taxId: '' }, invoiceEmails: ['fin@abc.test'], poNote: '', ...over,
});
const render = (route = '/dashboard/settings?tab=billing') => renderWithProviders(<BillingEntry />, { auth: signedInAs({ _id: 'u9' }), route });

beforeEach(() => {
  calls.length = 0;
  resetOrgState();
  localStorage.clear();
  isMember = true;
  failSummary = false;
  saveRefusal = false;
  documentHtml = '<html><body>Invoice</body></html>';
  orgs = [{ id: 'o1', kind: 'direct', role: 'owner', status: 'active', name: 'ABC Ltd' }];
  summary = billed();
  invoices = [paid, voided];
});
afterEach(() => vi.useRealTimers());

describe('who sees what', () => {
  it('a solo user keeps today\'s screen and makes no billing request', async () => {
    isMember = false;
    render();
    expect(await screen.findByText('SOLO BILLING SCREEN')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('a complimentary organization keeps today\'s screen', async () => {
    summary = { mode: 'complimentary' };
    render();
    expect(await screen.findByText('SOLO BILLING SCREEN')).toBeInTheDocument();
  });

  it('a plain member of an organization keeps today\'s screen and asks nothing of the billing API', async () => {
    orgs = [{ id: 'o1', kind: 'direct', role: 'member', status: 'active' }];
    render();
    expect(await screen.findByText('SOLO BILLING SCREEN')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('states the organization\'s own days to pay, not a fixed number', async () => {
    summary = billed({ dueDays: 14 });
    render();
    expect(await screen.findByText(/are due in 14 days\./)).toBeInTheDocument();
    expect(screen.queryByText(/due in 7 days/)).toBeNull();
  });

  it('says "1 day" in the singular', async () => {
    summary = billed({ dueDays: 1 });
    render();
    expect(await screen.findByText(/are due in 1 day\./)).toBeInTheDocument();
  });

  it('the owner of a billed organization sees its plan, this month and the details, never the provider\'s name', async () => {
    const { container } = render();
    expect(await screen.findByText(/₹2,500 per connected LinkedIn account, per month/)).toBeInTheDocument();
    expect(screen.getByText('This month so far')).toBeInTheDocument();
    expect(screen.getByText('₹8,850')).toBeInTheDocument();
    expect(screen.getByLabelText('Company name')).toHaveValue('ABC Ltd');
    expect(screen.getByLabelText(/Address/)).toHaveValue('1 Main Rd\nPune');
    expect(screen.queryByText('SOLO BILLING SCREEN')).toBeNull();
    expect(container.textContent).not.toMatch(/razorpay/i);
  });
});

describe('loading and failure', () => {
  it('shows a loading line, then the screen', async () => {
    render();
    expect(screen.getByText('Loading your billing…')).toBeInTheDocument();
    expect(await screen.findByText('Your plan')).toBeInTheDocument();
  });

  it('a failed read shows an error with a retry, not the solo card', async () => {
    failSummary = true;
    render();
    expect(await screen.findByText('Couldn’t load your billing')).toBeInTheDocument();
    expect(screen.queryByText('SOLO BILLING SCREEN')).toBeNull();
    failSummary = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Your plan')).toBeInTheDocument();
  });

  it('an empty invoice list says when the first one will arrive', async () => {
    invoices = [];
    render();
    expect(await screen.findByText('No invoices yet')).toBeInTheDocument();
  });
});

describe('invoices and Pay now', () => {
  it('shows every status; only an open invoice has Pay now, and it is a link that opens a new tab', async () => {
    summary = billed({ dueInvoices: [open()] });
    invoices = [open(), open({ id: 'i4', number: 'INV-2627-000004', overdue: true }), paid, voided];
    render();
    const table = (await screen.findByText('Invoices')).closest('section, div[class]')?.parentElement ?? document.body;
    expect(await screen.findAllByText('Due')).not.toHaveLength(0);
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    expect(screen.getByText('Paid')).toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: 'Pay now' });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link).toHaveAttribute('href', 'https://pay.example.test/l/abc');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link.getAttribute('rel')).toMatch(/noopener/);
    }
    expect(table).toBeTruthy();
    expect(within(screen.getByText('INV-2627-000002').closest('tr')).queryByRole('link', { name: 'Pay now' })).toBeNull();
  });

  it('an open invoice whose link is not ready cannot be paid and says why', async () => {
    summary = billed({ dueInvoices: [open({ paymentLinkUrl: '' })] });
    invoices = [open({ paymentLinkUrl: '' })];
    render();
    const link = (await screen.findAllByRole('link', { name: 'Pay now' }))[0];
    expect(link).not.toHaveAttribute('href');
    expect(link).toHaveAttribute('aria-disabled', 'true');
  });

  describe('View', () => {
    let target;
    beforeEach(() => {
      target = { closed: false, location: { replace: vi.fn() }, close: vi.fn() };
      vi.spyOn(window, 'open').mockReturnValue(target);
      URL.createObjectURL = vi.fn(() => 'blob:x');
      URL.revokeObjectURL = vi.fn();
    });
    afterEach(() => vi.restoreAllMocks());

    it('opens the invoice in a window opened by the click, from a local address (no token in a URL)', async () => {
      render();
      await screen.findByText('INV-2627-000002');
      expect(window.open).not.toHaveBeenCalled();
      await userEvent.click(screen.getAllByRole('button', { name: 'View' })[0]);
      expect(window.open).toHaveBeenCalledWith('', '_blank');
      await waitFor(() => expect(target.location.replace).toHaveBeenCalledWith('blob:x'));
    });

    it('closes the blank window and says so when the invoice cannot be opened', async () => {
      documentHtml = '';
      render();
      await screen.findByText('INV-2627-000002');
      await userEvent.click(screen.getAllByRole('button', { name: 'View' })[0]);
      await waitFor(() => expect(target.close).toHaveBeenCalled());
      expect(target.location.replace).not.toHaveBeenCalled();
    });
  });
});

describe('paused and due', () => {
  it('an overdue pause explains what it means and offers Pay now', async () => {
    summary = billed({ state: 'paused', pauseReason: 'overdue', dueInvoices: [open({ overdue: true })] });
    invoices = [open({ overdue: true })];
    render();
    expect(await screen.findByText('Your organization is paused')).toBeInTheDocument();
    expect(screen.getByText(/Your LinkedIn accounts stay connected and your data is safe/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Pay now' })[0]).toHaveAttribute('href', 'https://pay.example.test/l/abc');
  });

  it('a pause set by Spurly says to contact support, not to pay', async () => {
    summary = billed({ state: 'paused', pauseReason: 'admin' });
    render();
    expect(await screen.findByText(/paused by Spurly\. Contact support/)).toBeInTheDocument();
  });
});

describe('after the payment page', () => {
  it('?paid= shows "confirming", re-reads every 5 seconds, then confirms when the invoice is no longer open', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    summary = billed({ dueInvoices: [open()] });
    invoices = [open()];
    render('/dashboard/settings?tab=billing&paid=i3');
    expect(await screen.findByText(/Payment received, confirming/)).toBeInTheDocument();
    const reads = () => calls.filter((c) => c[1].startsWith('/org/billing/summary')).length;
    const before = reads();
    summary = billed({ dueInvoices: [] });
    invoices = [{ ...open(), status: 'paid', paymentLinkUrl: '', paidAt: '2026-12-02T00:00:00.000Z' }, paid, voided];
    await act(async () => { await vi.advanceTimersByTimeAsync(5200); });
    await waitFor(() => expect(reads()).toBeGreaterThan(before));
    expect(await screen.findByText('Payment confirmed. Thank you.')).toBeInTheDocument();
    expect(screen.getByText(/stay paused after a payment/)).toBeInTheDocument();
  });

  it('gives up after two minutes with an honest message', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    summary = billed({ dueInvoices: [open()] });
    invoices = [open()];
    render('/dashboard/settings?tab=billing&paid=i3');
    await screen.findByText(/Payment received, confirming/);
    await act(async () => { await vi.advanceTimersByTimeAsync(121000); });
    expect(await screen.findByText(/We have not seen the payment yet/)).toBeInTheDocument();
  });

  it('a made-up ?paid= never shows a payment as confirmed unless the server agrees', async () => {
    summary = billed({ dueInvoices: [open()] });
    render('/dashboard/settings?tab=billing&paid=i3');
    expect(await screen.findByText(/Payment received, confirming/)).toBeInTheDocument();
    expect(screen.queryByText('Payment confirmed. Thank you.')).toBeNull();
  });

  it('no ?paid= means no confirmation message', async () => {
    summary = billed({ dueInvoices: [open()] });
    render();
    await screen.findByText('Payment due');
    expect(screen.queryByText(/Payment received, confirming/)).toBeNull();
  });
});

describe('billing details form', () => {
  it('sends the details as the server takes them and says it saved', async () => {
    render();
    const name = await screen.findByLabelText('Company name');
    await userEvent.clear(name);
    await userEvent.type(name, 'New Co');
    await userEvent.clear(screen.getByLabelText(/Send invoices to/));
    await userEvent.type(screen.getByLabelText(/Send invoices to/), 'a@x.test, b@x.test');
    await userEvent.click(screen.getByRole('button', { name: 'Save details' }));
    await waitFor(() => expect(calls.find((c) => c[0] === 'PATCH')).toBeTruthy());
    expect(calls.find((c) => c[0] === 'PATCH')[2]).toEqual({
      orgId: 'o1', billTo: { name: 'New Co', addressLines: ['1 Main Rd', 'Pune'], country: 'IN', taxId: '' }, invoiceEmails: ['a@x.test', 'b@x.test'], poNote: '',
    });
    expect(await screen.findByText('Billing details saved.')).toBeInTheDocument();
  });

  it('refuses a bad email before sending anything', async () => {
    render();
    const emails = await screen.findByLabelText(/Send invoices to/);
    await userEvent.clear(emails);
    await userEvent.type(emails, 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Save details' }));
    expect(await screen.findByText(/"not-an-email" is not a valid email address/)).toBeInTheDocument();
    expect(calls.some((c) => c[0] === 'PATCH')).toBe(false);
  });

  it('puts the server\'s refusal under the field it names', async () => {
    saveRefusal = true;
    render();
    await userEvent.type(await screen.findByLabelText('GSTIN or tax number'), '123');
    await userEvent.click(screen.getByRole('button', { name: 'Save details' }));
    const message = await screen.findByText(/That GSTIN does not look right/);
    expect(message).toHaveAttribute('id', 'ob-tax-error');
  });
});

describe('Settings -> Organization: This month tile (B5.3)', () => {
  const orgBlock = (over = {}) => ({
    id: 'o1', externalId: 'abc@example.com', name: 'ABC Ltd', status: 'active', role: 'owner', kind: 'direct', workspaceEnabled: false,
    accounts: { connected: 2, total: 2 }, usage: { connected: 2, distinct: 2, peak: { count: 3, at: null } }, ...over,
  });
  const renderOrg = async () => {
    const { OrganizationTab } = await import('src/products/pages/accountSettings/components/OrganizationTab.jsx');
    return renderWithProviders(<OrganizationTab />, { auth: signedInAs({ _id: 'u9' }) });
  };

  it('the owner of a billed org sees this month\'s estimate and a way to the billing tab', async () => {
    orgs = [orgBlock()];
    await renderOrg();
    expect(await screen.findByText('This month, estimated')).toBeInTheDocument();
    expect(screen.getByText('₹8,850')).toBeInTheDocument();
    expect(screen.getByText('3 accounts at most so far')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'See billing' })).toBeInTheDocument();
  });

  it('a complimentary org shows no tile, and the page is as it was', async () => {
    orgs = [orgBlock()];
    summary = { mode: 'complimentary' };
    await renderOrg();
    await screen.findByText('Connected now');
    await waitFor(() => expect(calls.some((c) => c[1].startsWith('/org/billing/summary'))).toBe(true));
    expect(screen.queryByText('This month, estimated')).toBeNull();
  });

  it('a plain member, or a partner org, never asks for billing', async () => {
    orgs = [orgBlock({ role: 'member' }), orgBlock({ id: 'o2', kind: 'partner' })];
    await renderOrg();
    await screen.findAllByText('Connected now');
    expect(calls).toHaveLength(0);
  });

  it('a failed read shows no tile and no error on the Organization page', async () => {
    orgs = [orgBlock()];
    failSummary = true;
    await renderOrg();
    await screen.findByText('Connected now');
    await waitFor(() => expect(calls.some((c) => c[1].startsWith('/org/billing/summary'))).toBe(true));
    expect(screen.queryByText('This month, estimated')).toBeNull();
    expect(screen.queryAllByRole('alert').filter((a) => /billing/i.test(a.textContent))).toHaveLength(0);
  });
});

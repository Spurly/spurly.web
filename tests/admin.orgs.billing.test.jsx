import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { stubGateway } from './gateway.js';
import { signedInAs } from './helpers.jsx';

/**
 * Admin -> Orgs billing: the list's Billing column and filter, and the drawer's Billing section for a direct org
 * (turn on, change, invoices and their actions, pause and resume, the log). Money and dates go out in the
 * API's units; every refusal is shown in the server's own words where the admin is looking.
 */

const posts = [];
const patches = [];
const listUrls = [];
let orgs;
let overview;
let invoices;
let events;
let failNext;

const partner = { id: 'p1', name: 'Acme Partners', slug: 'acme', kind: 'external', status: 'active' };
const usage = { connected: 2, distinct: 3, peak: { count: 2, at: '2026-11-01T00:00:00.000Z' } };
const org = (over) => ({
  id: 'o1', externalId: 'abc@example.com', name: 'ABC Ltd', status: 'active', kind: 'direct', billing: 'complimentary',
  createdAt: '2026-10-20T00:00:00.000Z', accounts: { connected: 2, total: 3 }, partner, usage, ...over,
});

const config = {
  currency: 'INR', rateMinor: 150000, startsAt: '2026-11-30T18:30:00.000Z', minConnectedHours: 24, minBillableAccounts: 0,
  accountCap: null, taxBps: 0, dueDays: 7, invoiceEmails: [], poNote: '', billTo: {},
};
const billedOverview = (over = {}) => ({
  eligible: true, config, pausedAt: null, pausedBy: null, attention: { flaggedInvoices: 0, overdueInvoices: 0 },
  summary: { mode: 'postpaid', state: 'active', liveAccounts: 2, peakSoFar: 3, estimate: { totalMinor: 450000 }, nextInvoiceAt: '2027-01-01T05:30:00.000Z' },
  ...over,
});
const invoice = (over) => ({
  id: 'i1', number: 'INV-2627-000001', status: 'open', overdue: false, periodStart: '2026-11-30T18:30:00.000Z', periodEnd: '2026-12-31T18:30:00.000Z',
  issuedAt: '2027-01-01T05:30:00.000Z', dueAt: '2027-01-08T05:30:00.000Z', currency: 'INR', billableAccounts: 3, rateMinor: 150000,
  subtotalMinor: 450000, taxBps: 0, taxMinor: 0, totalMinor: 450000, payment: null, voidedAt: null, voidReason: '', flags: [], links: [], ...over,
});

function maybeFail() {
  if (failNext) {
    const err = failNext;
    failNext = null;
    throw err;
  }
}
const refusal = (status, error, message, field) => ({ response: { status, data: { success: false, message, error, ...(field ? { field } : {}) } } });
const listed = (items) => ({ success: true, data: { items, total: items.length, page: 1, limit: 25 } });
const posted = (suffix) => posts.filter((p) => p.url.endsWith(suffix));

vi.mock('src/shared/gateway/apiGateway.js', () => stubGateway({
  'GET /admin/orgs': (url) => { listUrls.push(url); return { success: true, data: { items: orgs, total: orgs.length, page: 1, limit: 20 } }; },
  'GET /admin/orgs/partners': () => ({ success: true, data: { items: [partner] } }),
  'GET /admin/orgs/*': () => ({ success: true, data: { ...orgs[0], members: [], accountList: [] } }),
  'GET /admin/org-billing/o1': () => { maybeFail(); return { success: true, data: overview }; },
  'GET /admin/org-billing/o1/invoices': () => listed(invoices),
  'GET /admin/org-billing/o1/events': () => listed(events),
  'POST /admin/org-billing/o1/enable': (url, body) => {
    posts.push({ url, body }); maybeFail();
    overview = billedOverview();
    return { success: true, data: overview };
  },
  'PATCH /admin/org-billing/o1': (url, body) => { patches.push({ url, body }); maybeFail(); return { success: true, data: overview }; },
  'POST /admin/org-billing/o1/disable': (url) => {
    posts.push({ url }); overview = { eligible: true, mode: 'complimentary', previouslyBilled: true };
    return { success: true, data: overview };
  },
  'POST /admin/org-billing/o1/pause': (url, body) => {
    posts.push({ url, body });
    overview = billedOverview({ pausedBy: 'admin', summary: { ...billedOverview().summary, state: 'paused' } });
    return { success: true, data: overview };
  },
  'POST /admin/org-billing/o1/unpause': (url, body) => {
    posts.push({ url, body }); maybeFail();
    overview = billedOverview();
    return { success: true, data: overview };
  },
  'POST /admin/org-billing/o1/invoices/*': (url, body) => {
    posts.push({ url, body }); maybeFail();
    const kind = url.split('/').pop();
    const next = kind === 'mark-paid'
      ? invoice({ status: 'paid', payment: { source: 'admin', reference: body.reference, paidAt: '2027-01-03T00:00:00.000Z' } })
      : kind === 'void' ? invoice({ status: 'void', voidReason: body.reason, voidedAt: '2027-01-03T00:00:00.000Z' })
        : invoice({ dueAt: body.dueAt });
    invoices = [next];
    return { success: true, data: next };
  },
}));

const { AuthContext } = await import('src/core/auth/hooks/AuthContext');
const { SubscriptionContext } = await import('src/core/billing/hooks/SubscriptionContext');
const { ToastProvider, ConfirmProvider } = await import('src/core/primitives');
const { AdminOrgsPage } = await import('src/core/pages/admin/Orgs/index.jsx');
const apiGateway = (await import('src/shared/gateway/apiGateway.js')).default;

function renderPage() {
  return render(
    <HelmetProvider>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={['/admin/orgs']}>
        <AuthContext.Provider value={{ ...signedInAs({ isAdmin: true }), user: { _id: 'a1', name: 'Admin', email: 'admin@example.com', isAdmin: true } }}>
          <SubscriptionContext.Provider value={{ status: 'active', loading: false, ready: true }}>
            <ToastProvider><ConfirmProvider><AdminOrgsPage /></ConfirmProvider></ToastProvider>
          </SubscriptionContext.Provider>
        </AuthContext.Provider>
      </MemoryRouter>
    </HelmetProvider>,
  );
}

async function openDrawer() {
  renderPage();
  await waitFor(() => expect(screen.getByText('ABC Ltd')).toBeInTheDocument());
  await userEvent.click(screen.getByText('ABC Ltd'));
  const drawer = await screen.findByRole('dialog', { name: /ABC Ltd/ });
  return drawer;
}

const dialogNamed = (name) => screen.findByRole('dialog', { name });

beforeEach(() => {
  Object.values({ g: apiGateway.get, p: apiGateway.post }).forEach((fn) => fn.mockClear());
  posts.length = 0;
  patches.length = 0;
  listUrls.length = 0;
  failNext = null;
  orgs = [org({})];
  overview = { eligible: true, mode: 'complimentary', previouslyBilled: false };
  invoices = [];
  events = [];
});

describe('Admin Orgs list: billing', () => {
  it('shows one billing word per org', async () => {
    orgs = [
      org({ billing: 'complimentary' }),
      org({ id: 'o2', externalId: 'b@x.io', name: 'Bee', billing: 'billed' }),
      org({ id: 'o3', externalId: 'c@x.io', name: 'Cee', billing: 'overdue' }),
      org({ id: 'o4', externalId: 'd@x.io', name: 'Dee', billing: 'paused' }),
    ];
    renderPage();
    await waitFor(() => expect(screen.getByText('Bee')).toBeInTheDocument());
    const word = (name) => within(screen.getByText(name).closest('tr'));
    expect(word('ABC Ltd').getByText('Complimentary')).toBeInTheDocument();
    expect(word('Bee').getByText('Billed')).toBeInTheDocument();
    expect(word('Cee').getByText('Overdue')).toBeInTheDocument();
    expect(word('Dee').getByText('Paused')).toBeInTheDocument();
  });

  it('filters by billing, from page one', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('ABC Ltd')).toBeInTheDocument());
    expect(listUrls[0]).not.toContain('billing=');
    await userEvent.click(screen.getByRole('button', { name: /filter by billing/i }));
    await userEvent.click(await screen.findByRole('option', { name: 'Overdue' }));
    await waitFor(() => expect(listUrls.at(-1)).toContain('billing=overdue'));
    expect(listUrls.at(-1)).toContain('page=1');
  });
});

describe('Admin org drawer: billing section', () => {
  it('is not shown for a partner organization', async () => {
    orgs = [org({ kind: 'partner' })];
    const drawer = await openDrawer();
    await within(drawer).findByText('Members');
    expect(within(drawer).queryByRole('heading', { name: 'Billing' })).not.toBeInTheDocument();
    expect(apiCalls('/admin/org-billing')).toHaveLength(0);
  });

  it('says complimentary and offers to turn billing on', async () => {
    const drawer = await openDrawer();
    expect(await within(drawer).findByText(/Complimentary: no invoices/)).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: 'Turn billing on' })).toBeInTheDocument();
  });

  it('refuses an empty rate and start date before asking the server', async () => {
    const drawer = await openDrawer();
    await userEvent.click(await within(drawer).findByRole('button', { name: 'Turn billing on' }));
    expect(await within(drawer).findByText(/Enter the rate per connected account/)).toBeInTheDocument();
    expect(within(drawer).getByText('Choose the first day of billing.')).toBeInTheDocument();
    expect(posted('/enable')).toHaveLength(0);
  });

  it('turns billing on with money in minor units and the start as a date', async () => {
    const drawer = await openDrawer();
    await within(drawer).findByRole('button', { name: 'Turn billing on' });
    await userEvent.type(within(drawer).getByLabelText('Rate per connected account, per month'), '1500.50');
    fireEvent.change(within(drawer).getByLabelText('Billing starts on'), { target: { value: '2027-02-01' } });
    await userEvent.click(within(drawer).getByRole('button', { name: 'Turn billing on' }));

    await waitFor(() => expect(posted('/enable')).toHaveLength(1));
    expect(posted('/enable')[0].body).toEqual({
      currency: 'INR', rateMinor: 150050, startsAt: '2027-02-01', dueDays: 7, minConnectedHours: 24, minBillableAccounts: 0, accountCap: null, taxBps: 0,
    });
    expect(await within(drawer).findByText('Billed')).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
  });

  it('asks before billing a past start date, then resends with the confirmation', async () => {
    const drawer = await openDrawer();
    await within(drawer).findByRole('button', { name: 'Turn billing on' });
    await userEvent.type(within(drawer).getByLabelText('Rate per connected account, per month'), '1000');
    fireEvent.change(within(drawer).getByLabelText('Billing starts on'), { target: { value: '2026-11-01' } });
    failNext = refusal(422, 'CONFIRM_PAST_START', 'That start date is in the past.', 'startsAt');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Turn billing on' }));

    await userEvent.click(await screen.findByRole('button', { name: 'Bill from that date' }));
    await waitFor(() => expect(posted('/enable')).toHaveLength(2));
    expect(posted('/enable')[0].body.confirmPastStart).toBeUndefined();
    expect(posted('/enable')[1].body.confirmPastStart).toBe(true);
  });

  it('shows the server\'s refusal under the field it is about', async () => {
    const drawer = await openDrawer();
    await within(drawer).findByRole('button', { name: 'Turn billing on' });
    await userEvent.type(within(drawer).getByLabelText('Rate per connected account, per month'), '1000');
    fireEvent.change(within(drawer).getByLabelText('Billing starts on'), { target: { value: '2027-02-01' } });
    failNext = refusal(400, 'VALIDATION', 'The start date can be at most one billing month in the past.', 'startsAt');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Turn billing on' }));
    expect(await within(drawer).findByText('The start date can be at most one billing month in the past.')).toBeInTheDocument();
  });

  it('saves changes to a billed org with a PATCH', async () => {
    overview = billedOverview();
    const drawer = await openDrawer();
    const rate = await within(drawer).findByLabelText('Rate per connected account, per month');
    expect(rate).toHaveValue('1500');
    await userEvent.clear(rate);
    await userEvent.type(rate, '2000');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0].body.rateMinor).toBe(200000);
    expect(patches[0].body.startsAt).toBe('2026-12-01');
  });
});

describe('Admin org drawer: invoices', () => {
  beforeEach(() => {
    overview = billedOverview();
    invoices = [invoice({}), invoice({ id: 'i0', number: 'INV-2627-000000', status: 'paid', payment: { source: 'admin', reference: 'NEFT-1', paidAt: '2026-12-05T00:00:00.000Z' } })];
  });

  it('lists each invoice with its total and standing', async () => {
    const drawer = await openDrawer();
    expect(await within(drawer).findByText('INV-2627-000001')).toBeInTheDocument();
    expect(within(drawer).getAllByText('₹4,500').length).toBeGreaterThan(0);
    expect(within(drawer).getByText(/Paid .* by an admin \(NEFT-1\)/)).toBeInTheDocument();
    expect(within(drawer).getAllByRole('button', { name: 'Mark paid' })).toHaveLength(1);
  });

  it('marks overdue invoices overdue and flags the ones that need review', async () => {
    invoices = [invoice({ overdue: true, flags: [{ kind: 'payment_unexpected', at: '2027-01-02T00:00:00.000Z', detail: 'A payment came in for a void invoice' }] })];
    const drawer = await openDrawer();
    expect(await within(drawer).findByText('Overdue')).toBeInTheDocument();
    expect(within(drawer).getByText(/Needs review: A payment came in for a void invoice/)).toBeInTheDocument();
  });

  it('says so when there are no invoices yet', async () => {
    invoices = [];
    const drawer = await openDrawer();
    expect(await within(drawer).findByText(/No invoices yet/)).toBeInTheDocument();
  });

  it('marks paid only with a reference', async () => {
    const drawer = await openDrawer();
    await userEvent.click(await within(drawer).findByRole('button', { name: 'Mark paid' }));
    const dialog = await dialogNamed(/mark this invoice paid/i);
    const submit = within(dialog).getByRole('button', { name: 'Mark paid' });
    expect(submit).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText('Payment reference'), 'NEFT-99');
    await userEvent.click(submit);
    await waitFor(() => expect(posted('/mark-paid')).toHaveLength(1));
    expect(posted('/mark-paid')[0].body).toEqual({ reference: 'NEFT-99' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /mark this invoice paid/i })).not.toBeInTheDocument());
    expect(within(drawer).queryByRole('button', { name: 'Mark paid' })).not.toBeInTheDocument();
  });

  it('voids with a reason and keeps the dialog open to show a refusal', async () => {
    const drawer = await openDrawer();
    await userEvent.click(await within(drawer).findByRole('button', { name: 'Void' }));
    const dialog = await dialogNamed(/void this invoice/i);
    await userEvent.type(within(dialog).getByLabelText('Reason'), 'Issued in error');
    failNext = refusal(409, 'INVOICE_JUST_PAID', 'This invoice was just paid online, so it cannot be voided. Refresh to see it.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Void invoice' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('This invoice was just paid online');
    expect(screen.getByRole('dialog', { name: /void this invoice/i })).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Void invoice' }));
    await waitFor(() => expect(posted('/void')).toHaveLength(2));
    expect(posted('/void')[1].body).toEqual({ reason: 'Issued in error' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /void this invoice/i })).not.toBeInTheDocument());
    expect(await within(drawer).findByText(/Voided .*: Issued in error/)).toBeInTheDocument();
  });

  it('extends the due date to the end of the chosen day in India', async () => {
    const drawer = await openDrawer();
    await userEvent.click(await within(drawer).findByRole('button', { name: 'Extend due date' }));
    const dialog = await dialogNamed(/extend the due date/i);
    fireEvent.change(within(dialog).getByLabelText('New due date'), { target: { value: '2027-01-20' } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Extend' }));
    await waitFor(() => expect(posted('/extend')).toHaveLength(1));
    expect(posted('/extend')[0].body).toEqual({ dueAt: new Date('2027-01-20T23:59:59+05:30').toISOString() });
  });
});

describe('Admin org drawer: pause and resume', () => {
  it('pauses by hand with an optional note, then offers Resume with who paused it', async () => {
    overview = billedOverview();
    const drawer = await openDrawer();
    await userEvent.click(await within(drawer).findByRole('button', { name: 'Pause' }));
    const dialog = await dialogNamed(/pause this organization/i);
    const submit = within(dialog).getByRole('button', { name: 'Pause' });
    expect(submit).toBeEnabled();
    await userEvent.click(submit);
    await waitFor(() => expect(posted('/pause')).toHaveLength(1));
    expect(posted('/pause')[0].body).toEqual({ note: '' });
    expect(await within(drawer).findByRole('button', { name: 'Resume' })).toBeInTheDocument();
    expect(within(drawer).getByText(/Paused by an admin/)).toBeInTheDocument();
  });

  it('needs a new due date to resume an org that is past due', async () => {
    overview = billedOverview({ pausedBy: 'overdue', attention: { flaggedInvoices: 0, overdueInvoices: 1 }, summary: { ...billedOverview().summary, state: 'paused' } });
    const drawer = await openDrawer();
    expect(await within(drawer).findByText(/past due/)).toBeInTheDocument();
    await userEvent.click(within(drawer).getByRole('button', { name: 'Resume' }));
    const dialog = await dialogNamed(/resume this organization/i);
    expect(within(dialog).getByRole('button', { name: 'Resume' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('New due date'), { target: { value: '2027-02-10' } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Resume' }));
    await waitFor(() => expect(posted('/unpause')).toHaveLength(1));
    expect(posted('/unpause')[0].body).toEqual({ newDueAt: new Date('2027-02-10T23:59:59+05:30').toISOString() });
  });

  it('resumes an admin pause after one confirmation, with no date', async () => {
    overview = billedOverview({ pausedBy: 'admin', summary: { ...billedOverview().summary, state: 'paused' } });
    const drawer = await openDrawer();
    await userEvent.click(await within(drawer).findByRole('button', { name: 'Resume' }));
    expect(posted('/unpause')).toHaveLength(0);
    const confirmDialog = await dialogNamed(/resume this organization/i);
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'Resume' }));
    await waitFor(() => expect(posted('/unpause')).toHaveLength(1));
    expect(posted('/unpause')[0].body).toEqual({});
  });
});

describe('Admin org drawer: turning off and the log', () => {
  it('turns billing off only after confirming', async () => {
    overview = billedOverview();
    const drawer = await openDrawer();
    await userEvent.click(await within(drawer).findByRole('button', { name: 'Turn billing off' }));
    expect(posted('/disable')).toHaveLength(0);
    await userEvent.click(await screen.findByRole('button', { name: 'Turn off' }));
    await waitFor(() => expect(posted('/disable')).toHaveLength(1));
    expect(await within(drawer).findByText(/Complimentary: no invoices/)).toBeInTheDocument();
    expect(within(drawer).getByText(/invoices already issued are kept/)).toBeInTheDocument();
  });

  it('reads the log in words, with who did it', async () => {
    overview = billedOverview();
    events = [
      { id: 'e2', type: 'invoice_paid', actorKind: 'webhook', at: '2027-01-03T10:00:00.000Z', note: '' },
      { id: 'e1', type: 'billing_enabled', actorKind: 'admin', at: '2026-11-20T10:00:00.000Z', note: '' },
    ];
    const drawer = await openDrawer();
    expect(await within(drawer).findByText('Invoice paid')).toBeInTheDocument();
    expect(within(drawer).getByText('Payment provider')).toBeInTheDocument();
    expect(within(drawer).getByText('Billing turned on')).toBeInTheDocument();
  });

  it('shows a load failure with a way to retry', async () => {
    failNext = refusal(500, 'INTERNAL', 'Something went wrong');
    const drawer = await openDrawer();
    expect(await within(drawer).findByText('Something went wrong')).toBeInTheDocument();
    overview = billedOverview();
    await userEvent.click(within(drawer).getByRole('button', { name: 'Try again' }));
    expect(await within(drawer).findByText('Billed')).toBeInTheDocument();
  });
});

function apiCalls(prefix) {
  return [...apiGateway.get.mock.calls, ...apiGateway.post.mock.calls].filter(([url]) => url.startsWith(prefix));
}

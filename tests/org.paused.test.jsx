import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { stubGateway } from './gateway.js';
import { renderWithProviders, signedInAs } from './helpers.jsx';

/**
 * B5.4: a paused organization. EVERY member sees the banner (the owner can go and pay, a member is told to ask
 * the owner, a pause set by Spurly says to contact support); the controls the server would refuse are disabled
 * with the reason; once paid up, items paused for billing stay paused and the owner is told to press Start.
 * A solo user, an unbilled org and an active billed org see nothing new.
 */

let billing;
let orgs;

vi.mock('src/shared/gateway/apiGateway.js', () => stubGateway({
  'GET /org/state': () => ({ success: true, data: { isMember: true, features: {}, billing } }),
  'GET /org': () => ({ success: true, data: { orgs } }),
  'GET /org/accounts': () => ({ success: true, data: { items: [], total: 0, page: 1, limit: 50 } }),
  'GET /org/members': () => ({ success: true, data: { canManage: false, members: [], invites: [] } }),
  'GET /org/billing/summary': () => ({ success: true, data: { mode: 'complimentary' } }),
}));

const apiGateway = (await import('src/shared/gateway/apiGateway.js')).default;
const { resetOrgState } = await import('src/core/org/hooks/useOrgState.js');
const { OrgPausedBanner } = await import('src/core/layout/OrgPausedBanner.jsx');
const { ResumeAfterPaymentNote } = await import('src/core/org/components/ResumeAfterPaymentNote.jsx');
const { ListStatusCell } = await import('src/products/pages/components/ListStatusCell.jsx');
const { CampaignCard } = await import('src/products/pages/campaigns/components/CampaignCard.jsx');
const { OrganizationTab } = await import('src/products/pages/accountSettings/components/OrganizationTab.jsx');

const PAUSED = { billed: true, paused: true, pausedBy: 'overdue', canPay: true };
const asMember = { ...PAUSED, canPay: false };
/** The answer to /org/state has been read and acted on (so "nothing shown" means something). */
const answered = async () => {
  await waitFor(() => expect(apiGateway.get).toHaveBeenCalledWith('/org/state'));
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
};
const render = (ui) => renderWithProviders(ui, { auth: signedInAs({ _id: 'u9' }) });

beforeEach(() => {
  resetOrgState();
  localStorage.clear();
  billing = PAUSED;
  orgs = [{ id: 'o1', kind: 'direct', role: 'owner', status: 'active', name: 'ABC Ltd', externalId: 'abc@x.test', accounts: { connected: 0, total: 0 }, usage: { connected: 0, distinct: 0, peak: { count: 0 } } }];
});

describe('the banner', () => {
  it('the owner is told what is paused and can open billing', async () => {
    render(<OrgPausedBanner />);
    const banner = await screen.findByTestId('org-paused-banner');
    expect(banner).toHaveTextContent('Your organization is paused');
    expect(banner).toHaveTextContent(/Pay it to continue/);
    expect(banner).toHaveTextContent(/your data and connected accounts, is untouched/);
    expect(screen.getByRole('button', { name: 'Open billing' })).toBeInTheDocument();
  });

  it('a plain member is told to ask the owner, and has no payment button', async () => {
    billing = asMember;
    render(<OrgPausedBanner />);
    expect(await screen.findByText(/Ask your organization's owner to pay it/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open billing' })).toBeNull();
  });

  it('a pause set by Spurly says to contact support, for the owner too', async () => {
    billing = { ...PAUSED, pausedBy: 'admin' };
    render(<OrgPausedBanner />);
    expect(await screen.findByText(/paused by Spurly/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open billing' })).toBeNull();
  });

  it.each([
    ['an active billed org', { billed: true, paused: false, pausedBy: null, canPay: true }],
    ['an unbilled org', { billed: false, paused: false, pausedBy: null, canPay: false }],
    ['an answer with no billing at all', undefined],
  ])('shows nothing for %s', async (_n, value) => {
    billing = value;
    render(<OrgPausedBanner />);
    await answered();
    expect(screen.queryByTestId('org-paused-banner')).toBeNull();
  });

  it('never names the payment provider', async () => {
    const { container } = render(<OrgPausedBanner />);
    await screen.findByTestId('org-paused-banner');
    expect(container.textContent).not.toMatch(/razorpay/i);
  });
});

describe('controls the server would refuse', () => {
  const campaign = { _id: 'c1', name: 'Hello', type: 'connect', status: 'paused', counts: { total: 3, pending: 3 } };

  it('the campaign card cannot start while paused, and says so', async () => {
    render(<CampaignCard campaign={campaign} onOpen={() => {}} onStart={vi.fn()} onPause={() => {}} onDelete={() => {}} busy={false} />);
    await waitFor(() => expect(document.body.textContent).toBeTruthy());
    // the menu holds the action; open it
    const more = screen.getAllByRole('button').find((b) => /more|actions|menu/i.test(b.getAttribute('aria-label') || ''));
    if (more) await userEvent.click(more);
    const item = await screen.findByRole('menuitem', { name: /Start sending \(organization paused\)/ });
    expect(item).toBeDisabled();
  });

  it('the campaign card is unchanged when the org is not paused', async () => {
    billing = { billed: true, paused: false, pausedBy: null, canPay: true };
    const onStart = vi.fn();
    render(<CampaignCard campaign={campaign} onOpen={() => {}} onStart={onStart} onPause={() => {}} onDelete={() => {}} busy={false} />);
    const more = screen.getAllByRole('button').find((b) => /more|actions|menu/i.test(b.getAttribute('aria-label') || ''));
    if (more) await userEvent.click(more);
    const item = await screen.findByRole('menuitem', { name: 'Resume sending' });
    expect(item).not.toBeDisabled();
  });

  it('Connect a LinkedIn account is disabled with the reason; Reconnect is not part of this', async () => {
    render(<OrganizationTab />);
    const connect = await screen.findByRole('button', { name: /connect/i });
    await waitFor(() => expect(connect).toBeDisabled());
    expect(connect).toHaveAttribute('title', expect.stringMatching(/Paused until the overdue invoice is paid/));
  });
});

describe('the pause reason "billing"', () => {
  it('a campaign paused for billing says why on its card, with no vendor name', async () => {
    billing = { billed: true, paused: false, pausedBy: null, canPay: true };
    const paused = { _id: 'c2', name: 'Hello', type: 'connect', status: 'paused', pausedReason: 'billing', pausedAt: new Date().toISOString(), counts: { total: 3, pending: 3 } };
    render(<CampaignCard campaign={paused} onOpen={() => {}} onStart={vi.fn()} onPause={() => {}} onDelete={() => {}} busy={false} />);
    const text = await screen.findByText(/your organization’s invoice is unpaid/i);
    expect(text.textContent).not.toMatch(/razorpay/i);
  });

  it('a list row paused for billing shows the same reason', () => {
    render(<ListStatusCell view={{ label: 'Paused', tone: 'warning' }} pausedReason="billing" />);
    expect(screen.getByText('your organization’s invoice is unpaid')).toBeInTheDocument();
  });

  it('an unknown reason still shows nothing, as before', () => {
    render(<ListStatusCell view={{ label: 'Paused', tone: 'warning' }} pausedReason="something-new" />);
    expect(screen.queryByText(/invoice/i)).toBeNull();
  });
});

describe('after payment', () => {
  const items = [{ _id: 'c1', status: 'paused', pausedReason: 'billing' }, { _id: 'c2', status: 'running' }];

  it('tells the owner paused items stay paused and to press Start', async () => {
    billing = { billed: true, paused: false, pausedBy: null, canPay: true };
    render(<ResumeAfterPaymentNote items={items} />);
    expect(await screen.findByTestId('resume-after-payment')).toHaveTextContent(/press Start to continue/);
  });

  it('says nothing while the org is still paused', async () => {
    render(<ResumeAfterPaymentNote items={items} />);
    await answered();
    expect(screen.queryByTestId('resume-after-payment')).toBeNull();
  });

  it('says nothing when nothing was paused for billing', async () => {
    billing = { billed: true, paused: false, pausedBy: null, canPay: true };
    render(<ResumeAfterPaymentNote items={[{ _id: 'c3', status: 'paused', pausedReason: 'account' }]} />);
    await answered();
    expect(screen.queryByTestId('resume-after-payment')).toBeNull();
  });

  it('says nothing for an unbilled org', async () => {
    billing = { billed: false, paused: false, pausedBy: null, canPay: false };
    render(<ResumeAfterPaymentNote items={items} />);
    await answered();
    expect(screen.queryByTestId('resume-after-payment')).toBeNull();
  });
});

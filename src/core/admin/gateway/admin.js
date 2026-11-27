import apiGateway from 'src/shared/gateway/apiGateway.js';

/**
 * Admin Gateway
 * Thin wrapper over the shared apiGateway for the admin console.
 *
 * These endpoints are protected server-side by authMiddleware + adminMiddleware
 * (the backend returns 403 for non-admins), so the frontend gating in
 * AdminRoute / DashboardLayout is purely UX. All calls reuse the same JWT
 * (`authToken`) and `/api` base the rest of the web app uses — there is no
 * separate admin login.
 *
 * Every function returns the raw backend payload: { success, data, message, status }.
 */

/**
 * Users Management
 */
/**
 * `partner` (a partner's slug) narrows the list to that partner's accounts. Every
 * row carries `partner` (null for an ordinary user) and the payload lists the
 * `partners` to filter by.
 */
export async function getAllUsers(limit = 20, skip = 0, partner = '') {
  const params = new URLSearchParams({ limit: String(limit), skip: String(skip) });
  if (partner) params.set('partner', partner);
  const res = await apiGateway.get(`/admin/users?${params}`);
  return res.data;
}

export async function getUserCredits(userId, limit = 50, skip = 0) {
  const res = await apiGateway.get(`/admin/users/${userId}/credits?limit=${limit}&skip=${skip}`);
  return res.data;
}

/**
 * Full user record — every field stored for the user in the users collection
 * (excluding sensitive select:false fields). Used by the admin user-details view.
 * Returns { success, data: { user }, message, status }.
 */
export async function getUserDetails(userId) {
  const res = await apiGateway.get(`/admin/users/${userId}/details`);
  return res.data;
}

/**
 * Mint a login token for another user, so an admin can reproduce and fix a
 * bug from inside their own account. Never touches their password — this
 * hits the auth module (not /admin) since it issues an ordinary JWT the
 * same way login does.
 * Returns { success, data: { user, token, impersonatedBy }, message, status }.
 */
export async function impersonateUser(userId) {
  const res = await apiGateway.post(`/auth/impersonate/${userId}`);
  return res.data;
}

/**
 * Credits Management
 * action: 'add' | 'deduct'. Amount is always positive; direction is the action.
 */
export async function updateCredits(userId, amount, action, reason) {
  const res = await apiGateway.post(`/admin/users/${userId}/credits`, {
    amount,
    action,
    reason,
  });
  return res.data;
}

/**
 * Analytics / Insights (Admin)
 * Founder-facing extension usage insights. All admin-gated server-side.
 */
export async function getAnalyticsOverview() {
  const res = await apiGateway.get('/admin/analytics/overview');
  return res.data;
}

export async function getUserUsageAnalytics(limit = 25, skip = 0, search = '', sort = 'lastActive') {
  let url = `/admin/analytics/users?limit=${limit}&skip=${skip}&sort=${sort}`;
  if (search) url += `&search=${encodeURIComponent(search)}`;
  const res = await apiGateway.get(url);
  return res.data;
}

export async function getUserDailyActivity(userId, days = 30) {
  const res = await apiGateway.get(`/admin/analytics/users/${userId}/daily?days=${days}`);
  return res.data;
}

/**
 * Transactions
 */
export async function getTransactions(limit = 50, skip = 0, type = null) {
  let url = `/admin/credits/transactions?limit=${limit}&skip=${skip}`;
  if (type) url += `&type=${type}`;
  const res = await apiGateway.get(url);
  return res.data;
}

/**
 * Action Costs (Pricing)
 */
export async function getActionCosts() {
  const res = await apiGateway.get('/admin/credits/costs');
  return res.data;
}

export async function updateActionCost(feature, cost) {
  const res = await apiGateway.put(`/admin/credits/costs/${feature}`, { cost });
  return res.data;
}

/**
 * Toggle whether an action charges credits. billingEnabled=false makes the
 * action free for all users (no deduction); true restores normal charging.
 */
export async function updateActionBilling(feature, billingEnabled) {
  const res = await apiGateway.put(`/admin/credits/costs/${feature}`, { billingEnabled });
  return res.data;
}

/**
 * Plans Management
 * Admin-only CRUD for subscription plans + per-user plan assignment.
 * Backend enforces auth + admin; these mirror the admin/credits endpoints.
 */

/** List all plans. */
export async function getPlans() {
  const res = await apiGateway.get('/admin/plans');
  return res.data;
}

/**
 * Create a new plan.
 * @param {{ name: string, displayName: string, isActive?: boolean, isDefault?: boolean,
 *   limits: { captureCardsPerDay: number, sendConnectionsPerDay: number, sendMessagesPerDay: number } }} plan
 */
export async function createPlan(plan) {
  const res = await apiGateway.post('/admin/plans', plan);
  return res.data;
}

/**
 * Update an existing plan. Pass any subset of
 * { displayName, isActive, isDefault, limits }.
 */
export async function updatePlan(planId, updates) {
  const res = await apiGateway.put(`/admin/plans/${planId}`, updates);
  return res.data;
}

/** Assign a plan to a user. */
export async function assignUserPlan(userId, planId) {
  const res = await apiGateway.post(`/admin/users/${userId}/plan`, { planId });
  return res.data;
}

/**
 * Billing Exemptions — comped accounts (internal, founders, special clients).
 *
 * A comp is a flag on the account, never a fabricated payment, so these never
 * touch payment history and never affect revenue reporting.
 */
export async function getBillingExemptions() {
  const res = await apiGateway.get('/admin/billing-exemptions');
  return res.data;
}

export async function grantBillingExemption({ email, reason, until }) {
  const res = await apiGateway.post('/admin/billing-exemptions', { email, reason, until });
  return res.data;
}

export async function revokeBillingExemption(email) {
  const res = await apiGateway.delete('/admin/billing-exemptions', { data: { email } });
  return res.data;
}

/**
 * Hub entitlement — who may link a LinkedIn account, and what that is costing.
 *
 * These sit under /hub rather than /admin because hub is a product module and
 * platform may not import a product. They are admin-guarded on the server and
 * deliberately NOT behind the hub gate itself: an admin granting hub usually
 * does not have hub.
 */
export async function getHubAccounts() {
  const res = await apiGateway.get('/hub/admin/accounts');
  return res.data;
}

export async function grantHubAccess({ email, userId }) {
  const res = await apiGateway.post('/hub/admin/grant', { email, userId });
  return res.data;
}

export async function revokeHubAccess({ email, userId }) {
  const res = await apiGateway.post('/hub/admin/revoke', { email, userId });
  return res.data;
}

/**
 * Accounts that exist at the provider but belong to nobody here — someone
 * connected from the provider's own dashboard, so there is no proof of whose
 * they are. An admin reading the LinkedIn name supplies that proof.
 */
export async function getUnownedHubAccounts() {
  const res = await apiGateway.get('/hub/admin/unowned');
  return res.data;
}

export async function bindHubAccount({ email, userId, unipileAccountId }) {
  const res = await apiGateway.post('/hub/admin/bind', { email, userId, unipileAccountId });
  return res.data;
}

/**
 * Payments (read-only).
 *
 * There is deliberately no create/update/delete here — a payment records
 * money that moved, and an admin screen able to rewrite one is a screen able
 * to quietly falsify revenue. Refunds happen in the Razorpay dashboard; free access is
 * granted through billing exemptions.
 *
 * Returns { payments, pagination, summary }.
 */
export async function getPayments({ limit = 50, skip = 0, status = null, search = null } = {}) {
  const params = new URLSearchParams({ limit: String(limit), skip: String(skip) });
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  const res = await apiGateway.get(`/admin/payments?${params.toString()}`);
  return res.data;
}

/** One account's billing history. Returns { payments }. */
export async function getUserPayments(userId) {
  const res = await apiGateway.get(`/admin/users/${userId}/payments`);
  return res.data;
}

/**
 * Sending limits. GET returns { registry, overrides, enforcement, quietDefaults }.
 * An override is { scope: 'global' | 'user', userId?, action, hour?, day?, week?, minGapMs?, note? };
 * values above a registry max are clamped by the backend.
 */
export async function getLimits() {
  const res = await apiGateway.get('/admin/limits');
  return res.data;
}

export async function setLimitOverride(override) {
  const res = await apiGateway.put('/admin/limits/overrides', override);
  return res.data;
}

/** Master switch. PUT { enforced: boolean }; false turns every limit off for every user. */
export async function setLimitEnforcement(enforced) {
  const res = await apiGateway.put('/admin/limits/enforcement', { enforced });
  return res.data;
}

export async function clearLimitOverride(id) {
  const res = await apiGateway.delete(`/admin/limits/overrides/${id}`);
  return res.data;
}

/**
 * Organizations (partner -> org -> LinkedIn accounts). Counts only: nothing here
 * bills anyone. GET list returns { items, total, page, limit }; GET one adds
 * `members` and `accountList`; PATCH status takes 'active' | 'suspended'.
 */
export async function getOrgs({ page = 1, limit = 20, status = '', q = '', partnerId = '', billing = '' } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set('status', status);
  if (q) params.set('q', q);
  if (partnerId) params.set('partnerId', partnerId);
  if (billing) params.set('billing', billing);
  const res = await apiGateway.get(`/admin/orgs?${params}`);
  return res.data;
}

/** Partners that have at least one org -> { items: [{ id, name, slug, kind, status }] }, for the filter. */
export async function getOrgPartners() {
  const res = await apiGateway.get('/admin/orgs/partners');
  return res.data;
}

export async function getOrg(orgId) {
  const res = await apiGateway.get(`/admin/orgs/${orgId}`);
  return res.data;
}

/** The org's sign-in user id (created on first use), so an admin can impersonate it. Answers { userId }. */
export async function openOrgAs(orgId) {
  const res = await apiGateway.post(`/admin/orgs/${orgId}/open-as`);
  return res.data;
}

export async function setOrgStatus(orgId, status) {
  const res = await apiGateway.patch(`/admin/orgs/${orgId}/status`, { status });
  return res.data;
}

/** Turn an org's workspace on or off (`enabled` boolean). Answers { id, workspaceEnabled, changed }. */
export async function setOrgWorkspace(orgId, enabled) {
  const res = await apiGateway.patch(`/admin/orgs/${orgId}/workspace`, { enabled });
  return res.data;
}

/** D50: set an org's inbox switch (`mode` is 'on', 'off' or 'default'). Answers { id, inboxMode, inbox, changed }. */
export async function setOrgInbox(orgId, mode) {
  const res = await apiGateway.patch(`/admin/orgs/${orgId}/inbox`, { mode });
  return res.data;
}

/** Top up an org's credit pool with whole credits. Answers { creditBalance, added }. */
export async function addOrgCredits(orgId, amount, reason) {
  const res = await apiGateway.post(`/admin/orgs/${orgId}/credits`, { amount, reason });
  return res.data;
}

/**
 * Organization billing (direct orgs). Own prefix on the server so nothing under /admin/orgs can shadow it.
 * Every call answers the raw envelope { success, data, message, status }.
 */
const billingBase = (orgId) => `/admin/org-billing/${orgId}`;

export async function getOrgBilling(orgId) {
  const res = await apiGateway.get(billingBase(orgId));
  return res.data;
}

/** Turn post-paid billing on: { currency, rateMinor, startsAt, ...settings, confirmPastStart? }. */
export async function enableOrgBilling(orgId, settings) {
  const res = await apiGateway.post(`${billingBase(orgId)}/enable`, settings);
  return res.data;
}

/** Change any setting: { rateMinor?, minConnectedHours?, accountCap?, ..., confirmPastStart? }. */
export async function saveOrgBilling(orgId, settings) {
  const res = await apiGateway.patch(billingBase(orgId), settings);
  return res.data;
}

export async function disableOrgBilling(orgId) {
  const res = await apiGateway.post(`${billingBase(orgId)}/disable`);
  return res.data;
}

export async function getOrgInvoices(orgId, { status = '', page = 1, limit = 25 } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set('status', status);
  const res = await apiGateway.get(`${billingBase(orgId)}/invoices?${params}`);
  return res.data;
}

/** Offline payment: the reference (bank transfer id, cheque number) is required and kept in the log. */
export async function markInvoicePaid(orgId, invoiceId, reference) {
  const res = await apiGateway.post(`${billingBase(orgId)}/invoices/${invoiceId}/mark-paid`, { reference });
  return res.data;
}

export async function voidInvoice(orgId, invoiceId, reason) {
  const res = await apiGateway.post(`${billingBase(orgId)}/invoices/${invoiceId}/void`, { reason });
  return res.data;
}

/** `dueAt` is an ISO date-time the invoice is now due by. */
export async function extendInvoiceDue(orgId, invoiceId, dueAt) {
  const res = await apiGateway.post(`${billingBase(orgId)}/invoices/${invoiceId}/extend`, { dueAt });
  return res.data;
}

export async function pauseOrgBilling(orgId, note = '') {
  const res = await apiGateway.post(`${billingBase(orgId)}/pause`, { note });
  return res.data;
}

/** An org with a past-due invoice needs `newDueAt` (the server explains when). */
export async function unpauseOrgBilling(orgId, newDueAt = '') {
  const res = await apiGateway.post(`${billingBase(orgId)}/unpause`, newDueAt ? { newDueAt } : {});
  return res.data;
}

export async function getOrgBillingEvents(orgId, { invoiceId = '', page = 1, limit = 25 } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (invoiceId) params.set('invoiceId', invoiceId);
  const res = await apiGateway.get(`${billingBase(orgId)}/events?${params}`);
  return res.data;
}

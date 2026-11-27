import * as adminGateway from '../gateway/admin.js';
import { ADMIN_EVENTS } from '../constants/constants.js';

/**
 * Admin Controller
 *
 * Thin orchestration over the admin gateway for the whole admin console
 * (Users, Pricing/Plans, Payments, Transactions, Insights, and the modals
 * each page opens). Every method is a plain async function taking the
 * caller's `eventEmitter` first and reporting the outcome by emitting an
 * event instead of returning/throwing — try/catch and async/await live here
 * (and in the gateway) only.
 *
 * `call()` is the one shared shape: run the gateway function, treat a
 * `{ success: false }` envelope the same as a thrown network error, and emit
 * `res.data` (or the error) on the event pair named for that action.
 */
async function call(eventEmitter, fn, successEvent, failureEvent, fallbackMessage) {
  try {
    const res = await fn();
    if (!res?.success) throw new Error(res?.message || fallbackMessage);
    eventEmitter.emit(successEvent, res.data);
  } catch (error) {
    eventEmitter.emit(failureEvent, error);
  }
}

// ── Users ──────────────────────────────────────────────────────────────
function getAllUsers(eventEmitter, limit, skip, partner = '') {
  return call(
    eventEmitter,
    () => adminGateway.getAllUsers(limit, skip, partner),
    ADMIN_EVENTS.GET_ALL_USERS_SUCCESS,
    ADMIN_EVENTS.GET_ALL_USERS_FAILURE,
    'Failed to load users',
  );
}

function getUserCredits(eventEmitter, userId, limit, skip) {
  return call(
    eventEmitter,
    () => adminGateway.getUserCredits(userId, limit, skip),
    ADMIN_EVENTS.GET_USER_CREDITS_SUCCESS,
    ADMIN_EVENTS.GET_USER_CREDITS_FAILURE,
    'Failed to load credit history',
  );
}

function getUserDetails(eventEmitter, userId) {
  return call(
    eventEmitter,
    () => adminGateway.getUserDetails(userId),
    ADMIN_EVENTS.GET_USER_DETAILS_SUCCESS,
    ADMIN_EVENTS.GET_USER_DETAILS_FAILURE,
    'Failed to load user details',
  );
}

function impersonateUser(eventEmitter, userId) {
  return call(
    eventEmitter,
    () => adminGateway.impersonateUser(userId),
    ADMIN_EVENTS.IMPERSONATE_USER_SUCCESS,
    ADMIN_EVENTS.IMPERSONATE_USER_FAILURE,
    "Couldn't log in as that user",
  );
}

// ── Credits ────────────────────────────────────────────────────────────
function updateCredits(eventEmitter, userId, amount, action, reason) {
  return call(
    eventEmitter,
    () => adminGateway.updateCredits(userId, amount, action, reason),
    ADMIN_EVENTS.UPDATE_CREDITS_SUCCESS,
    ADMIN_EVENTS.UPDATE_CREDITS_FAILURE,
    "Couldn't update credits",
  );
}

// ── Analytics / Insights ──────────────────────────────────────────────
function getAnalyticsOverview(eventEmitter) {
  return call(
    eventEmitter,
    () => adminGateway.getAnalyticsOverview(),
    ADMIN_EVENTS.GET_ANALYTICS_OVERVIEW_SUCCESS,
    ADMIN_EVENTS.GET_ANALYTICS_OVERVIEW_FAILURE,
    'Failed to load analytics overview',
  );
}

function getUserUsageAnalytics(eventEmitter, limit, skip, search, sort) {
  return call(
    eventEmitter,
    () => adminGateway.getUserUsageAnalytics(limit, skip, search, sort),
    ADMIN_EVENTS.GET_USER_USAGE_ANALYTICS_SUCCESS,
    ADMIN_EVENTS.GET_USER_USAGE_ANALYTICS_FAILURE,
    'Failed to load usage analytics',
  );
}

function getUserDailyActivity(eventEmitter, userId, days) {
  return call(
    eventEmitter,
    () => adminGateway.getUserDailyActivity(userId, days),
    ADMIN_EVENTS.GET_USER_DAILY_ACTIVITY_SUCCESS,
    ADMIN_EVENTS.GET_USER_DAILY_ACTIVITY_FAILURE,
    'Failed to load daily activity',
  );
}

// ── Transactions ───────────────────────────────────────────────────────
function getTransactions(eventEmitter, limit, skip, type) {
  return call(
    eventEmitter,
    () => adminGateway.getTransactions(limit, skip, type),
    ADMIN_EVENTS.GET_TRANSACTIONS_SUCCESS,
    ADMIN_EVENTS.GET_TRANSACTIONS_FAILURE,
    'Failed to load transactions',
  );
}

// ── Action costs (Pricing) ────────────────────────────────────────────
function getActionCosts(eventEmitter) {
  return call(
    eventEmitter,
    () => adminGateway.getActionCosts(),
    ADMIN_EVENTS.GET_ACTION_COSTS_SUCCESS,
    ADMIN_EVENTS.GET_ACTION_COSTS_FAILURE,
    'Failed to load action costs',
  );
}

function updateActionCost(eventEmitter, feature, cost) {
  return call(
    eventEmitter,
    () => adminGateway.updateActionCost(feature, cost),
    ADMIN_EVENTS.UPDATE_ACTION_COST_SUCCESS,
    ADMIN_EVENTS.UPDATE_ACTION_COST_FAILURE,
    "Couldn't update the cost",
  );
}

function updateActionBilling(eventEmitter, feature, billingEnabled) {
  return call(
    eventEmitter,
    () => adminGateway.updateActionBilling(feature, billingEnabled),
    ADMIN_EVENTS.UPDATE_ACTION_BILLING_SUCCESS,
    ADMIN_EVENTS.UPDATE_ACTION_BILLING_FAILURE,
    "Couldn't update billing",
  );
}

// ── Plans ──────────────────────────────────────────────────────────────
function getPlans(eventEmitter) {
  return call(
    eventEmitter,
    () => adminGateway.getPlans(),
    ADMIN_EVENTS.GET_PLANS_SUCCESS,
    ADMIN_EVENTS.GET_PLANS_FAILURE,
    'Failed to load plans',
  );
}

function createPlan(eventEmitter, plan) {
  return call(
    eventEmitter,
    () => adminGateway.createPlan(plan),
    ADMIN_EVENTS.CREATE_PLAN_SUCCESS,
    ADMIN_EVENTS.CREATE_PLAN_FAILURE,
    "Couldn't create the plan",
  );
}

function updatePlan(eventEmitter, planId, updates) {
  return call(
    eventEmitter,
    () => adminGateway.updatePlan(planId, updates),
    ADMIN_EVENTS.UPDATE_PLAN_SUCCESS,
    ADMIN_EVENTS.UPDATE_PLAN_FAILURE,
    "Couldn't update the plan",
  );
}

function assignUserPlan(eventEmitter, userId, planId) {
  return call(
    eventEmitter,
    () => adminGateway.assignUserPlan(userId, planId),
    ADMIN_EVENTS.ASSIGN_USER_PLAN_SUCCESS,
    ADMIN_EVENTS.ASSIGN_USER_PLAN_FAILURE,
    "Couldn't assign the plan",
  );
}

// ── Billing exemptions ────────────────────────────────────────────────
function getBillingExemptions(eventEmitter) {
  return call(
    eventEmitter,
    () => adminGateway.getBillingExemptions(),
    ADMIN_EVENTS.GET_BILLING_EXEMPTIONS_SUCCESS,
    ADMIN_EVENTS.GET_BILLING_EXEMPTIONS_FAILURE,
    'Failed to load billing exemptions',
  );
}

function grantBillingExemption(eventEmitter, payload) {
  return call(
    eventEmitter,
    () => adminGateway.grantBillingExemption(payload),
    ADMIN_EVENTS.GRANT_BILLING_EXEMPTION_SUCCESS,
    ADMIN_EVENTS.GRANT_BILLING_EXEMPTION_FAILURE,
    "Couldn't grant the exemption",
  );
}

function revokeBillingExemption(eventEmitter, email) {
  return call(
    eventEmitter,
    () => adminGateway.revokeBillingExemption(email),
    ADMIN_EVENTS.REVOKE_BILLING_EXEMPTION_SUCCESS,
    ADMIN_EVENTS.REVOKE_BILLING_EXEMPTION_FAILURE,
    "Couldn't revoke the exemption",
  );
}

// ── Hub entitlement ────────────────────────────────────────────────────
function getHubAccounts(eventEmitter) {
  return call(
    eventEmitter,
    () => adminGateway.getHubAccounts(),
    ADMIN_EVENTS.GET_HUB_ACCOUNTS_SUCCESS,
    ADMIN_EVENTS.GET_HUB_ACCOUNTS_FAILURE,
    'Failed to load hub accounts',
  );
}

function grantHubAccess(eventEmitter, payload) {
  return call(
    eventEmitter,
    () => adminGateway.grantHubAccess(payload),
    ADMIN_EVENTS.GRANT_HUB_ACCESS_SUCCESS,
    ADMIN_EVENTS.GRANT_HUB_ACCESS_FAILURE,
    "Couldn't grant hub access",
  );
}

function revokeHubAccess(eventEmitter, payload) {
  return call(
    eventEmitter,
    () => adminGateway.revokeHubAccess(payload),
    ADMIN_EVENTS.REVOKE_HUB_ACCESS_SUCCESS,
    ADMIN_EVENTS.REVOKE_HUB_ACCESS_FAILURE,
    "Couldn't revoke hub access",
  );
}

function getUnownedHubAccounts(eventEmitter) {
  return call(
    eventEmitter,
    () => adminGateway.getUnownedHubAccounts(),
    ADMIN_EVENTS.GET_UNOWNED_HUB_ACCOUNTS_SUCCESS,
    ADMIN_EVENTS.GET_UNOWNED_HUB_ACCOUNTS_FAILURE,
    'Failed to load unowned hub accounts',
  );
}

function bindHubAccount(eventEmitter, payload) {
  return call(
    eventEmitter,
    () => adminGateway.bindHubAccount(payload),
    ADMIN_EVENTS.BIND_HUB_ACCOUNT_SUCCESS,
    ADMIN_EVENTS.BIND_HUB_ACCOUNT_FAILURE,
    "Couldn't bind that account",
  );
}

// ── Sending limits ─────────────────────────────────────────────────────
function getLimits(eventEmitter) {
  return call(
    eventEmitter,
    () => adminGateway.getLimits(),
    ADMIN_EVENTS.GET_LIMITS_SUCCESS,
    ADMIN_EVENTS.GET_LIMITS_FAILURE,
    'Failed to load limits',
  );
}

function setLimitOverride(eventEmitter, override) {
  return call(
    eventEmitter,
    () => adminGateway.setLimitOverride(override),
    ADMIN_EVENTS.SET_LIMIT_OVERRIDE_SUCCESS,
    ADMIN_EVENTS.SET_LIMIT_OVERRIDE_FAILURE,
    'Failed to save limit',
  );
}

function setLimitEnforcement(eventEmitter, enforced) {
  return call(
    eventEmitter,
    () => adminGateway.setLimitEnforcement(enforced),
    ADMIN_EVENTS.SET_LIMIT_ENFORCEMENT_SUCCESS,
    ADMIN_EVENTS.SET_LIMIT_ENFORCEMENT_FAILURE,
    'Failed to change the limits switch',
  );
}

function clearLimitOverride(eventEmitter, id) {
  return call(
    eventEmitter,
    () => adminGateway.clearLimitOverride(id),
    ADMIN_EVENTS.CLEAR_LIMIT_OVERRIDE_SUCCESS,
    ADMIN_EVENTS.CLEAR_LIMIT_OVERRIDE_FAILURE,
    'Failed to remove override',
  );
}

// ── Payments (read-only) ───────────────────────────────────────────────
function getPayments(eventEmitter, params) {
  return call(
    eventEmitter,
    () => adminGateway.getPayments(params),
    ADMIN_EVENTS.GET_PAYMENTS_SUCCESS,
    ADMIN_EVENTS.GET_PAYMENTS_FAILURE,
    'Failed to load payments',
  );
}

function getUserPayments(eventEmitter, userId) {
  return call(
    eventEmitter,
    () => adminGateway.getUserPayments(userId),
    ADMIN_EVENTS.GET_USER_PAYMENTS_SUCCESS,
    ADMIN_EVENTS.GET_USER_PAYMENTS_FAILURE,
    "Couldn't load payment history",
  );
}

// ── Organizations ─────────────────────────────────────────────────────
function getOrgs(eventEmitter, options) {
  return call(
    eventEmitter,
    () => adminGateway.getOrgs(options),
    ADMIN_EVENTS.GET_ORGS_SUCCESS,
    ADMIN_EVENTS.GET_ORGS_FAILURE,
    'Failed to load organizations',
  );
}

function getOrgPartners(eventEmitter) {
  return call(
    eventEmitter,
    () => adminGateway.getOrgPartners(),
    ADMIN_EVENTS.GET_ORG_PARTNERS_SUCCESS,
    ADMIN_EVENTS.GET_ORG_PARTNERS_FAILURE,
    'Failed to load partners',
  );
}

function getOrg(eventEmitter, orgId) {
  return call(
    eventEmitter,
    () => adminGateway.getOrg(orgId),
    ADMIN_EVENTS.GET_ORG_SUCCESS,
    ADMIN_EVENTS.GET_ORG_FAILURE,
    'Failed to load the organization',
  );
}

function openOrgAs(eventEmitter, orgId) {
  return call(
    eventEmitter,
    () => adminGateway.openOrgAs(orgId),
    ADMIN_EVENTS.OPEN_ORG_AS_SUCCESS,
    ADMIN_EVENTS.OPEN_ORG_AS_FAILURE,
    "Couldn't open this organization",
  );
}

function setOrgStatus(eventEmitter, orgId, status) {
  return call(
    eventEmitter,
    () => adminGateway.setOrgStatus(orgId, status),
    ADMIN_EVENTS.SET_ORG_STATUS_SUCCESS,
    ADMIN_EVENTS.SET_ORG_STATUS_FAILURE,
    "Couldn't change the organization's status",
  );
}

function setOrgWorkspace(eventEmitter, orgId, enabled) {
  return call(
    eventEmitter,
    () => adminGateway.setOrgWorkspace(orgId, enabled),
    ADMIN_EVENTS.SET_ORG_WORKSPACE_SUCCESS,
    ADMIN_EVENTS.SET_ORG_WORKSPACE_FAILURE,
    "Couldn't change the organization's workspace",
  );
}

function setOrgInbox(eventEmitter, orgId, mode) {
  return call(
    eventEmitter,
    () => adminGateway.setOrgInbox(orgId, mode),
    ADMIN_EVENTS.SET_ORG_INBOX_SUCCESS,
    ADMIN_EVENTS.SET_ORG_INBOX_FAILURE,
    "Couldn't change the organization's inbox",
  );
}

function addOrgCredits(eventEmitter, orgId, amount, reason) {
  return call(
    eventEmitter,
    () => adminGateway.addOrgCredits(orgId, amount, reason),
    ADMIN_EVENTS.ADD_ORG_CREDITS_SUCCESS,
    ADMIN_EVENTS.ADD_ORG_CREDITS_FAILURE,
    "Couldn't add credits",
  );
}

// ── Organization billing ─────────────────────────────────────────────
function getOrgBilling(eventEmitter, orgId) {
  return call(
    eventEmitter,
    () => adminGateway.getOrgBilling(orgId),
    ADMIN_EVENTS.GET_ORG_BILLING_SUCCESS,
    ADMIN_EVENTS.GET_ORG_BILLING_FAILURE,
    'Failed to load billing',
  );
}

function enableOrgBilling(eventEmitter, orgId, settings) {
  return call(
    eventEmitter,
    () => adminGateway.enableOrgBilling(orgId, settings),
    ADMIN_EVENTS.ENABLE_ORG_BILLING_SUCCESS,
    ADMIN_EVENTS.ENABLE_ORG_BILLING_FAILURE,
    'Failed to turn billing on',
  );
}

function saveOrgBilling(eventEmitter, orgId, settings) {
  return call(
    eventEmitter,
    () => adminGateway.saveOrgBilling(orgId, settings),
    ADMIN_EVENTS.SAVE_ORG_BILLING_SUCCESS,
    ADMIN_EVENTS.SAVE_ORG_BILLING_FAILURE,
    'Failed to save billing',
  );
}

function disableOrgBilling(eventEmitter, orgId) {
  return call(
    eventEmitter,
    () => adminGateway.disableOrgBilling(orgId),
    ADMIN_EVENTS.SET_ORG_BILLING_OFF_SUCCESS,
    ADMIN_EVENTS.SET_ORG_BILLING_OFF_FAILURE,
    'Failed to turn billing off',
  );
}

function getOrgInvoices(eventEmitter, orgId, options) {
  return call(
    eventEmitter,
    () => adminGateway.getOrgInvoices(orgId, options),
    ADMIN_EVENTS.GET_ORG_INVOICES_SUCCESS,
    ADMIN_EVENTS.GET_ORG_INVOICES_FAILURE,
    'Failed to load invoices',
  );
}

function markInvoicePaid(eventEmitter, orgId, invoiceId, reference) {
  return call(
    eventEmitter,
    () => adminGateway.markInvoicePaid(orgId, invoiceId, reference),
    ADMIN_EVENTS.MARK_INVOICE_PAID_SUCCESS,
    ADMIN_EVENTS.MARK_INVOICE_PAID_FAILURE,
    'Failed to mark the invoice paid',
  );
}

function voidInvoice(eventEmitter, orgId, invoiceId, reason) {
  return call(
    eventEmitter,
    () => adminGateway.voidInvoice(orgId, invoiceId, reason),
    ADMIN_EVENTS.VOID_INVOICE_SUCCESS,
    ADMIN_EVENTS.VOID_INVOICE_FAILURE,
    'Failed to void the invoice',
  );
}

function extendInvoiceDue(eventEmitter, orgId, invoiceId, dueAt) {
  return call(
    eventEmitter,
    () => adminGateway.extendInvoiceDue(orgId, invoiceId, dueAt),
    ADMIN_EVENTS.EXTEND_INVOICE_SUCCESS,
    ADMIN_EVENTS.EXTEND_INVOICE_FAILURE,
    'Failed to extend the due date',
  );
}

function pauseOrgBilling(eventEmitter, orgId, note) {
  return call(
    eventEmitter,
    () => adminGateway.pauseOrgBilling(orgId, note),
    ADMIN_EVENTS.PAUSE_ORG_BILLING_SUCCESS,
    ADMIN_EVENTS.PAUSE_ORG_BILLING_FAILURE,
    'Failed to pause the organization',
  );
}

function unpauseOrgBilling(eventEmitter, orgId, newDueAt) {
  return call(
    eventEmitter,
    () => adminGateway.unpauseOrgBilling(orgId, newDueAt),
    ADMIN_EVENTS.UNPAUSE_ORG_BILLING_SUCCESS,
    ADMIN_EVENTS.UNPAUSE_ORG_BILLING_FAILURE,
    'Failed to resume the organization',
  );
}

function getOrgBillingEvents(eventEmitter, orgId, options) {
  return call(
    eventEmitter,
    () => adminGateway.getOrgBillingEvents(orgId, options),
    ADMIN_EVENTS.GET_ORG_BILLING_EVENTS_SUCCESS,
    ADMIN_EVENTS.GET_ORG_BILLING_EVENTS_FAILURE,
    'Failed to load the billing log',
  );
}

const adminController = {
  getAllUsers,
  getUserCredits,
  getUserDetails,
  impersonateUser,
  updateCredits,
  getAnalyticsOverview,
  getUserUsageAnalytics,
  getUserDailyActivity,
  getTransactions,
  getActionCosts,
  updateActionCost,
  updateActionBilling,
  getPlans,
  createPlan,
  updatePlan,
  assignUserPlan,
  getBillingExemptions,
  grantBillingExemption,
  revokeBillingExemption,
  getHubAccounts,
  grantHubAccess,
  revokeHubAccess,
  getUnownedHubAccounts,
  bindHubAccount,
  getPayments,
  getUserPayments,
  getLimits,
  setLimitOverride,
  clearLimitOverride,
  setLimitEnforcement,
  getOrgs,
  getOrgPartners,
  getOrg,
  openOrgAs,
  setOrgStatus,
  setOrgWorkspace,
  setOrgInbox,
  addOrgCredits,
  getOrgBilling,
  enableOrgBilling,
  saveOrgBilling,
  disableOrgBilling,
  getOrgInvoices,
  markInvoicePaid,
  voidInvoice,
  extendInvoiceDue,
  pauseOrgBilling,
  unpauseOrgBilling,
  getOrgBillingEvents,
};

export default adminController;

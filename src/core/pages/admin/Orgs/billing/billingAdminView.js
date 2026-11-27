import { formatMinor } from 'src/shared/utils/money.js';

/** Pure helpers for the admin billing section: how stored values read on screen, and how form values go back to the API. */

export const CURRENCY_OPTIONS = [['INR', 'INR (₹)'], ['USD', 'USD ($)']];

export const money = (minor, currency) => formatMinor(minor, currency);

export const dayLabel = (iso) => (iso
  ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
  : '—');

export const dateTimeLabel = (iso) => (iso
  ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: '2-digit', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })
  : '—');

/** YYYY-MM-DD of an instant in India, which is how the API reads a start date. */
export const istDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '');

/** A date the person picked, as the last moment of that day in India (what "due on" means). */
export const endOfIstDay = (date) => (date ? new Date(`${date}T23:59:59+05:30`).toISOString() : '');

/** Rate typed in major units ("1500" or "12.50") to the integer minor units the API stores. Blank or invalid -> NaN. */
export function toMinor(text) {
  const value = String(text ?? '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return Number.NaN;
  return Math.round(Number(value) * 100);
}
export const fromMinor = (minor) => (Number.isInteger(minor) ? String(minor / 100) : '');

/** Tax typed as a percent ("18" or "12.5") to basis points. Blank means 0. */
export function toBps(text) {
  const value = String(text ?? '').trim();
  if (value === '') return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return Number.NaN;
  return Math.round(Number(value) * 100);
}
export const fromBps = (bps) => (Number.isInteger(bps) ? String(bps / 100) : '0');

const whole = (text) => (/^\d+$/.test(String(text ?? '').trim()) ? Number(text) : Number.NaN);

/** The form's starting values, from the overview's config (or sensible blanks when billing is off). */
export function formFromConfig(config) {
  return {
    currency: config?.currency ?? 'INR',
    rate: fromMinor(config?.rateMinor),
    startsAt: istDate(config?.startsAt),
    dueDays: String(config?.dueDays ?? 7),
    minConnectedHours: String(config?.minConnectedHours ?? 24),
    minBillableAccounts: String(config?.minBillableAccounts ?? 0),
    accountCap: config?.accountCap == null ? '' : String(config.accountCap),
    tax: fromBps(config?.taxBps ?? 0),
  };
}

/** What is wrong with the form, as { field: copy }. Empty means it can be sent. */
export function validateForm(form) {
  const errors = {};
  if (!Number.isFinite(toMinor(form.rate)) || toMinor(form.rate) < 100) errors.rate = 'Enter the rate per connected account, at least 1.00.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.startsAt)) errors.startsAt = 'Choose the first day of billing.';
  const days = whole(form.dueDays);
  if (!Number.isFinite(days) || days < 1 || days > 60) errors.dueDays = 'Days to pay is 1 to 60.';
  const hours = whole(form.minConnectedHours);
  if (!Number.isFinite(hours) || hours > 720) errors.minConnectedHours = 'Minimum hours is 0 to 720.';
  if (!Number.isFinite(whole(form.minBillableAccounts))) errors.minBillableAccounts = 'Enter a whole number, 0 or more.';
  if (form.accountCap.trim() !== '' && !(whole(form.accountCap) >= 1)) errors.accountCap = 'Enter a whole number, 1 or more, or leave blank for no cap.';
  const bps = toBps(form.tax);
  if (!Number.isFinite(bps) || bps > 10000) errors.tax = 'Tax is 0 to 100 percent.';
  return errors;
}

/** The body the enable and save endpoints take. */
export function bodyFromForm(form, { confirmPastStart = false } = {}) {
  return {
    currency: form.currency,
    rateMinor: toMinor(form.rate),
    startsAt: form.startsAt,
    dueDays: whole(form.dueDays),
    minConnectedHours: whole(form.minConnectedHours),
    minBillableAccounts: whole(form.minBillableAccounts),
    accountCap: form.accountCap.trim() === '' ? null : whole(form.accountCap),
    taxBps: toBps(form.tax),
    ...(confirmPastStart ? { confirmPastStart: true } : {}),
  };
}

/** Which form field a server refusal belongs to. */
export const FORM_FIELD_OF = {
  currency: 'currency', rateMinor: 'rate', startsAt: 'startsAt', dueDays: 'dueDays',
  minConnectedHours: 'minConnectedHours', minBillableAccounts: 'minBillableAccounts', accountCap: 'accountCap', taxBps: 'tax',
};

/** The error code a failed call carries, wherever the transport put it. */
export const errorCode = (err) => err?.response?.data?.error ?? err?.response?.data?.code ?? err?.error ?? err?.code ?? '';
export const errorField = (err) => err?.response?.data?.field ?? err?.field ?? '';

export const INVOICE_STATUS_VIEW = {
  open: { label: 'Open', tone: 'warning' },
  overdue: { label: 'Overdue', tone: 'danger' },
  paid: { label: 'Paid', tone: 'success' },
  void: { label: 'Void', tone: 'neutral' },
};
export const invoiceStatusOf = (invoice) => (invoice.status === 'open' && invoice.overdue ? 'overdue' : invoice.status);

export const EVENT_LABEL = {
  billing_enabled: 'Billing turned on',
  billing_updated: 'Billing settings changed',
  billing_disabled: 'Billing turned off',
  bill_to_updated: 'Billing details changed by the owner',
  invoice_issued: 'Invoice issued',
  cycle_skipped: 'Cycle skipped (nothing to bill)',
  link_created: 'Payment link created',
  link_ended: 'Payment link ended',
  invoice_paid: 'Invoice paid',
  invoice_voided: 'Invoice voided',
  due_extended: 'Due date extended',
  org_paused: 'Organization paused',
  org_unpaused: 'Organization resumed',
  payment_unexpected: 'Unexpected payment, needs review',
  ledger_mismatch: 'Connected-account records differ, needs review',
};
export const eventLabel = (type) => EVENT_LABEL[type] ?? type;
export const ACTOR_LABEL = { admin: 'Admin', owner: 'Owner', system: 'System', webhook: 'Payment provider' };

/** The pause line: who paused it decides who can resume it. */
export const pauseNote = (pausedBy) => (pausedBy === 'admin'
  ? 'Paused by an admin. Only an admin can resume it.'
  : 'Paused because an invoice is past due. It resumes when the invoice is paid, voided or given a new due date.');

/** One word per org: what it is billed (or not). The word is the server's; the label and tone live here. */
export const BILLING_VIEW = {
  complimentary: { label: 'Complimentary', tone: 'neutral' },
  billed: { label: 'Billed', tone: 'success' },
  overdue: { label: 'Overdue', tone: 'warning' },
  paused: { label: 'Paused', tone: 'danger' },
};

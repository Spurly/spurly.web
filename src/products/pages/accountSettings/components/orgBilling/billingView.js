import { formatMinor } from 'src/shared/utils/money.js';
import { settingsStrings } from '../../strings.js';

/** Pure helpers for the owner billing screen: how a stored value reads on screen and how a form value is sent back. */
const t = settingsStrings.orgBilling;

export const dayLabel = (iso) => (iso
  ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
  : '—');

/** A cycle is shown by its month: the last instant belongs to the next one, so the end is stepped back a moment. */
export const cycleLabel = (startIso, endIso) => {
  if (!startIso || !endIso) return '—';
  const first = new Date(startIso);
  const last = new Date(new Date(endIso).getTime() - 1);
  return `${dayLabel(first.toISOString())} to ${dayLabel(last.toISOString())}`;
};

export const money = (minor, currency) => formatMinor(minor, currency);

/** The words and tone of an invoice's status. `confirming` is the owner's return from the payment page. */
export function invoiceStatusView(invoice, { confirming = false } = {}) {
  if (invoice.status === 'paid') return { label: t.status.paid, tone: 'success' };
  if (invoice.status === 'void') return { label: t.status.void, tone: 'neutral' };
  if (confirming) return { label: t.status.confirming, tone: 'info' };
  if (invoice.overdue) return { label: t.status.overdue, tone: 'danger' };
  return { label: t.status.due, tone: 'warning' };
}

export const linesToText = (lines) => (Array.isArray(lines) ? lines.join('\n') : '');
export const textToLines = (text) => String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
export const emailsToText = (emails) => (Array.isArray(emails) ? emails.join(', ') : '');
export const textToEmails = (text) => String(text || '').split(/[,\n;]/).map((e) => e.trim()).filter(Boolean);

/** The form's starting values from a summary's details. */
export const formFromSummary = (summary) => ({
  name: summary?.billTo?.name ?? '',
  address: linesToText(summary?.billTo?.addressLines),
  country: summary?.billTo?.country ?? '',
  taxId: summary?.billTo?.taxId ?? '',
  emails: emailsToText(summary?.invoiceEmails),
  poNote: summary?.poNote ?? '',
});

/** The body the details endpoint takes. */
export const detailsFromForm = (form) => ({
  billTo: { name: form.name.trim(), addressLines: textToLines(form.address), country: form.country.trim().toUpperCase(), taxId: form.taxId.trim().toUpperCase() },
  invoiceEmails: textToEmails(form.emails),
  poNote: form.poNote.trim(),
});

/** Which form field a server refusal belongs to (its `field` names a path of the request). */
export const FIELD_OF = {
  'billTo.name': 'name', 'billTo.addressLines': 'address', 'billTo.country': 'country', 'billTo.taxId': 'taxId', invoiceEmails: 'emails', poNote: 'poNote',
};

/** The org a person pays for: a direct organization they own and that is active. */
export const billedOrgOf = (orgs) => orgs?.find((o) => o.kind === 'direct' && o.role === 'owner' && o.status === 'active') ?? null;

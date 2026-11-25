/**
 * What a Leads-table contact cell (Email, Phone, Website) should show, and why when it has nothing.
 *
 * Pure, so the rules are testable and the cell is just a switch on `kind`:
 *
 *   values        LinkedIn gave us at least one — show them (whatever the degree: a few 2nd/3rd-degree profiles carry a
 *                 public email, and hiding a real value would be wrong)
 *   notEnriched   the profile was never read, so we do not know yet
 *   notRead       enriched before contact details were saved; enrich again to load them (the array is absent, as
 *                 opposed to empty)
 *   notConnection email/phone, 2nd/3rd degree: LinkedIn only reveals these to connections
 *   notShared     email/phone, 1st degree: connected, but nothing on their contact info (or hidden by their settings)
 *   noneListed    website: nothing on the profile
 *
 * `field` is 'emails' | 'phones' | 'websites' — the lead's own array.
 */
export function contactState(row = {}, field) {
  const values = Array.isArray(row[field]) ? row[field].filter(Boolean) : [];
  if (values.length > 0) return { kind: 'values', values };

  if (row.enrichmentStatus !== 'enriched') return { kind: 'notEnriched' };
  if (!Array.isArray(row[field])) return { kind: 'notRead' };

  if (field === 'websites') return { kind: 'noneListed' };

  const degree = Number(row.connectionDegree);
  if (degree === 2 || degree === 3) return { kind: 'notConnection', degree };
  return { kind: 'notShared' };
}

/** Only http(s) links are ever made clickable: a profile's website is free text typed by a stranger. */
export function safeWebUrl(value) {
  const text = String(value || '').trim();
  if (!text) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

/** "example.com/path" — a URL as people read it. */
export function displayUrl(value) {
  const url = safeWebUrl(value);
  if (!url) return String(value || '');
  return url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
}

const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;
const PHONE = /^[+\d][\d\s().-]{4,}$/;
export const isEmail = (v) => EMAIL.test(String(v || '').trim());
export const isPhone = (v) => PHONE.test(String(v || '').trim());

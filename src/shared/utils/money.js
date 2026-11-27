/**
 * Format an amount in MAJOR units (2499, 24.99) for its currency.
 * ₹ amounts drop the paise (₹2,499); $ amounts keep cents ($24.99).
 * Never hardcode a currency glyph next to a number — use this.
 */
export function formatMoney(amount, currency = 'INR') {
  if (amount == null || Number.isNaN(Number(amount))) return '—';
  const code = currency || 'INR';
  const fractionDigits = code === 'INR' ? 0 : 2;
  try {
    return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(Number(amount));
  } catch {
    return `${code} ${amount}`;
  }
}

/**
 * Format an amount in MINOR units (paise, cents), as the billing API stores money. Whole-rupee amounts read as
 * formatMoney does; an amount with paise keeps them, so an invoice total is never shown rounded.
 */
export function formatMinor(minor, currency = 'INR') {
  if (minor == null || Number.isNaN(Number(minor))) return '—';
  const major = Number(minor) / 100;
  if (currency === 'INR' && Number(minor) % 100 !== 0) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(major);
  }
  return formatMoney(major, currency);
}

export default formatMoney;

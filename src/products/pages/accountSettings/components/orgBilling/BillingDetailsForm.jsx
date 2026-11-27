import { useState } from 'react';
import { Button, Input, useToast } from 'src/core/primitives';
import { SectionCard } from 'src/core/primitives/SectionCard';
import { useBillingDetailsSave } from 'src/core/org/hooks/useOrgBilling.js';
import { getApiErrorMessage } from 'src/shared/utils/apiError';
import { settingsStrings } from '../../strings.js';
import { detailsFromForm, FIELD_OF, formFromSummary, textToEmails } from './billingView.js';

const t = settingsStrings.orgBilling;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Row({ id, label, error, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[length:var(--ui-t-label)] font-medium text-[var(--ui-text-secondary)]">{label}</label>
      {children}
      {error && <p id={`${id}-error`} role="alert" className="text-[length:var(--ui-t-label)] text-[var(--ui-danger-fg)]">{error}</p>}
    </div>
  );
}

/** What can be checked before sending (the server checks the rest and says which field it did not like). */
function localErrors(form) {
  const errors = {};
  const bad = textToEmails(form.emails).find((e) => !EMAIL.test(e));
  if (bad) errors.emails = `"${bad}" is not a valid email address.`;
  if (form.country.trim() && !/^[A-Za-z]{2}$/.test(form.country.trim())) errors.country = 'Use a two-letter country code, for example IN.';
  return errors;
}

/**
 * Company, address, tax number, invoice emails and PO note. Disabled while saving. The parent gives it a `key`
 * made from the saved details, so after a save (which re-reads the summary) the form starts again from what the
 * server now holds.
 */
export function BillingDetailsForm({ orgId, summary, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => formFromSummary(summary));
  const [errors, setErrors] = useState({});
  const { save, busy, error, clearError } = useBillingDetailsSave(orgId, {
    onSaved: () => { toast.success(t.saved); onSaved?.(); },
  });

  const serverField = error?.data?.field ? FIELD_OF[error.data.field] : null;
  const shown = { ...errors, ...(serverField ? { [serverField]: error.message } : {}) };
  const generic = error && !serverField ? getApiErrorMessage(error, t.saveFailed) : '';

  const set = (key) => (e) => { setForm((prev) => ({ ...prev, [key]: e.target.value })); setErrors((prev) => ({ ...prev, [key]: undefined })); if (error) clearError(); };

  function onSubmit(e) {
    e.preventDefault();
    const found = localErrors(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    save(detailsFromForm(form));
  }

  const area = 'w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-card)] px-3 py-2 text-[length:var(--ui-t-body)] text-[var(--ui-text-primary)] focus:border-[var(--ui-accent)] focus:shadow-[var(--ui-focus-ring)] outline-none';

  return (
    <SectionCard title={t.detailsTitle}>
      <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
        <p className="text-[length:var(--ui-t-control)] text-[var(--ui-text-secondary)]">{t.detailsHelp}</p>
        <Row id="ob-name" label={t.company} error={shown.name}>
          <Input id="ob-name" fullWidth value={form.name} onChange={set('name')} disabled={busy} maxLength={200} invalid={Boolean(shown.name)} />
        </Row>
        <Row id="ob-address" label={t.address} error={shown.address}>
          <textarea id="ob-address" rows={3} className={area} value={form.address} onChange={set('address')} disabled={busy} aria-invalid={Boolean(shown.address)} />
        </Row>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Row id="ob-country" label={t.country} error={shown.country}>
            <Input id="ob-country" fullWidth value={form.country} onChange={set('country')} disabled={busy} maxLength={2} invalid={Boolean(shown.country)} />
          </Row>
          <Row id="ob-tax" label={t.taxId} error={shown.taxId}>
            <Input id="ob-tax" fullWidth value={form.taxId} onChange={set('taxId')} disabled={busy} maxLength={40} invalid={Boolean(shown.taxId)} />
          </Row>
        </div>
        <Row id="ob-emails" label={t.emails} error={shown.emails}>
          <Input id="ob-emails" fullWidth value={form.emails} onChange={set('emails')} disabled={busy} invalid={Boolean(shown.emails)} />
        </Row>
        <Row id="ob-po" label={t.poNote} error={shown.poNote}>
          <Input id="ob-po" fullWidth value={form.poNote} onChange={set('poNote')} disabled={busy} maxLength={200} invalid={Boolean(shown.poNote)} />
        </Row>
        {generic && <p role="alert" className="text-[length:var(--ui-t-label)] text-[var(--ui-danger-fg)]">{generic}</p>}
        <div className="flex justify-end">
          <Button type="submit" variant="primary" loading={busy}>{busy ? t.saving : t.saveDetails}</Button>
        </div>
      </form>
    </SectionCard>
  );
}

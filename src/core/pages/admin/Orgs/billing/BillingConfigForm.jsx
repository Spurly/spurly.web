import { useState } from 'react';
import { Button, Field } from 'src/core/primitives';
import { Dropdown } from 'src/core/primitives/Dropdown';
import { CURRENCY_OPTIONS, formFromConfig, validateForm } from './billingAdminView.js';

/**
 * Mount it with a `key` that changes when the saved settings do, so it re-reads them.
 * The org's billing settings: the same form turns billing on and saves changes. Money is typed in whole
 * currency (12.50) and sent in minor units by the section. Server refusals arrive as `serverErrors`
 * ({ field: copy }) and show under the field they belong to.
 */
export function BillingConfigForm({ config, enabling, busy, serverErrors, onSubmit }) {
  const [form, setForm] = useState(() => formFromConfig(config));
  const [touched, setTouched] = useState(false);

  const problems = touched ? validateForm(form) : {};
  const error = (field) => problems[field] || serverErrors?.[field] || '';
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  function handleSubmit(event) {
    event.preventDefault();
    setTouched(true);
    if (Object.keys(validateForm(form)).length) return;
    onSubmit(form);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 rounded-[var(--ui-radius-md)] border border-[var(--ui-border-hairline)] p-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-[length:var(--ui-t-body)] font-medium text-[var(--ui-text-primary)]">Currency</span>
          <Dropdown
            id="org-billing-currency"
            ariaLabel="Currency"
            variant="dashboard"
            value={form.currency}
            onChange={(value) => setForm((current) => ({ ...current, currency: value }))}
            options={CURRENCY_OPTIONS}
          />
          {error('currency') && <p className="text-[length:var(--ui-t-label)] text-[var(--ui-danger-fg)]">{error('currency')}</p>}
        </div>
        <Field label="Rate per connected account, per month" aria-label="Rate per connected account, per month" inputMode="decimal" value={form.rate} onChange={set('rate')} error={error('rate')} placeholder="1500" />
        <Field label="Billing starts on" aria-label="Billing starts on" type="date" value={form.startsAt} onChange={set('startsAt')} error={error('startsAt')} />
        <Field label="Days to pay an invoice" aria-label="Days to pay an invoice" inputMode="numeric" value={form.dueDays} onChange={set('dueDays')} error={error('dueDays')} />
        <Field label="Minimum connected hours to count" aria-label="Minimum connected hours to count" inputMode="numeric" value={form.minConnectedHours} onChange={set('minConnectedHours')} error={error('minConnectedHours')} />
        <Field label="Minimum billed accounts" aria-label="Minimum billed accounts" inputMode="numeric" value={form.minBillableAccounts} onChange={set('minBillableAccounts')} error={error('minBillableAccounts')} />
        <Field label="Account cap (blank for none)" aria-label="Account cap (blank for none)" inputMode="numeric" value={form.accountCap} onChange={set('accountCap')} error={error('accountCap')} />
        <Field label="Tax, percent" aria-label="Tax, percent" inputMode="decimal" value={form.tax} onChange={set('tax')} error={error('tax')} />
      </div>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" size="sm" loading={busy}>
          {enabling ? 'Turn billing on' : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}


import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, EmptyState, LinkButton, StatTile } from 'src/core/primitives';
import { SectionCard } from 'src/core/primitives/SectionCard';
import { useBillingInvoices } from 'src/core/org/hooks/useOrgBilling.js';
import { usePaymentConfirmation } from 'src/core/org/hooks/usePaymentConfirmation.js';
import { ORG_BILLING_PAID_PARAM, ORG_BILLING_STATES } from 'src/core/org/constants/constants.js';
import { getApiErrorMessage } from 'src/shared/utils/apiError';
import { settingsStrings } from '../../strings.js';
import { BillingDetailsForm } from './BillingDetailsForm.jsx';
import { InvoicesTable } from './InvoicesTable.jsx';
import { cycleLabel, dayLabel, money } from './billingView.js';

const t = settingsStrings.orgBilling;
const note = 'rounded-[var(--ui-radius-sm)] px-3 py-2 text-[length:var(--ui-t-label)]';

/** The org's plan, in the rate and the way it is charged. */
function PlanCard({ summary }) {
  return (
    <SectionCard title={t.planTitle} tone="accent" spine>
      <p className="text-[length:var(--ui-t-heading)] font-semibold tracking-[var(--ui-track-tight)] text-[var(--ui-text-primary)]">
        {t.planLine(money(summary.rateMinor, summary.currency), dayLabel(summary.startsAt))}
      </p>
      <p className="mt-1 text-[length:var(--ui-t-control)] text-[var(--ui-text-secondary)]">{t.planNote(summary.dueDays ?? 7)}</p>
    </SectionCard>
  );
}

/** The running month: most accounts so far, how many are connected now, and what the invoice would be. */
function CycleCard({ summary }) {
  if (!summary.cycle) return null;
  return (
    <SectionCard title={t.cycleTitle}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <StatTile size="sm" label={t.cycleAccounts} value={summary.peakSoFar} countUp={false} caption={cycleLabel(summary.cycle.start, summary.cycle.end)} />
        <StatTile size="sm" label={t.cycleLive} value={summary.liveAccounts} countUp={false} />
        <StatTile size="sm" label={t.cycleEstimate} value={money(summary.estimate?.totalMinor ?? 0, summary.currency)} countUp={false} caption={t.cycleEstimateHint} />
      </div>
      {summary.accountCap ? <p className="mt-3 text-[length:var(--ui-t-label)] text-[var(--ui-text-tertiary)]">{t.cycleCap(summary.accountCap)}</p> : null}
    </SectionCard>
  );
}

/** What is owed and, when the org is paused, what that means. Each open invoice has its own Pay now. */
function DueCard({ summary, confirmation }) {
  const paused = summary.state === ORG_BILLING_STATES.PAUSED;
  const adminPause = paused && summary.pauseReason === 'admin';
  const due = summary.dueInvoices ?? [];
  if (!paused && !due.length && confirmation === 'idle') return null;
  return (
    <SectionCard title={paused ? t.pausedTitle : t.dueTitle} tone="accent" spine>
      <div className="flex flex-col gap-3">
        {paused && <p role="alert" className={`${note} bg-[var(--ui-warning-tint)] text-[var(--ui-warning-fg)]`}>{adminPause ? t.pausedByAdmin : t.pausedBody}</p>}
        {confirmation === 'confirming' && <p role="status" className={`${note} bg-[var(--ui-info-tint)] text-[var(--ui-info-fg)]`}>{t.confirming}</p>}
        {confirmation === 'confirmed' && <p role="status" className={`${note} bg-[var(--ui-success-tint)] text-[var(--ui-success-fg)]`}>{t.confirmed}</p>}
        {confirmation === 'timeout' && <p role="status" className={`${note} bg-[var(--ui-warning-tint)] text-[var(--ui-warning-fg)]`}>{t.confirmTimeout}</p>}
        {due.map((inv) => (
          <div key={inv.id} className="flex flex-wrap items-center gap-3">
            <p className="min-w-0 flex-1 text-[length:var(--ui-t-control)] text-[var(--ui-text-secondary)]">
              {inv.overdue ? t.overdueOne(inv.number, money(inv.totalMinor, inv.currency)) : t.dueOne(inv.number, money(inv.totalMinor, inv.currency), dayLabel(inv.dueAt))}
            </p>
            <LinkButton variant="primary" external href={inv.paymentLinkUrl} disabled={!inv.paymentLinkUrl} title={inv.paymentLinkUrl ? undefined : t.paymentUnavailable}>{t.payNow}</LinkButton>
          </div>
        ))}
        {!paused && confirmation === 'confirmed' && <p className="text-[length:var(--ui-t-label)] text-[var(--ui-text-tertiary)]">{t.resumeHint}</p>}
      </div>
    </SectionCard>
  );
}

/**
 * Settings -> Billing for the OWNER of a billed organization. The solo subscription card is not shown here.
 * `summaryState` is the result of `useBillingSummary` (the entry point already read it to choose this screen).
 * Loading, error and empty are all handled; nothing here names the payment provider.
 */
export function OrgBillingTab({ orgId, summaryState }) {
  const [params] = useSearchParams();
  const paidId = params.get(ORG_BILLING_PAID_PARAM) || '';
  const { status, data: summary, error, reload } = summaryState;
  const invoices = useBillingInvoices(orgId, { enabled: status !== 'idle' && Boolean(summary) });

  const refresh = useCallback(() => { reload(); invoices.reload(); }, [reload, invoices]);
  const stillOpen = Boolean(summary?.dueInvoices?.some((i) => i.id === paidId));
  const confirmation = usePaymentConfirmation({ invoiceId: paidId, loaded: Boolean(summary), stillOpen, onPoll: refresh });

  if (!summary && status === 'error') {
    return (
      <SectionCard title={t.planTitle}>
        <EmptyState compact title={t.loadErrorTitle} hint={getApiErrorMessage(error, t.loadErrorTitle)} />
        <div className="flex justify-center pb-2"><Button size="sm" onClick={reload}>{t.retry}</Button></div>
      </SectionCard>
    );
  }
  if (!summary) return <p className="text-[var(--ui-text-secondary)]">{t.loading}</p>;

  return (
    <>
      <PlanCard summary={summary} />
      <DueCard summary={summary} confirmation={confirmation} />
      <CycleCard summary={summary} />
      <InvoicesTable orgId={orgId} status={invoices.status} items={invoices.items} onRetry={invoices.reload} confirmingId={confirmation === 'confirming' ? paidId : ''} />
      <BillingDetailsForm key={JSON.stringify([summary.billTo, summary.invoiceEmails, summary.poNote])} orgId={orgId} summary={summary} onSaved={reload} />
    </>
  );
}

export default OrgBillingTab;

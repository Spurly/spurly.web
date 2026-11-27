import { Badge, Button } from 'src/core/primitives';
import { useAdminOrgBilling, DIALOGS } from './useAdminOrgBilling.js';
import { BillingConfigForm } from './BillingConfigForm.jsx';
import { BillingActionDialog } from './BillingActionDialog.jsx';
import { AdminInvoiceList } from './AdminInvoiceList.jsx';
import { BillingEventLog } from './BillingEventLog.jsx';
import { dayLabel, money, pauseNote } from './billingAdminView.js';

function Sub({ title, children }) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-[length:var(--ui-t-body)] font-medium text-[var(--ui-text-secondary)]">{title}</h4>
      {children}
    </div>
  );
}

function Fact({ label, value }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-[length:var(--ui-t-meta)] font-medium uppercase tracking-wider text-[var(--ui-text-secondary)]">{label}</span>
      <span className="truncate text-[length:var(--ui-t-body)] tabular-nums text-[var(--ui-text-primary)]">{value}</span>
    </div>
  );
}

/** What each dialog asks and how it words the action; the section only picks one. */
const DIALOG_COPY = {
  [DIALOGS.MARK_PAID]: {
    title: 'Mark this invoice paid',
    description: 'Use this for a payment received outside the payment link, such as a bank transfer. The live payment link is cancelled first.',
    label: 'Payment reference', placeholder: 'Bank transfer reference', submitLabel: 'Mark paid',
  },
  [DIALOGS.VOID]: {
    title: 'Void this invoice',
    description: "A void invoice is never charged and never pauses the organization. Its payment link is cancelled. This can't be undone.",
    label: 'Reason', placeholder: 'Why it is being voided', submitLabel: 'Void invoice', tone: 'danger',
  },
  [DIALOGS.EXTEND]: {
    title: 'Extend the due date',
    description: 'Pick a later date, up to 90 days from today. The invoice stays open.',
    label: 'New due date', type: 'date', submitLabel: 'Extend',
  },
  [DIALOGS.PAUSE]: {
    title: 'Pause this organization',
    description: 'Campaigns and sequences stop, and nothing new can be sent. LinkedIn accounts stay connected. Only an admin can resume it.',
    label: 'Note (optional)', placeholder: 'Why it is being paused', submitLabel: 'Pause', tone: 'danger', required: false,
  },
  [DIALOGS.UNPAUSE]: {
    title: 'Resume this organization',
    description: 'An invoice is past due, so give it a new due date or it will be paused again at the next check.',
    label: 'New due date', type: 'date', submitLabel: 'Resume',
  },
};

const tomorrow = () => new Date(Date.now() + 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/**
 * The Billing part of the admin org drawer, for direct organizations only: turn post-paid billing on, change it,
 * see invoices and act on them, pause or resume by hand, and read the audit log. Partner organizations are billed
 * through the partner, so for them this renders one line.
 */
export function OrgBillingSection({ orgId, onChanged }) {
  const b = useAdminOrgBilling({ orgId, enabled: true, onChanged });
  const { overview } = b;

  if (b.overviewError) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p role="alert" className="text-[var(--ui-danger-fg)]">{b.overviewError}</p>
        <Button size="sm" variant="secondary" onClick={b.retry}>Try again</Button>
      </div>
    );
  }
  if (!overview) return <p className="text-[var(--ui-text-secondary)]">Loading billing…</p>;
  if (overview.eligible === false) return <p className="text-[var(--ui-text-secondary)]">{overview.reason || 'This organization is billed through its partner.'}</p>;

  const billed = Boolean(overview.config);
  const summary = overview.summary;
  const paused = summary?.state === 'paused';
  const overdueCount = overview.attention?.overdueInvoices ?? 0;
  const copy = b.dialog ? DIALOG_COPY[b.dialog.kind] : null;

  return (
    <div className="flex flex-col gap-4">
      {!billed && (
        <p className="text-[var(--ui-text-secondary)]">
          Complimentary: no invoices, nothing to pay.
          {overview.previouslyBilled && ' Billing was on before; invoices already issued are kept.'}
        </p>
      )}

      {billed && (
        <>
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <Badge size="sm" tone={paused ? 'danger' : 'success'}>{paused ? 'Paused' : 'Billed'}</Badge>
              {overview.attention?.flaggedInvoices > 0 && <Badge size="sm" tone="warning">{overview.attention.flaggedInvoices} to review</Badge>}
            </span>
            <span className="flex gap-2">
              {paused ? (
                <Button size="sm" variant="primary" loading={b.busy === DIALOGS.UNPAUSE} onClick={() => (overdueCount > 0 ? b.openDialog(DIALOGS.UNPAUSE) : b.unpauseNow())}>Resume</Button>
              ) : (
                <Button size="sm" variant="secondary" onClick={() => b.openDialog(DIALOGS.PAUSE)}>Pause</Button>
              )}
              <Button size="sm" variant="secondary" loading={b.busy === 'off'} onClick={b.turnOff}>Turn billing off</Button>
            </span>
          </div>
          {paused && <p className="text-[length:var(--ui-t-meta)] text-[var(--ui-text-secondary)]">{pauseNote(overview.pausedBy)}</p>}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Fact label="Rate" value={money(overview.config.rateMinor, overview.config.currency)} />
            <Fact label="Connected now" value={summary?.liveAccounts ?? 0} />
            <Fact label="Peak this month" value={summary?.peakSoFar ?? 0} />
            <Fact label="Estimate so far" value={summary?.estimate ? money(summary.estimate.totalMinor, overview.config.currency) : '—'} />
            <Fact label="Starts" value={dayLabel(overview.config.startsAt)} />
            <Fact label="Next invoice" value={dayLabel(summary?.nextInvoiceAt)} />
          </div>
        </>
      )}

      <Sub title={billed ? 'Settings' : 'Turn billing on'}>
        <BillingConfigForm
          key={JSON.stringify(overview.config ?? null)}
          config={overview.config}
          enabling={!billed}
          busy={b.busy === 'config'}
          serverErrors={b.formErrors}
          onSubmit={(form) => b.submitConfig(form, !billed)}
        />
      </Sub>

      {billed && (
        <>
          <Sub title="Invoices">
            <AdminInvoiceList
              invoices={b.invoices.items}
              total={b.invoices.total}
              loading={b.invoices.loading}
              error={b.invoices.error}
              busyId={b.busy}
              onMarkPaid={(invoice) => b.openDialog(DIALOGS.MARK_PAID, invoice)}
              onVoid={(invoice) => b.openDialog(DIALOGS.VOID, invoice)}
              onExtend={(invoice) => b.openDialog(DIALOGS.EXTEND, invoice)}
              onMore={b.moreInvoices}
            />
          </Sub>
        </>
      )}

      {(billed || overview.previouslyBilled) && (
        <Sub title="Billing log">
          <BillingEventLog events={b.events.items} total={b.events.total} loading={b.events.loading} error={b.events.error} onMore={b.moreEvents} />
        </Sub>
      )}

      <BillingActionDialog
        key={b.dialog ? `${b.dialog.kind}-${b.dialog.invoice?.id ?? ''}` : 'closed'}
        open={Boolean(copy)}
        {...(copy ?? {})}
        minDate={copy?.type === 'date' ? tomorrow() : ''}
        busy={Boolean(b.dialog) && b.busy === (b.dialog.invoice?.id || b.dialog.kind)}
        error={b.dialogError}
        onSubmit={b.submitDialog}
        onClose={b.closeDialog}
      />
    </div>
  );
}

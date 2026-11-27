import { Badge, Button } from 'src/core/primitives';
import { INVOICE_STATUS_VIEW, dayLabel, invoiceStatusOf, money } from './billingAdminView.js';

/** One invoice: what it says, where it stands, and the three things an admin can do to an open one. */
function InvoiceRow({ invoice, busyId, onMarkPaid, onVoid, onExtend }) {
  const view = INVOICE_STATUS_VIEW[invoiceStatusOf(invoice)] ?? INVOICE_STATUS_VIEW.open;
  const open = invoice.status === 'open';
  const busy = busyId === invoice.id;
  return (
    <li className="flex flex-col gap-2 px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-[var(--ui-text-primary)]">{invoice.number}</span>
          <span className="truncate text-[length:var(--ui-t-meta)] text-[var(--ui-text-secondary)]">
            {dayLabel(invoice.periodStart)} to {dayLabel(new Date(new Date(invoice.periodEnd).getTime() - 1).toISOString())}
            {' · '}{invoice.billableAccounts} account{invoice.billableAccounts === 1 ? '' : 's'}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="font-medium tabular-nums text-[var(--ui-text-primary)]">{money(invoice.totalMinor, invoice.currency)}</span>
          <Badge size="sm" tone={view.tone}>{view.label}</Badge>
        </span>
      </div>
      <div className="text-[length:var(--ui-t-meta)] text-[var(--ui-text-secondary)]">
        {open && `Due ${dayLabel(invoice.dueAt)}`}
        {invoice.status === 'paid' && `Paid ${dayLabel(invoice.payment?.paidAt)}${invoice.payment?.source === 'admin' ? ` by an admin${invoice.payment.reference ? ` (${invoice.payment.reference})` : ''}` : ''}`}
        {invoice.status === 'void' && `Voided ${dayLabel(invoice.voidedAt)}${invoice.voidReason ? `: ${invoice.voidReason}` : ''}`}
      </div>
      {invoice.flags?.length > 0 && (
        <p role="note" className="rounded-[var(--ui-radius-sm)] bg-[var(--ui-warning-tint)] px-2 py-1 text-[length:var(--ui-t-meta)] text-[var(--ui-text-primary)]">
          Needs review: {invoice.flags.map((f) => f.detail || f.kind.replace(/_/g, ' ')).join('; ')}
        </p>
      )}
      {open && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => onMarkPaid(invoice)}>Mark paid</Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => onExtend(invoice)}>Extend due date</Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => onVoid(invoice)}>Void</Button>
        </div>
      )}
    </li>
  );
}

export function AdminInvoiceList({ invoices, loading, error, total, busyId, onMarkPaid, onVoid, onExtend, onMore }) {
  if (error) return <p role="alert" className="text-[var(--ui-danger-fg)]">{error}</p>;
  if (loading && !invoices.length) return <p className="text-[var(--ui-text-secondary)]">Loading invoices…</p>;
  if (!invoices.length) return <p className="text-[var(--ui-text-secondary)]">No invoices yet. The first one is issued after the first billing month ends.</p>;
  return (
    <>
      <ul className="flex flex-col divide-y divide-[var(--ui-border-hairline)] rounded-[var(--ui-radius-md)] border border-[var(--ui-border-hairline)]">
        {invoices.map((invoice) => (
          <InvoiceRow key={invoice.id} invoice={invoice} busyId={busyId} onMarkPaid={onMarkPaid} onVoid={onVoid} onExtend={onExtend} />
        ))}
      </ul>
      {invoices.length < total && (
        <Button size="sm" variant="secondary" loading={loading} onClick={onMore}>Show more invoices</Button>
      )}
    </>
  );
}

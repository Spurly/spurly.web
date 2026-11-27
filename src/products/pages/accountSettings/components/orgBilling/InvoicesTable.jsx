import { useEffect } from 'react';
import { Badge, Button, EmptyState, LinkButton, useToast } from 'src/core/primitives';
import { SectionCard } from 'src/core/primitives/SectionCard';
import { useInvoiceDocument } from 'src/core/org/hooks/useOrgBilling.js';
import { getApiErrorMessage } from 'src/shared/utils/apiError';
import { settingsStrings } from '../../strings.js';
import { dayLabel, cycleLabel, invoiceStatusView, money } from './billingView.js';

const t = settingsStrings.orgBilling;
const th = 'px-4 py-2 text-left text-[length:var(--ui-t-meta)] font-medium tracking-wider text-[var(--ui-text-secondary)]';
const td = 'px-4 py-3 text-[length:var(--ui-t-body)] text-[var(--ui-text-secondary)] tabular-nums';

/**
 * Every invoice, newest first. `status` is the list's own state ('loading' | 'ready' | 'error').
 * Pay now is a plain link (opened in a new tab): only an open invoice carries one.
 */
export function InvoicesTable({ orgId, status, items, onRetry, confirmingId }) {
  const { open, busyId, error, clearError } = useInvoiceDocument(orgId);
  const toast = useToast();
  useEffect(() => {
    if (!error) return;
    toast.error(getApiErrorMessage(error, t.popupBlocked));
    clearError();
  }, [error]); // eslint-disable-line react-hooks/exhaustive-deps

  let body;
  if (status === 'loading') {
    body = <p className="px-4 py-6 text-[length:var(--ui-t-label)] text-[var(--ui-text-tertiary)]">{t.loading}</p>;
  } else if (status === 'error') {
    body = (
      <div>
        <EmptyState compact title={t.invoicesErrorTitle} hint={t.invoicesErrorHint} />
        <div className="flex justify-center pb-4"><Button size="sm" onClick={onRetry}>{t.retry}</Button></div>
      </div>
    );
  } else if (!items.length) {
    body = <EmptyState compact title={t.invoicesEmptyTitle} hint={t.invoicesEmptyHint} />;
  } else {
    body = (
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-[var(--ui-border-hairline)]">
              <th className={th}>{t.columns.date}</th>
              <th className={th}>{t.columns.number}</th>
              <th className={th}>{t.columns.period}</th>
              <th className={th}>{t.columns.status}</th>
              <th className={th}>{t.columns.due}</th>
              <th className={`${th} text-right`}>{t.columns.amount}</th>
              <th className={th} aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {items.map((inv) => {
              const view = invoiceStatusView(inv, { confirming: confirmingId === inv.id });
              return (
                <tr key={inv.id} className="border-b border-[var(--ui-border-hairline)] last:border-0">
                  <td className={td}>{dayLabel(inv.issuedAt)}</td>
                  <td className={`${td} text-[var(--ui-text-primary)]`}>{inv.number}</td>
                  <td className={td}>{cycleLabel(inv.periodStart, inv.periodEnd)}</td>
                  <td className={td}><Badge size="sm" tone={view.tone}>{view.label}</Badge></td>
                  <td className={td}>{inv.status === 'open' ? dayLabel(inv.dueAt) : inv.status === 'paid' ? dayLabel(inv.paidAt) : '—'}</td>
                  <td className={`${td} text-right font-medium text-[var(--ui-text-primary)]`}>{money(inv.totalMinor, inv.currency)}</td>
                  <td className={`${td} whitespace-nowrap`}>
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="ghost" loading={busyId === inv.id} onClick={() => open(inv.id)}>{t.view}</Button>
                      {inv.status === 'open' && (
                        <LinkButton size="sm" variant="primary" external href={inv.paymentLinkUrl} disabled={!inv.paymentLinkUrl} title={inv.paymentLinkUrl ? undefined : t.paymentUnavailable}>
                          {t.payNow}
                        </LinkButton>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }
  return <SectionCard title={t.invoicesTitle} noPadding>{body}</SectionCard>;
}

import { Info, RefreshCw } from 'lucide-react';
import { Button, HoverCard } from 'src/core/primitives';
import { useLeadActions } from 'src/products/leads/LeadActionsContext.js';
import { emptyReason } from 'src/products/leads/emptyState.js';

/** The chip + hover explanation shown wherever a Leads cell has nothing to show. One component, so every column explains itself the same way. */
const CHIP = {
  neutral: 'border-[var(--ui-border)] bg-[var(--ui-surface-sunken)] text-[var(--ui-text-secondary)] hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-fg)]',
  danger: 'border-[var(--ui-danger-border)] bg-[var(--ui-danger-tint)] text-[var(--ui-danger-fg)] hover:border-[var(--ui-danger)]',
  warning: 'border-[var(--ui-warning-border)] bg-[var(--ui-warning-tint)] text-[var(--ui-warning-fg)] hover:border-[var(--ui-warning)]',
};

export function WhyChip({ reason, row }) {
  const { reEnrich, isReEnriching } = useLeadActions();
  const canAct = Boolean(reason.action && reEnrich && row?._id);
  return (
    <HoverCard
      title={reason.title}
      tone={reason.tone === 'warning' || reason.tone === 'danger' ? 'warning' : 'accent'}
      width={340}
      renderTrigger={({ triggerProps }) => (
        <button
          type="button"
          {...triggerProps}
          className={`inline-flex items-center gap-1 h-6 pl-2 pr-1.5 rounded-[var(--ui-radius-pill)] border text-[length:var(--ui-t-label)] focus:outline-none focus-visible:border-[var(--ui-accent)] transition-colors duration-[140ms] ${CHIP[reason.tone]}`}
        >
          <span className="truncate">{reason.chip}</span>
          <Info size={13} strokeWidth={2} aria-hidden="true" className="shrink-0" />
        </button>
      )}
    >
      <div className="p-3.5 flex flex-col gap-3 text-[length:var(--ui-t-label)] leading-relaxed text-[var(--ui-text-secondary)]">
        <p>{reason.body}</p>
        {reason.steps && (
          <ol className="flex flex-col gap-2">
            {reason.steps.map((step, i) => (
              <li key={step} className="flex items-start gap-2.5">
                <span
                  className="shrink-0 mt-px inline-flex items-center justify-center w-5 h-5 rounded-full text-[length:var(--ui-t-meta)] tabular-nums bg-[var(--ui-accent-tint)] text-[var(--ui-accent-fg)]"
                  style={{ fontFamily: 'var(--ui-font-mono)' }}
                >
                  {i + 1}
                </span>
                <span className="text-[var(--ui-text-primary)]">{step}</span>
              </li>
            ))}
          </ol>
        )}
        {reason.note && <p className="text-[length:var(--ui-t-meta)] text-[var(--ui-text-tertiary)]">{reason.note}</p>}
        {canAct && (
          <div className="flex flex-col gap-1.5 pt-0.5">
            <Button
              size="sm"
              variant="primary"
              leadingIcon={<RefreshCw size={13} strokeWidth={2} />}
              loading={isReEnriching(row._id)}
              onClick={(e) => { e.stopPropagation(); reEnrich(row); }}
            >
              {reason.action}
            </Button>
            <span className="text-[length:var(--ui-t-meta)] text-[var(--ui-text-tertiary)]">Uses one LinkedIn lookup from your daily allowance.</span>
          </div>
        )}
      </div>
    </HoverCard>
  );
}

/** A column's empty cell: works out the one right reason for this row and field, then renders it. */
export function EmptyCell({ row, field }) {
  return <WhyChip row={row} reason={emptyReason(row, field)} />;
}

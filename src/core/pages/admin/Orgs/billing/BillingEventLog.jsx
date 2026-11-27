import { Button } from 'src/core/primitives';
import { ACTOR_LABEL, dateTimeLabel, eventLabel } from './billingAdminView.js';

/** The append-only record of everything that happened to this org's billing. */
export function BillingEventLog({ events, total, loading, error, onMore }) {
  if (error) return <p role="alert" className="text-[var(--ui-danger-fg)]">{error}</p>;
  if (loading && !events.length) return <p className="text-[var(--ui-text-secondary)]">Loading the log…</p>;
  if (!events.length) return <p className="text-[var(--ui-text-secondary)]">Nothing has happened to this organization's billing yet.</p>;
  return (
    <>
      <ul className="flex flex-col divide-y divide-[var(--ui-border-hairline)] rounded-[var(--ui-radius-md)] border border-[var(--ui-border-hairline)]">
        {events.map((e) => (
          <li key={e.id} className="flex flex-col gap-0.5 px-3 py-2">
            <span className="flex items-center justify-between gap-3">
              <span className="font-medium text-[var(--ui-text-primary)]">{eventLabel(e.type)}</span>
              <span className="shrink-0 text-[length:var(--ui-t-meta)] tabular-nums text-[var(--ui-text-secondary)]">{dateTimeLabel(e.at)}</span>
            </span>
            <span className="text-[length:var(--ui-t-meta)] text-[var(--ui-text-secondary)]">
              {ACTOR_LABEL[e.actorKind] ?? e.actorKind}{e.note ? ` · ${e.note}` : ''}
            </span>
          </li>
        ))}
      </ul>
      {events.length < total && <Button size="sm" variant="secondary" loading={loading} onClick={onMore}>Show older</Button>}
    </>
  );
}

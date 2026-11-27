import { useOrgPause } from '../hooks/useOrgPause.js';
import { ORG_PAUSE_COPY } from '../constants/constants.js';

/**
 * Shown on the campaigns and sequences lists once an organization is paid up again: items paused for the unpaid
 * invoice stay paused (nothing restarts on its own), so the owner is told to press Start. `items` is the list on
 * screen; the note appears only when one of them was paused for billing and the organization is no longer paused.
 */
export function ResumeAfterPaymentNote({ items }) {
  const { billed, paused } = useOrgPause();
  const waiting = billed && !paused && (items || []).some((i) => i.status === 'paused' && i.pausedReason === 'billing');
  if (!waiting) return null;
  return (
    <p role="status" data-testid="resume-after-payment" className="rounded-[var(--ui-radius-sm)] bg-[var(--ui-info-tint)] px-3 py-2 text-[length:var(--ui-t-label)] text-[var(--ui-info-fg)]">
      <span className="font-medium">{ORG_PAUSE_COPY.resumeTitle}.</span> {ORG_PAUSE_COPY.resumeBody}
    </p>
  );
}

export default ResumeAfterPaymentNote;

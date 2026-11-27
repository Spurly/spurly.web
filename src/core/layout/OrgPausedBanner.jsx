import { useNavigate } from 'react-router-dom';
import { Pause } from 'lucide-react';
import { Button } from 'src/core/primitives';
import { useOrgPause } from 'src/core/org/hooks/useOrgPause.js';
import { ORG_BILLING_PATH, ORG_PAUSE_COPY } from 'src/core/org/constants/constants.js';

/**
 * "Your organization is paused", on every dashboard page, for EVERY member of a billed organization whose invoice
 * is overdue. The owner gets the way to pay; a member is told to ask the owner; a pause set by Spurly says to
 * contact support. Renders nothing for anyone else, so callers need no status logic (like TrialBanner).
 */
export function OrgPausedBanner() {
  const { paused, canPay, pausedBy } = useOrgPause();
  const navigate = useNavigate();
  if (!paused) return null;
  const byAdmin = pausedBy === 'admin';
  const body = byAdmin ? ORG_PAUSE_COPY.byAdmin : canPay ? ORG_PAUSE_COPY.owner : ORG_PAUSE_COPY.member;
  return (
    <div
      role="alert"
      data-testid="org-paused-banner"
      className="shrink-0 mx-[var(--ui-shell-x)] mt-4 flex items-center gap-3 rounded-[var(--ui-radius-md)] px-3.5 py-2.5"
      style={{ background: 'var(--ui-warning-tint)' }}
    >
      <Pause size={16} className="shrink-0 text-[var(--ui-warning-fg)]" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-[length:var(--ui-t-body)] text-[var(--ui-text-secondary)]">
        <span className="font-medium text-[var(--ui-text-primary)]">{ORG_PAUSE_COPY.title}.</span> {body}
      </div>
      {canPay && !byAdmin && <Button size="sm" variant="primary" onClick={() => navigate(ORG_BILLING_PATH)}>{ORG_PAUSE_COPY.openBilling}</Button>}
    </div>
  );
}

export default OrgPausedBanner;

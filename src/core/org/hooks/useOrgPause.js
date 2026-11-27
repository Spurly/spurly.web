import { useOrgState } from './useOrgState.js';
import { ORG_PAUSE_COPY } from '../constants/constants.js';

/**
 * Is the member's organization paused for billing, and what should a blocked control say?
 * `reason` is the words for a disabled control's tooltip ('' when nothing is blocked), so a control can write
 * `disabled={busy || Boolean(reason)} title={reason || undefined}`. The server refuses these actions anyway;
 * this only stops the click that would be refused and says why.
 */
export function useOrgPause() {
  const { billing } = useOrgState();
  const paused = Boolean(billing?.paused);
  let reason = '';
  if (paused) reason = billing.pausedBy === 'admin' ? ORG_PAUSE_COPY.tip.byAdmin : billing.canPay ? ORG_PAUSE_COPY.tip.owner : ORG_PAUSE_COPY.tip.member;
  return { paused, billed: Boolean(billing?.billed), canPay: Boolean(billing?.canPay), pausedBy: billing?.pausedBy ?? null, reason };
}

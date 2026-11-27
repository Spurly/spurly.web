import { useNavigate } from 'react-router-dom';
import { Button, StatTile } from 'src/core/primitives';
import { useBillingSummary } from 'src/core/org/hooks/useOrgBilling.js';
import { ORG_BILLING_MODES, ORG_BILLING_PATH } from 'src/core/org/constants/constants.js';
import { settingsStrings } from '../../strings.js';
import { money } from './billingView.js';

const t = settingsStrings.orgBilling;

/**
 * "This month" on Settings -> Organization, for the owner of a billed organization only. It is a hint, never a
 * gate: while loading, on a failed read, or for a complimentary org it shows nothing, so the page is exactly what
 * it was. Everything else about billing lives on the Billing tab, one click away.
 */
export function CycleTile({ orgId }) {
  const { data } = useBillingSummary(orgId);
  const navigate = useNavigate();
  if (!data || data.mode !== ORG_BILLING_MODES.POSTPAID || !data.cycle) return null;
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-3">
      <StatTile
        size="sm"
        label={t.cycleThisMonth}
        value={money(data.estimate?.totalMinor ?? 0, data.currency)}
        countUp={false}
        caption={t.cycleTileCaption(data.peakSoFar)}
      />
      <Button size="sm" variant="secondary" onClick={() => navigate(ORG_BILLING_PATH)}>{t.seeBilling}</Button>
    </div>
  );
}

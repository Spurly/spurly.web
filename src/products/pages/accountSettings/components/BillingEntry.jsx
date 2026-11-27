import { useOrgState } from 'src/core/org/hooks/useOrgState.js';
import { useOrganizations } from 'src/core/org/hooks/useOrganization.js';
import { useBillingSummary } from 'src/core/org/hooks/useOrgBilling.js';
import { ORG_BILLING_MODES } from 'src/core/org/constants/constants.js';
import { getApiErrorMessage } from 'src/shared/utils/apiError';
import { BillingTab } from './BillingTab.jsx';
import { OrgBillingTab } from './orgBilling/OrgBillingTab.jsx';
import { billedOrgOf } from './orgBilling/billingView.js';
import { settingsStrings } from '../strings.js';

const t = settingsStrings.orgBilling;

/** An org member who owns a direct org: read its billing once, then choose the screen. */
function OwnerBilling() {
  const { orgs, error } = useOrganizations();
  const owned = billedOrgOf(orgs);
  const summary = useBillingSummary(owned?.id ?? '');

  if (error) return <p role="alert" className="text-[var(--ui-danger-fg)]">{getApiErrorMessage(error, t.loadErrorTitle)}</p>;
  if (!orgs || (owned && summary.status === 'loading')) return <p className="text-[var(--ui-text-secondary)]">{t.loading}</p>;
  if (!owned) return <BillingTab />;
  // A failed read must not quietly fall back to the solo card: the owner is shown the error and a retry.
  if (summary.status === 'error' || summary.data?.mode === ORG_BILLING_MODES.POSTPAID) return <OrgBillingTab orgId={owned.id} summaryState={summary} />;
  return <BillingTab />; // complimentary: exactly what it was
}

/**
 * Settings -> Billing. A solo user (not an org member) gets today's screen with no extra request. The owner of a
 * billed organization gets the organization's billing; a complimentary org, or a plain member, keeps today's text.
 */
export function BillingEntry() {
  const { isMember, loaded } = useOrgState();
  // Until the server has said whether this is an org member, show neither screen: a member must not see the solo card flash by.
  if (!loaded) return <p className="text-[var(--ui-text-secondary)]">{t.loading}</p>;
  return isMember ? <OwnerBilling /> : <BillingTab />;
}

export default BillingEntry;

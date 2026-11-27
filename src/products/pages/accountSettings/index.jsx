import { useSearchParams } from 'react-router-dom';
import { useAuth } from 'src/core/auth/hooks/useAuth';
import { SettingsFrame, SETTINGS_TABS } from './components/SettingsFrame.jsx';
import { MANAGED_HIDDEN_TABS } from 'src/products/accountSettings/constants/constants.js';
import { ProfileTab } from './components/ProfileTab.jsx';
import { BillingEntry } from './components/BillingEntry.jsx';
import { ExtensionTab } from './components/ExtensionTab.jsx';
import { ServerSendingCard } from './components/ServerSendingCard.jsx';
import { AiContextTab } from './components/AiContextTab.jsx';
import { SendingLimitsTab } from './components/SendingLimitsTab.jsx';
import { TeamTab } from './components/TeamTab.jsx';
import { OrganizationTab } from './components/OrganizationTab.jsx';
import { useOrgState } from 'src/core/org/hooks/useOrgState.js';
import { ORG_SETTINGS_TABS } from 'src/core/org/constants/constants.js';

export { SettingsFrame } from './components/SettingsFrame.jsx';

/**
 * Settings — every tab except LinkedIn (which has its own route and renders
 * the same frame, see pages/settings). The tab lives in `?tab=` so it
 * survives a refresh and can be linked to.
 */
export function SettingsPage() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const { isMember } = useOrgState();
  const requested = params.get('tab');
  const hidden = user?.isManaged && MANAGED_HIDDEN_TABS.includes(requested);
  const orgHidden = isMember ? !ORG_SETTINGS_TABS.includes(requested) : requested === 'organization';
  const activeTab = SETTINGS_TABS.some((x) => x.id === requested) && requested !== 'linkedin' && requested !== 'assistants' && !hidden && !orgHidden ? requested : 'account';

  return (
    <SettingsFrame activeTab={activeTab}>
      {activeTab === 'account' && <ProfileTab />}
      {activeTab === 'limits' && <SendingLimitsTab />}
      {activeTab === 'ai' && <AiContextTab />}
      {activeTab === 'extension' && (
        <>
          <ExtensionTab />
          <ServerSendingCard />
        </>
      )}
      {activeTab === 'team' && <TeamTab />}
      {activeTab === 'billing' && <BillingEntry />}
      {activeTab === 'organization' && <OrganizationTab />}
    </SettingsFrame>
  );
}

export default SettingsPage;

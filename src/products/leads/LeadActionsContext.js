import { createContext, useContext } from 'react';

/**
 * Row-level actions the Leads table's cells can offer without the page threading props through every column.
 *
 *   reEnrich(lead)       read the lead's LinkedIn profile again (one lookup from the daily allowance)
 *   isReEnriching(id)    true while that lookup is running for the lead
 *
 * The default does nothing, so a cell rendered outside the Leads page (a test, another table) simply shows no button.
 */
export const LeadActionsContext = createContext({ reEnrich: null, isReEnriching: () => false });

export const useLeadActions = () => useContext(LeadActionsContext);

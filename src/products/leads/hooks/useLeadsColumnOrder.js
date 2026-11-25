import { useCallback, useState } from 'react';
import { useAuth } from 'src/core/auth/hooks/useAuth.js';

/**
 * The Leads table's column order: the user's saved order (per user, server-side) with an optimistic local copy, so a
 * drag lands on screen at once instead of waiting for the save to round-trip.
 *
 * Order is stored as column KEYS (see core/DataTable/columnOrder.js), so a column added later slots in at its default
 * place rather than scrambling a saved order. Both Leads tabs share one saved order.
 */
const TABLE_ID = 'leads';

export function useLeadsColumnOrder() {
  const { user, saveTableColumnOrder } = useAuth();
  const [local, setLocal] = useState(null);
  const saved = user?.tablePreferences?.[TABLE_ID]?.columnOrder;

  const onColumnOrderChange = useCallback(
    (keys) => {
      setLocal(keys);
      saveTableColumnOrder?.(TABLE_ID, keys);
    },
    [saveTableColumnOrder],
  );

  return { columnOrder: local ?? saved, onColumnOrderChange };
}

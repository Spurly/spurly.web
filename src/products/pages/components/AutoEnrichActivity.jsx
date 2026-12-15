import { Badge, Avatar } from 'src/core/primitives';
import { relativeTime } from 'src/shared/utils/outreach.js';
import { autoEnrichStrings as t } from './autoEnrichStrings.js';

/**
 * What automatic enrichment is doing right now, per LinkedIn account, plus the people it last enriched and the recent changes
 * to the setting. Display only: every value comes from the server's answer (no guessing, no effects, no try/catch).
 */

const time = (value) => (value
  ? new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  : 'later');

function WeekBars({ days }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <div className="flex items-end gap-0.5 h-6" role="img" aria-label={`${t.weekLabel}: ${days.map((d) => `${d.day} ${d.count}`).join(', ')}`}>
      {days.map((d) => (
        <span
          key={d.day}
          title={`${d.day}: ${d.count}`}
          className="w-1.5 rounded-sm bg-[var(--ui-accent-dot)]"
          style={{ height: `${Math.max(8, Math.round((d.count / max) * 100))}%` }}
        />
      ))}
    </div>
  );
}

function AccountRow({ account }) {
  const state = t.states[account.state] || t.states.working;
  const hint = typeof state.hint === 'function' ? state.hint(time(account.until)) : state.hint;
  return (
    <li className="flex flex-col gap-1 py-2 border-t border-[var(--ui-border)] first:border-t-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[length:var(--ui-t-body)] text-[var(--ui-text-body)] truncate">{account.name || 'Your LinkedIn account'}</span>
        <Badge variant="minimal" tone={state.tone} dot title={hint}>{state.label}</Badge>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col">
          <span className="ui-num !font-normal text-[length:var(--ui-t-label)] text-[var(--ui-text-body)]">{t.todayOf(account.usedToday, account.target)}</span>
          <span className="text-[length:var(--ui-t-label)] text-[var(--ui-text-tertiary)]">
            {t.lastLookup(account.lastLookupAt ? t.ago(relativeTime(account.lastLookupAt)) : '')}
          </span>
          <span className="text-[length:var(--ui-t-label)] text-[var(--ui-text-tertiary)]">{hint}</span>
        </div>
        {account.days?.length > 0 && <WeekBars days={account.days} />}
      </div>
    </li>
  );
}

export function AutoEnrichActivity({ accounts = [], recent = [], history = [] }) {
  return (
    <div className="flex flex-col gap-3">
      {accounts.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-[length:var(--ui-t-label)] text-[var(--ui-text-secondary)]">{t.accountsTitle}</span>
          <ul>{accounts.map((a) => <AccountRow key={a.orgAccountId || 'me'} account={a} />)}</ul>
        </div>
      )}
      {recent.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[length:var(--ui-t-label)] text-[var(--ui-text-secondary)]">{t.recentTitle}</span>
          <ul className="flex flex-col gap-1">
            {recent.map((p) => (
              <li key={p._id} className="flex items-center gap-2">
                <Avatar size={22} name={p.name} src={p.profilePictureUrl} />
                <span className="text-[length:var(--ui-t-label)] text-[var(--ui-text-body)] truncate">{p.name || 'Unnamed'}</span>
                <span className="ml-auto text-[length:var(--ui-t-label)] text-[var(--ui-text-tertiary)]">{t.ago(relativeTime(p.profileResolvedAt))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {history.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-[length:var(--ui-t-label)] text-[var(--ui-text-secondary)]">{t.historyTitle}</span>
          <ul>
            {history.map((h) => (
              <li key={String(h.at)} className="text-[length:var(--ui-t-label)] text-[var(--ui-text-tertiary)]">
                {t.historyLine(
                  new Date(h.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
                  (h.changes || []).map((c) => (t.changeText[c.field] ? t.changeText[c.field](c.to, c.from) : c.field)).join(', '),
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

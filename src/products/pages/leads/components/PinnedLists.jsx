import { useRef, useState } from 'react';
import { Link2, Users } from 'lucide-react';
import { CheckIcon, ChevronDownIcon } from 'src/core/icons';
import { Popover } from 'src/core/primitives';
import { toneVar } from 'src/products/leads/filterTones.js';
import { audienceOwner } from 'src/products/leads/hooks/audience.js';

/**
 * Your Followers and Connections lists as one-click pills in the page header, so you don't have to open the List dropdown to
 * reach them. Clicking one filters the table to that list; clicking it again goes back to everyone. Only lists that exist show.
 *
 * The audiences are the same rows the List dropdown shows (`searches`): mode 'followers' (people following you or a page) and
 * mode 'network' (your LinkedIn connections).
 *
 * An organization has one of each PER ACCOUNT, and they read the same — so with several accounts a kind is ONE pill that opens
 * a short list of whose is whose, and the pill says which account is selected ("Connections · Asha Rao"). A single list on a
 * single account stays a plain one-click pill.
 */
const KINDS = {
  followers: { tone: 'violet', Icon: Users, noun: 'Followers' },
  network: { tone: 'green', Icon: Link2, noun: 'Connections' },
};

const compact = (n) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const countOf = (s) => s.leadCount ?? s.importedCount ?? 0;

export function pinnedAudiences(searches = []) {
  return searches.filter((s) => KINDS[s.mode]);
}

/** What a list is called inside its kind: the account that owns it, else (a company page's followers) the page, else "Yours". */
function optionName(s, accounts) {
  return audienceOwner(s, accounts) || (s.mode === 'followers' && s.followersSource === 'page' && s.followersPageName) || 'Your account';
}

const pillClass = (on) => `shrink-0 inline-flex items-center gap-1.5 h-7 pl-2 pr-2.5 rounded-[var(--ui-radius-pill)] border text-[length:var(--ui-t-label)] whitespace-nowrap transition-colors duration-[140ms] focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)] ${
  on
    ? 'border-[var(--h)] bg-[var(--h)] text-[var(--ui-accent-on)]'
    : 'border-[color-mix(in_srgb,var(--h)_32%,transparent)] bg-[color-mix(in_srgb,var(--h)_9%,transparent)] text-[var(--ui-text-primary)] hover:bg-[color-mix(in_srgb,var(--h)_16%,transparent)]'
}`;

function KindPill({ kind, lists, accounts, activeSearchId, onPick }) {
  const { tone, Icon, noun } = KINDS[kind];
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const active = lists.find((s) => s._id === activeSearchId) ?? null;
  const several = lists.length > 1;
  const total = lists.reduce((sum, s) => sum + countOf(s), 0);

  const label = active ? `${noun} · ${optionName(active, accounts)}` : several ? `${noun} · ${lists.length} accounts` : `${noun}${optionName(lists[0], accounts) !== 'Your account' ? ` · ${optionName(lists[0], accounts)}` : ''}`;
  const count = active ? countOf(active) : several ? total : countOf(lists[0]);

  const onClick = () => {
    if (several) setOpen((v) => !v);
    else onPick(active ? null : lists[0]._id);
  };

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-pressed={Boolean(active)}
        aria-haspopup={several ? 'listbox' : undefined}
        aria-expanded={several ? open : undefined}
        onClick={onClick}
        style={toneVar(tone)}
        className={pillClass(Boolean(active))}
      >
        <Icon size={13} strokeWidth={2} aria-hidden="true" />
        <span className="max-w-[220px] truncate">{label}</span>
        <span className={`ui-num text-[length:var(--ui-t-meta)] ${active ? 'opacity-90' : 'text-[var(--ui-text-tertiary)]'}`}>{compact(count)}</span>
        {several && <ChevronDownIcon size={11} strokeWidth={2.2} aria-hidden="true" />}
      </button>
      {several && (
        <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref} placement="bottom-end" width={300} maxHeight={360} role="presentation">
          <div role="listbox" aria-label={noun} className="p-1.5">
            <p className="ui-micro !text-[var(--ui-text-secondary)] mx-2 mt-1 mb-1">{noun} by account</p>
            {lists.map((s) => {
              const on = s._id === activeSearchId;
              return (
                <button
                  key={s._id}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => { onPick(on ? null : s._id); setOpen(false); }}
                  className="w-full flex items-center gap-2.5 min-h-[36px] px-2 rounded-[var(--ui-radius-xs)] text-left hover:bg-[var(--ui-surface-hover)] focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)]"
                >
                  <span className="flex-1 min-w-0 truncate text-[length:var(--ui-t-control)] text-[var(--ui-text-primary)]">{optionName(s, accounts)}</span>
                  <span className="shrink-0 ui-num text-[length:var(--ui-t-meta)] text-[var(--ui-text-tertiary)]">{countOf(s).toLocaleString()}</span>
                  {on && <CheckIcon size={14} strokeWidth={2.4} className="shrink-0 text-[var(--ui-accent)]" />}
                </button>
              );
            })}
          </div>
        </Popover>
      )}
    </div>
  );
}

export function PinnedLists({ searches, activeSearchId, onPick, accounts = [] }) {
  const pinned = pinnedAudiences(searches);
  if (pinned.length === 0) return null;
  const kinds = Object.keys(KINDS).filter((k) => pinned.some((s) => s.mode === k));
  return (
    <div role="group" aria-label="Quick lists" className="flex items-center gap-1.5 min-w-0">
      {kinds.map((k) => (
        <KindPill key={k} kind={k} lists={pinned.filter((s) => s.mode === k)} accounts={accounts} activeSearchId={activeSearchId} onPick={onPick} />
      ))}
    </div>
  );
}

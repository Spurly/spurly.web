import { Globe, Mail, Phone } from 'lucide-react';
import { ListCell } from 'src/core/DataTable';
import { WhyChip } from './EmptyCell.jsx';
import { useLeadActions } from 'src/products/leads/LeadActionsContext.js';
import { contactState, displayUrl, isEmail, isPhone, safeWebUrl } from 'src/products/leads/contactState.js';

/**
 * The Leads table's Email, Phone and Website columns.
 *
 * Shows what LinkedIn gave us; when there is nothing it says WHY in the cell — a small chip you can hover for the full
 * explanation — rather than leaving a bare dash that looks like a bug. The reasons and when each applies live in
 * products/leads/contactState.js. The data is the lead's stored LinkedIn contact info, copied onto the lead at
 * enrichment time; LinkedIn only reveals email and phone for people the account is connected to.
 */

const FIELDS = {
  emails: { noun: 'email address', plural: 'Emails', Icon: Mail },
  phones: { noun: 'phone number', plural: 'Phone numbers', Icon: Phone },
  websites: { noun: 'website', plural: 'Websites', Icon: Globe },
};

const degreeWord = (d) => (d === 2 ? '2nd-degree' : d === 3 ? '3rd-degree' : 'unconnected');

function reasonFor(state, { noun, name, degree, allAccounts }) {
  switch (state.kind) {
    case 'notEnriched':
      return {
        chip: 'Not enriched',
        tone: 'neutral',
        title: 'Not enriched yet',
        body: `We haven't read ${name}'s full LinkedIn profile yet, so we don't know their ${noun}.`,
        steps: ['Enrich this lead', `Their ${noun}, if LinkedIn shares one, appears here`],
        action: 'Enrich now',
      };
    case 'notRead':
      return {
        chip: 'Not loaded',
        tone: 'neutral',
        title: 'Contact details not loaded',
        body: `${name} was enriched before Spurly saved contact details, so their ${noun} hasn't been read from the stored profile.`,
        steps: ['Enrich this lead again to load it'],
        action: 'Enrich again',
      };
    case 'notConnection':
      return {
        chip: 'Not a connection',
        tone: 'warning',
        title: `Why there's no ${noun}`,
        body: allAccounts
          ? `LinkedIn only gives out email addresses and phone numbers for people an account is connected to. ${name} isn't a connection of the account that found them, so LinkedIn didn't include theirs.`
          : `LinkedIn only gives out email addresses and phone numbers for people you're connected to. ${name} is a ${degreeWord(degree)} contact, so LinkedIn didn't include theirs.`,
        steps: allAccounts
          ? ['Connect with them from one of your LinkedIn accounts', 'Once they accept, enrich the lead again', `Any ${noun} they've shared with connections will appear here`]
          : ['Send them a connection request', 'Once they accept, enrich the lead again', `Any ${noun} they've shared with connections will appear here`],
        action: 'Enrich again',
        note: 'Spurly only shows what LinkedIn provides. It never guesses or looks up contact details elsewhere.',
      };
    case 'notShared':
      return {
        chip: 'Not shared',
        tone: 'neutral',
        title: `No ${noun} to show`,
        body: `${allAccounts ? 'One of your accounts is' : "You're"} connected to ${name}, but LinkedIn returned no ${noun}. They may not have added one to their contact info, or their privacy settings limit who can see it.`,
        note: 'Spurly only shows what LinkedIn provides. It never guesses or looks up contact details elsewhere.',
      };
    default:
      return {
        chip: 'None listed',
        tone: 'neutral',
        title: 'No website listed',
        body: `${name} hasn't added a website to their LinkedIn profile.`,
      };
  }
}

const link = 'truncate text-[var(--ui-accent-fg)] hover:underline';

/** One value as the right kind of link; anything that does not look like its kind is shown as plain text. */
function ValueLink({ field, value }) {
  const stop = (e) => e.stopPropagation();
  if (field === 'emails' && isEmail(value)) {
    return <a href={`mailto:${value.trim()}`} onClick={stop} className={link}>{value}</a>;
  }
  if (field === 'phones' && isPhone(value)) {
    return <a href={`tel:${value.replace(/[^\d+]/g, '')}`} onClick={stop} className={`${link} tabular-nums`} style={{ fontFamily: 'var(--ui-font-mono)' }}>{value}</a>;
  }
  if (field === 'websites' && safeWebUrl(value)) {
    return <a href={safeWebUrl(value)} target="_blank" rel="noopener noreferrer" onClick={stop} className={link}>{displayUrl(value)}</a>;
  }
  return <span className="truncate text-[var(--ui-text-primary)]">{value}</span>;
}

function ContactCell({ row, field }) {
  const { noun, plural, Icon } = FIELDS[field];
  const state = contactState(row, field);
  const { allAccounts } = useLeadActions();

  if (state.kind !== 'values') {
    const reason = reasonFor(state, { noun, name: row.name || 'This person', degree: state.degree, allAccounts });
    return <WhyChip reason={reason} row={row} />;
  }

  if (state.values.length === 1) return <ValueLink field={field} value={state.values[0]} />;

  return (
    <ListCell
      items={state.values}
      title={plural}
      width={320}
      renderFirst={(value) => <ValueLink field={field} value={value} />}
      renderAll={(values) => (
        <ul>
          {values.map((value) => (
            <li key={value} className="flex items-center gap-2.5 px-3.5 py-2.5 transition-colors duration-[140ms] hover:bg-[var(--ui-accent-wash)]">
              <span className="shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-[var(--ui-radius-xs)] bg-[var(--ui-accent-tint)] text-[var(--ui-accent-fg)]" aria-hidden="true">
                <Icon size={14} strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex"><ValueLink field={field} value={value} /></span>
            </li>
          ))}
        </ul>
      )}
    />
  );
}

export const EmailCell = ({ row }) => <ContactCell row={row} field="emails" />;
export const PhoneCell = ({ row }) => <ContactCell row={row} field="phones" />;
export const WebsiteCell = ({ row }) => <ContactCell row={row} field="websites" />;

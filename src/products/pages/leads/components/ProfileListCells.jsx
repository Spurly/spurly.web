import { GraduationCap } from 'lucide-react';
import { Avatar } from 'src/core/primitives';
import { identityColor } from 'src/core/tokens';
import { ListCell } from 'src/core/DataTable';
import { useCompanyLogo, companyLogoUrl } from 'src/core/people/hooks/companyLogo';
import { formatDateRange, formatDuration, formatYearRange } from 'src/products/leads/formatTenure.js';

/**
 * The Leads table's multi-value columns — Experience, Education, Skills. Each shows the first entry inline and lets the
 * "+N" pill open every entry (see core/DataTable ListCell). The data is the lead's stored LinkedIn profile, copied onto
 * the lead at enrichment time (backend: unipileApi/normalize.js#profileExtras); a lead that is not enriched has none
 * and shows a dash.
 */

/** A company's logo, resolved from its name the same way the Company column does it. */
function CompanyLogo({ name, size }) {
  const domain = useCompanyLogo(name);
  /* A real border, not a ring/box-shadow: the table cell clips anything painted outside its box, which shaved the
     logo's left edge. Same for the pill in ListCell. */
  return (
    <span className="shrink-0 inline-flex rounded-[var(--ui-radius-xs)] bg-white p-px border border-[var(--ui-accent-border)]">
      <Avatar src={companyLogoUrl(domain, 64) || null} name={name || '?'} size={size} shape="square" />
    </span>
  );
}

function IconTile({ icon: Icon, size }) {
  return (
    <span
      className="shrink-0 inline-flex items-center justify-center rounded-[var(--ui-radius-xs)] bg-[var(--ui-accent-tint)] text-[var(--ui-accent-fg)]"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <Icon size={Math.round(size * 0.55)} strokeWidth={1.8} />
    </span>
  );
}

const meta = 'text-[length:var(--ui-t-meta)] text-[var(--ui-text-tertiary)]';

/* ── Experience ─────────────────────────────────────────────────────────────────────────────────────────────────── */

function ExperienceFirst({ item }) {
  return (
    <span className="flex items-center gap-2 min-w-0">
      <CompanyLogo name={item.company} size={24} />
      <span className="min-w-0 flex flex-col leading-tight">
        <span className="truncate font-[var(--ui-w-medium)] text-[var(--ui-text-primary)]">{item.company || item.position}</span>
        {item.company && item.position && <span className={`truncate ${meta}`}>{item.position}</span>}
      </span>
    </span>
  );
}

function ExperienceRow({ item }) {
  const range = formatDateRange(item.start, item.end);
  const duration = formatDuration(item.start, item.end);
  const current = !item.end;
  return (
    <li className="relative flex items-start gap-3 px-3.5 py-3 transition-colors duration-[140ms] hover:bg-[var(--ui-accent-wash)] [&:not(:last-child)]:before:content-[''] [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:left-[34px] [&:not(:last-child)]:before:top-[54px] [&:not(:last-child)]:before:-bottom-3 [&:not(:last-child)]:before:w-px [&:not(:last-child)]:before:bg-[var(--ui-accent-border)]">
      <CompanyLogo name={item.company} size={34} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-[var(--ui-w-medium)] text-[var(--ui-text-primary)]">{item.position || item.company}</span>
          {current && (
            <span className="shrink-0 px-1.5 h-4 inline-flex items-center rounded-[var(--ui-radius-pill)] bg-[var(--ui-success-tint)] text-[var(--ui-success-fg)] text-[length:var(--ui-t-micro)] font-medium">
              Current
            </span>
          )}
        </div>
        {item.company && item.position && <div className="truncate text-[length:var(--ui-t-label)] text-[var(--ui-text-secondary)]">{item.company}</div>}
        {(range || duration) && (
          <div className="mt-1 flex items-center gap-1.5 flex-wrap text-[length:var(--ui-t-meta)]" style={{ fontFamily: 'var(--ui-font-mono)' }}>
            {range && <span className="text-[var(--ui-text-tertiary)]">{range}</span>}
            {duration && (
              <span className="px-1.5 h-[18px] inline-flex items-center rounded-[var(--ui-radius-pill)] bg-[var(--ui-accent-tint)] text-[var(--ui-accent-fg)]">{duration}</span>
            )}
          </div>
        )}
        {item.location && <div className={`truncate ${meta}`}>{item.location}</div>}
      </div>
    </li>
  );
}

export function ExperienceCell({ value }) {
  return (
    <ListCell
      items={value}
      title="Experience"
      width={380}
      renderFirst={(item) => <ExperienceFirst item={item} />}
      renderAll={(items) => (
        <ul>
          {items.map((item, i) => (
            <ExperienceRow key={`${item.company}-${item.position}-${i}`} item={item} />
          ))}
        </ul>
      )}
    />
  );
}

/* ── Education ──────────────────────────────────────────────────────────────────────────────────────────────────── */

const degreeLine = (item) => [item.degree, item.field].filter(Boolean).join(' · ');

function EducationFirst({ item }) {
  return (
    <span className="flex items-center gap-2 min-w-0">
      <IconTile icon={GraduationCap} size={24} />
      <span className="min-w-0 flex flex-col leading-tight">
        <span className="truncate font-[var(--ui-w-medium)] text-[var(--ui-text-primary)]">{item.school}</span>
        {degreeLine(item) && <span className={`truncate ${meta}`}>{degreeLine(item)}</span>}
      </span>
    </span>
  );
}

export function EducationCell({ value }) {
  return (
    <ListCell
      items={value}
      title="Education"
      width={380}
      renderFirst={(item) => <EducationFirst item={item} />}
      renderAll={(items) => (
        <ul>
          {items.map((item, i) => (
            <li key={`${item.school}-${i}`} className="flex items-start gap-3 px-3.5 py-3 transition-colors duration-[140ms] hover:bg-[var(--ui-accent-wash)]">
              <IconTile icon={GraduationCap} size={36} />
              <div className="min-w-0 flex-1">
                <div className="font-[var(--ui-w-medium)] text-[var(--ui-text-primary)]">{item.school}</div>
                {degreeLine(item) && <div className="text-[length:var(--ui-t-label)] text-[var(--ui-text-secondary)]">{degreeLine(item)}</div>}
                {formatYearRange(item.start, item.end) && (
                  <div className="mt-1 inline-flex items-center px-1.5 h-[18px] rounded-[var(--ui-radius-pill)] bg-[var(--ui-accent-tint)] text-[var(--ui-accent-fg)] text-[length:var(--ui-t-meta)]" style={{ fontFamily: 'var(--ui-font-mono)' }}>
                    {formatYearRange(item.start, item.end)}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    />
  );
}

/* ── Skills ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

/* Each skill gets the app's stable per-name tint (the same palette avatars use), so a wall of skills is scannable by
   colour instead of one grey block. */
const chipClass = 'inline-flex items-center h-6 px-2 rounded-[var(--ui-radius-sm)] text-[length:var(--ui-t-label)] font-medium';
function SkillChip({ skill, className = '' }) {
  const { bg, fg } = identityColor(skill);
  return (
    <span className={`${chipClass} ${className}`} style={{ background: bg, color: fg }}>
      <span className="truncate">{skill}</span>
    </span>
  );
}

export function SkillsCell({ value }) {
  return (
    <ListCell
      items={value}
      title="Skills"
      width={340}
      renderFirst={(skill) => <SkillChip skill={skill} className="max-w-full" />}
      renderAll={(items) => (
        <div className="flex flex-wrap gap-1.5 p-3.5">
          {items.map((skill, i) => (
            <SkillChip key={`${skill}-${i}`} skill={skill} />
          ))}
        </div>
      )}
    />
  );
}


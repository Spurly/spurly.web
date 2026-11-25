import { useEffect, useRef, useState } from 'react';
import { MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { Button, Checkbox, FilterPills, Input, Popover } from 'src/core/primitives';
import { ChevronDownIcon } from 'src/core/icons';
import {
  LEAD_SENIORITY_OPTIONS, LEAD_FUNCTION_OPTIONS, LAST_ACTIVITY_WINDOWS, EMPTY_LEAD_FILTERS, countMenuFilters,
  ROLE_TENURE_OPTIONS, FOLLOWER_PRESETS, CONNECTION_PRESETS,
} from 'src/products/leads/constants/constants.js';
import { OptionPicker } from './OptionPicker.jsx';
import { leadsStrings } from '../strings.js';

const t = leadsStrings.filterMenu;
const TEXT_DEBOUNCE_MS = 350;
const ACTIVITY_PILLS = LAST_ACTIVITY_WINDOWS.map((o) => ({ id: o.value, label: o.label }));
// "Any" first, so an open choice is always one click away from a picked one.
const TENURE_PILLS = [{ id: '', label: 'Any' }, ...ROLE_TENURE_OPTIONS.map((o) => ({ id: o.value, label: o.label }))];

const hint = 'text-[length:var(--ui-t-meta)] text-[var(--ui-text-tertiary)] leading-[1.45]';

/** Hands `local` to `commit` once it has stopped changing for a beat, and only when it differs from what is already applied. */
function useDebouncedCommit(local, applied, commit) {
  useEffect(() => {
    if (local === applied) return undefined;
    const id = setTimeout(() => commit(local), TEXT_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [local]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** A titled group of fields — one column of the panel, or the full-width Background row. */
function Group({ title, children, className = '' }) {
  return (
    <section className={`min-w-0 flex flex-col gap-4 px-5 py-4 ${className}`}>
      <h3 className="text-[length:var(--ui-t-title)] font-medium text-[var(--ui-text-primary)] tracking-[-0.01em]">{title}</h3>
      {children}
    </section>
  );
}

/** One filter: its label, a Clear link once it is set, then the control and an optional hint. */
function Field({ label, active, onClear, hintText, children }) {
  return (
    <div className="min-w-0 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 min-h-[20px]">
        <span className="text-[length:var(--ui-t-label)] font-medium text-[var(--ui-text-secondary)]">{label}</span>
        {active && (
          <button
            type="button"
            onClick={onClear}
            aria-label={`Clear ${label}`}
            className="text-[length:var(--ui-t-meta)] text-[var(--ui-accent-fg)] rounded-[var(--ui-radius-xs)] px-1 -mr-1 hover:bg-[var(--ui-accent-tint)] focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)]"
          >
            Clear
          </button>
        )}
      </div>
      {children}
      {hintText && <p className={hint}>{hintText}</p>}
    </div>
  );
}

const digits = (v) => String(v).replace(/[^\d]/g, '').slice(0, 9);

/**
 * A min/max filter with one-click presets under it ("Under 500", "5K+"). The boxes keep their own text while you type and hand
 * it over after a short pause; a preset (or Clear all) that changes the value from outside is shown at once.
 */
function RangeFilter({ label, min, max, presets, onChange }) {
  const [lo, setLo] = useState(min);
  const [hi, setHi] = useState(max);
  const [seen, setSeen] = useState({ min, max });
  if (seen.min !== min || seen.max !== max) {
    setSeen({ min, max });
    setLo(min);
    setHi(max);
  }
  useEffect(() => {
    if (lo === min && hi === max) return undefined;
    const id = setTimeout(() => onChange({ min: lo, max: hi }), TEXT_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [lo, hi]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${label} presets`}>
        {presets.map((p) => {
          const on = p.min === min && p.max === max;
          return (
            <button
              key={p.label}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? { min: '', max: '' } : { min: p.min, max: p.max })}
              className={[
                'h-7 px-2.5 rounded-[var(--ui-radius-pill)] border text-[length:var(--ui-t-label)] focus:outline-none focus-visible:shadow-[var(--ui-focus-ring)]',
                'transition-[background-color,border-color,color] duration-[var(--ui-dur-fast)]',
                on
                  ? 'bg-[var(--ui-accent-tint)] border-[var(--ui-accent-border)] text-[var(--ui-accent-fg)]'
                  : 'bg-[var(--ui-surface-card)] border-[var(--ui-border)] text-[var(--ui-text-body)] hover:border-[var(--ui-accent-border)]',
              ].join(' ')}
            >
              {p.label}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <Input size="sm" mono fullWidth inputMode="numeric" value={lo} placeholder="Min" aria-label={`${label} minimum`} onChange={(e) => setLo(digits(e.target.value))} />
        <span className="text-[var(--ui-text-tertiary)]" aria-hidden="true">to</span>
        <Input size="sm" mono fullWidth inputMode="numeric" value={hi} placeholder="Max" aria-label={`${label} maximum`} onChange={(e) => setHi(digits(e.target.value))} />
      </div>
    </div>
  );
}

/** Checkbox grid that fits as many 150px columns as the field has room for; `value` is the picked keys. */
function CheckGrid({ options, value, onToggle, label }) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-2 gap-y-0.5 -mx-1.5">
      {options.map((o) => (
        <Checkbox
          key={o.value}
          checked={value.includes(o.value)}
          onChange={() => onToggle(o.value)}
          label={o.label}
          className="min-h-[30px] px-1.5 rounded-[var(--ui-radius-xs)] hover:bg-[var(--ui-surface-hover)]"
        />
      ))}
    </div>
  );
}

/**
 * The Leads table's "Filters ▾" control, beside Degree / Activity / Company: the column filters that are not a plain dropdown.
 *
 *   Who they are   Title (synonym-aware on the server: "CTO" also finds "Chief Technical Officer"), Location, Seniority
 *   Their role     Function (English and German titles), Time in current role
 *   Reach          Followers, Connections, Last activity
 *   Background     Skills, School, Previously at — a full-width row, because each is a searchable list
 *
 * Like the other toolbar filters it applies the moment you change it (typing waits a beat). `value` is the page's
 * `leadFilters` object (see EMPTY_LEAD_FILTERS) and `onChange` is its state setter, so it is called with an updater function.
 *
 * The panel is a portalled Popover, so the page card can no longer clip it. It is as wide as the page's content area
 * allows, up to 1120px, and never runs over the app sidebar. Columns follow the panel's own width (container queries), not the window's: three columns, then two, then one.
 */
export function LeadFilterMenu({ value = EMPTY_LEAD_FILTERS, onChange, searchId = null }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(value.title);
  const [location, setLocation] = useState(value.location);
  const anchorRef = useRef(null);
  const titleRef = useRef(null);
  const active = countMenuFilters(value);

  // A saved view or a chip can change these from outside; show it in the boxes at once (same pattern as RangeFilter).
  const [seen, setSeen] = useState({ title: value.title, location: value.location });
  if (seen.title !== value.title || seen.location !== value.location) {
    setSeen({ title: value.title, location: value.location });
    if (seen.title !== value.title) setTitle(value.title);
    if (seen.location !== value.location) setLocation(value.location);
  }

  const patch = (next) => onChange((prev) => ({ ...prev, ...next }));
  useDebouncedCommit(title, value.title, (text) => patch({ title: text }));
  useDebouncedCommit(location, value.location, (text) => patch({ location: text }));

  const toggle = (key) => (v) => onChange((prev) => ({
    ...prev,
    [key]: prev[key].includes(v) ? prev[key].filter((x) => x !== v) : [...prev[key], v],
  }));
  const clearAll = () => {
    setTitle('');
    setLocation('');
    // Only what this menu owns: the quick chips under the toolbar keep their state.
    onChange((prev) => ({ ...EMPTY_LEAD_FILTERS, contact: prev.contact, enrichment: prev.enrichment, status: prev.status }));
  };
  const clearText = (key, setLocal) => () => { setLocal(''); patch({ [key]: '' }); };

  return (
    <div ref={anchorRef} className="relative shrink-0">
      <Button
        size="sm"
        variant="secondary"
        aria-label={t.title}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        leadingIcon={<SlidersHorizontal size={13} strokeWidth={2} />}
        trailingIcon={<ChevronDownIcon size={12} strokeWidth={2.2} />}
      >
        <span className="text-[var(--ui-text-quaternary)] font-normal">{t.button}</span>
        <span className="max-w-[160px] truncate">{active > 0 ? active : 'All'}</span>
      </Button>

      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={anchorRef}
        placement="bottom-end"
        boundary="main"
        width={1120}
        maxHeight={760}
        initialFocusRef={titleRef}
        ariaLabel={t.title}
      >
        <header className="shrink-0 flex items-center gap-2 px-5 h-11 border-b border-[var(--ui-border)]">
          <span className="text-[length:var(--ui-t-title)] font-medium text-[var(--ui-text-primary)]">Filters</span>
          {active > 0 && (
            <span className="inline-grid place-items-center min-w-5 h-5 px-1.5 rounded-[var(--ui-radius-pill)] bg-[var(--ui-accent)] text-[var(--ui-accent-on)] ui-num text-[length:var(--ui-t-meta)]">
              {active}
            </span>
          )}
          <span className="ml-auto text-[length:var(--ui-t-meta)] text-[var(--ui-text-tertiary)]">Changes apply as you go</span>
        </header>

        <div className="@container min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="grid grid-cols-1 @min-[620px]:grid-cols-2 @min-[900px]:grid-cols-3 divide-y @min-[620px]:divide-y-0 divide-[var(--ui-border-hairline)]">
            <Group title="Who they are" className="@min-[620px]:border-r border-[var(--ui-border-hairline)]">
              <Field label={t.titleLabel} active={Boolean(value.title)} onClear={clearText('title', setTitle)} hintText={t.titleHint}>
                <Input ref={titleRef} size="sm" fullWidth leadingIcon={<Search size={13} />} value={title} placeholder={t.titlePlaceholder} aria-label={t.titleLabel} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <Field label={t.locationLabel} active={Boolean(value.location)} onClear={clearText('location', setLocation)}>
                <Input size="sm" fullWidth leadingIcon={<MapPin size={13} />} value={location} placeholder={t.locationPlaceholder} aria-label={t.locationLabel} onChange={(e) => setLocation(e.target.value)} />
              </Field>
              <Field label={t.seniorityLabel} active={value.seniority.length > 0} onClear={() => patch({ seniority: [] })}>
                <CheckGrid label={t.seniorityLabel} options={LEAD_SENIORITY_OPTIONS} value={value.seniority} onToggle={toggle('seniority')} />
              </Field>
            </Group>

            <Group title="Their role" className="@min-[900px]:border-r border-[var(--ui-border-hairline)]">
              <Field label={t.functionLabel} active={value.jobFunction.length > 0} onClear={() => patch({ jobFunction: [] })} hintText={t.groupHint}>
                <CheckGrid label={t.functionLabel} options={LEAD_FUNCTION_OPTIONS} value={value.jobFunction} onToggle={toggle('jobFunction')} />
              </Field>
              <Field
                label="Time in current role"
                active={Boolean(value.roleTenure)}
                onClear={() => patch({ roleTenure: '' })}
                hintText={<>Leads whose start date is unknown are left out. &ldquo;New in role&rdquo; finds people who just changed jobs.</>}
              >
                <FilterPills size="sm" ariaLabel="Time in current role" options={TENURE_PILLS} value={value.roleTenure} onChange={(roleTenure) => patch({ roleTenure })} />
              </Field>
            </Group>

            <Group title="Reach and activity" className="@min-[620px]:col-span-2 @min-[900px]:col-span-1 @min-[620px]:border-t @min-[900px]:border-t-0 border-[var(--ui-border-hairline)]">
              <Field label="Followers" active={Boolean(value.followersMin || value.followersMax)} onClear={() => patch({ followersMin: '', followersMax: '' })}>
                <RangeFilter label="Followers" min={value.followersMin} max={value.followersMax} presets={FOLLOWER_PRESETS} onChange={({ min, max }) => patch({ followersMin: min, followersMax: max })} />
              </Field>
              <Field label="Connections" active={Boolean(value.connectionsMin || value.connectionsMax)} onClear={() => patch({ connectionsMin: '', connectionsMax: '' })} hintText="LinkedIn stops counting at 500, so 500+ is the top.">
                <RangeFilter label="Connections" min={value.connectionsMin} max={value.connectionsMax} presets={CONNECTION_PRESETS} onChange={({ min, max }) => patch({ connectionsMin: min, connectionsMax: max })} />
              </Field>
              <Field label={t.activityLabel} active={Boolean(value.lastActivity)} onClear={() => patch({ lastActivity: '' })}>
                <FilterPills size="sm" ariaLabel={t.activityLabel} options={ACTIVITY_PILLS} value={value.lastActivity} onChange={(lastActivity) => patch({ lastActivity })} />
              </Field>
            </Group>
          </div>

          <Group title="Background" className="border-t border-[var(--ui-border)] bg-[var(--ui-surface-sunken)]/40">
            <div className="grid grid-cols-1 @min-[620px]:grid-cols-2 @min-[900px]:grid-cols-3 gap-x-6 gap-y-4">
              <Field label="Skills" active={value.skills.length > 0} onClear={() => patch({ skills: [] })}>
                <OptionPicker label="skills" field="skills" value={value.skills} onChange={(skills) => patch({ skills })} searchId={searchId} placement="top-start" placeholder="Search skills" />
              </Field>
              <Field label="School" active={value.schools.length > 0} onClear={() => patch({ schools: [] })}>
                <OptionPicker label="schools" field="schools" value={value.schools} onChange={(schools) => patch({ schools })} searchId={searchId} placement="top-start" placeholder="Search schools" />
              </Field>
              <Field label="Previously at" active={value.previousCompanies.length > 0} onClear={() => patch({ previousCompanies: [] })}>
                <OptionPicker label="previous companies" field="previousCompanies" value={value.previousCompanies} onChange={(previousCompanies) => patch({ previousCompanies })} searchId={searchId} placement="top-start" placeholder="Search previous companies" />
              </Field>
            </div>
          </Group>
        </div>

        <footer className="shrink-0 flex items-center justify-between gap-3 px-5 h-12 border-t border-[var(--ui-border)] bg-[var(--ui-surface-card)]">
          <span className="text-[length:var(--ui-t-label)] text-[var(--ui-text-secondary)]">
            {active > 0 ? `${active} filter${active === 1 ? '' : 's'} applied` : 'No filters applied'}
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={clearAll} disabled={active === 0}>{t.clear}</Button>
            <Button size="sm" variant="primary" onClick={() => setOpen(false)}>Done</Button>
          </div>
        </footer>
      </Popover>
    </div>
  );
}

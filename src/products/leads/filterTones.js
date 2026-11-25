/**
 * The hues the Leads filters wear, so each kind of filter is recognisable at a glance: blue for who (job, search, list),
 * violet for reach and company, green for background and status, amber for place and time. Each value is a token, so a
 * theme change carries through. Components set it as `--h` and tint with color-mix.
 */
export const FILTER_TONES = {
  blue: 'var(--ui-accent)',
  violet: 'var(--ui-chart-2)',
  green: 'var(--ui-success)',
  amber: 'var(--ui-warning)',
};

export const toneVar = (tone) => ({ '--h': FILTER_TONES[tone] || FILTER_TONES.blue });

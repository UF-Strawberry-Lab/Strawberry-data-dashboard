// Built from packages/shared/src/genotypeValues.ts by apps/export-web/build.ts. Do not edit.
// Genotype values on the genotype card (Mark, 2026-11-22): MTI_A and Neo,
// next to the genotype name, in trials with trials.show_genotype_values
// (MainStage1, MainStage2, Dover). Each badge shows the measure with its
// number below, in black, on a green highlight (the genotype's own value) or
// a red one (a mid-parent estimate, the average of its parents). Worked out
// at import (scripts/genotypes/genotypeValues.ts); the phone only shows them.
// Admins and students only, like pedigree.
//
// The number (Mark, 2026-12-14): every measure as its value (MTI_A was its
// percentile from 2026-12-04 to 2026-12-14; the percentile now only sets the
// badge color, gradientColors). The Selections export and the dashboard's
// View Selections tab follow the same rule (valueShown).
//
// Neo_wk3 (Mark, 2026-12-17; was Neo_wk2 from 2026-12-13): Neo AUDPC at
// week 3 (SPATS_AUDPC_BLUE_3 of the Neo all-weeks sheet), after MTI_A and
// Neo. Own values only (no
// mid-parent estimate); a genotype without one still gets the badge, with
// "–" (ALWAYS_SHOWN). Rounded to 2 decimals (DECIMALS). Lower is better, and
// the value falls in one of four bands (BANDS), named under it (Mark,
// 2026-12-13: words, not dots): Res under 21.5, Mod Res 21.5 to 36.5,
// Mod Sus 36.5 to 50.5 (where most cultivars sit), Sus 50.5 and up. Mark,
// 2026-12-17: the week-3 cuts keep each band's week-2 share of genotypes
// (week 2 was 10.5 / 17 / 23; week-3 values run about twice as high).
//
// Colors (Mark, 2026-12-13): the badges no longer show own value vs
// mid-parent estimate (green / red highlight dropped). Neo_wk3 is colored
// by its band (BAND_COLORS): dark green Res, light green Mod Res, light red
// Mod Sus, red Sus. MTI_A and Neo (Mark, 2026-12-14) on a smooth gradient
// through the same colors (GRADIENT_MEASURES, gradientColors): green at the
// good end of the own values, red at the bad end; estimates on that scale.

                                
                  
                                                                                                 
                     
                     
 

/** A badge on the genotype card: a value, or an ALWAYS_SHOWN measure the genotype has no value for (missing). */
                                                                       

/** Decimal places a measure's value is shown with; others are shown as stored. */
export const DECIMALS                         = { Neo_wk3: 2 };

/** The number a badge (or export cell) shows: the measure's value (own or mid-parent estimate). */
export function valueShown(v                                          )                {
  if (v.value === null || v.value === undefined) return null;
  const d = DECIMALS[v.measure];
  return d === undefined ? v.value : Number(v.value.toFixed(d));
}

/** Measures in the order they are shown; any other measure follows, A-Z. */
export const VALUE_MEASURES = ['MTI_A', 'Neo', 'Neo_wk3'];

/** Measures that get a badge even when the genotype has no value ("–"). */
export const ALWAYS_SHOWN = ['Neo_wk3'];

/**
 * Bands of a measure, best first: the cut points between them, ascending, for
 * a measure where lower is better. A value below the first cut is band 1; a
 * value equal to a cut goes to the band above it.
 */
export const BANDS                           = { Neo_wk3: [21.5, 36.5, 50.5] };

/** A band's name under the number, best (band 1) first: resistant to susceptible. */
export const BAND_LABELS = ['Res', 'Mod Res', 'Mod Sus', 'Sus'];

/** The band (1 = best) of a value, or null when the measure has no bands or there is no value. */
export function valueBand(measure        , value                           )                {
  const cuts = BANDS[measure];
  if (!cuts || value === null || value === undefined || !Number.isFinite(value)) return null;
  return cuts.filter((c) => value >= c).length + 1;
}

/** A band's badge colors, best (band 1) first: background and text, readable in sun. */
export const BAND_COLORS                                         = [
  { background: '#1E7A3E', text: '#FFFFFF' },   // Res: dark green
  { background: '#BFE5C9', text: '#1F2421' },   // Mod Res: light green
  { background: '#F8C9CF', text: '#1F2421' },   // Mod Sus: light red
  { background: '#C62828', text: '#FFFFFF' },   // Sus: red
];

/** The badge colors for a value's band, or null (no bands for the measure, or no value: a plain badge). */
export function bandColors(measure        , value                           )                                              {
  const b = valueBand(measure, value);
  return b === null ? null : BAND_COLORS[b - 1] ?? null;
}

/**
 * Measures colored on a green-to-red gradient (Mark, 2026-12-14), and which
 * end is good: MTI_A higher is better, Neo lower is better. The scale is the
 * percentile, which the import already works out among the genotypes' OWN
 * values only (scripts/genotypes/genotypeValues.ts, percentileOf); a
 * mid-parent estimate gets its percentile on that same scale, so it is
 * colored by where it would sit among own values. Nothing to update each
 * season: a new inventory file brings new percentiles.
 */
export const GRADIENT_MEASURES                                     = { MTI_A: 'higher', Neo: 'lower' };

/** The gradient's color stops, best to worst: the Neo_wk3 band colors, so the badges read alike. */
const GRADIENT_STOPS = BAND_COLORS.map((c) => c.background);

const rgb = (hex        ) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (c          ) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase();
const luminance = (c          ) => {
  const [r, g, b] = c.map((x) => { const s = x / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r  + 0.7152 * g  + 0.0722 * b ;
};
const DARK_INK = '#1F2421';

/** The gradient color for a badge of a GRADIENT_MEASURES measure, or null (other measure, or a missing badge). */
export function gradientColors(v                                                        )                                              {
  const good = GRADIENT_MEASURES[v.measure];
  if (!good || v.missing || !Number.isFinite(v.percentile)) return null;
  const p = Math.min(100, Math.max(0, v.percentile)) / 100;
  const t = good === 'higher' ? 1 - p : p;                  // 0 = best (green) ... 1 = worst (red)
  const span = t * (GRADIENT_STOPS.length - 1);
  const i = Math.min(GRADIENT_STOPS.length - 2, Math.floor(span));
  const a = rgb(GRADIENT_STOPS[i] ), b = rgb(GRADIENT_STOPS[i + 1] ), f = span - i;
  const c = a.map((x, k) => x + (b[k]  - x) * f);
  // Text: white or dark, whichever stands out more on this background.
  const L = luminance(c);
  const text = 1.05 / (L + 0.05) >= (L + 0.05) / (luminance(rgb(DARK_INK)) + 0.05) ? '#FFFFFF' : DARK_INK;
  return { background: hex(c), text };
}

/** A badge's colors: Neo_wk3 by its band, MTI_A and Neo on the gradient, anything else plain (null). */
export function badgeColors(v            )                                              {
  return bandColors(v.measure, v.value) ?? gradientColors(v);
}

/** The name of a value's band ("Res" best ... "Sus"), or null. */
export function bandLabel(measure        , value                           )                {
  const b = valueBand(measure, value);
  return b === null ? null : BAND_LABELS[b - 1] ?? null;
}

/** The badges for one genotype, in VALUE_MEASURES order, with a missing badge for each ALWAYS_SHOWN measure it has no value for. */
export function valueBadges(values                 )               {
  const rank = (m        ) => { const i = VALUE_MEASURES.indexOf(m); return i < 0 ? VALUE_MEASURES.length : i; };
  const have = new Set(values.map((v) => v.measure));
  const missing               = ALWAYS_SHOWN.filter((m) => !have.has(m))
    .map((m) => ({ measure: m, value: null, percentile: 0, estimated: false, missing: true }));
  return [...values, ...missing].sort((a, b) => rank(a.measure) - rank(b.measure) || a.measure.localeCompare(b.measure));
}

// Built from packages/shared/src/genotypeValues.ts by apps/export-web/build.ts. Do not edit.
// Genotype values on the genotype card (Mark, 2026-11-22): MTI_A and Neo,
// next to the genotype name, in trials with trials.show_genotype_values
// (MainStage1, MainStage2, Dover). Each badge shows the measure with its
// number below, in black, on a green highlight (the genotype's own value) or
// a red one (a mid-parent estimate, the average of its parents). Worked out
// at import (scripts/genotypes/genotypeValues.ts); the phone only shows them.
// Admins and students only, like pedigree.
//
// The number (Mark, 2026-12-04): an index (INDEX_MEASURES: MTI_A) as its
// percentile of the breeding inventory (0-100); a single trait (Neo, and any
// new measure) as its own value (Neo 0-1), which reads more easily. The
// Selections export follows the same rule (scripts/export/selected.ts).
//
// Neo_wk2 (Mark, 2026-12-13): Neo AUDPC at week 2 (SPATS BLUE, from
// summary_audpc_wk2.xlsx), after MTI_A and Neo. Own values only (no
// mid-parent estimate); a genotype without one still gets the badge, with
// "–" (ALWAYS_SHOWN). Rounded to 2 decimals (DECIMALS). Lower is better, and
// the value falls in one of four bands (BANDS), named under it (Mark,
// 2026-12-13: words, not dots): Res under 10.5 (every genotype with no
// symptoms yet), Mod Res 10.5 to 17, Mod Sus 17 to 23 (where most cultivars
// sit), Sus 23 and up.
//
// Colors (Mark, 2026-12-13): the badges no longer show own value vs
// mid-parent estimate (green / red highlight dropped: all plain). Only
// Neo_wk2 is colored, by its band (BAND_COLORS): dark green Res, light green
// Mod Res, light red Mod Sus, red Sus.

                                
                  
                                                                                                 
                     
                     
 

/** A badge on the genotype card: a value, or an ALWAYS_SHOWN measure the genotype has no value for (missing). */
                                                                       

/** Measures that are indexes, shown as their percentile; every other measure is a single trait, shown as its value. */
export const INDEX_MEASURES = ['MTI_A'];

/** Decimal places a measure's value is shown with; others are shown as stored. */
export const DECIMALS                         = { Neo_wk2: 2 };

/** The number a badge (or export cell) shows: an index's percentile, a single trait's own value. */
export function valueShown(v                                                         )                {
  if (INDEX_MEASURES.includes(v.measure)) return v.percentile;
  if (v.value === null || v.value === undefined) return null;
  const d = DECIMALS[v.measure];
  return d === undefined ? v.value : Number(v.value.toFixed(d));
}

/** Measures in the order they are shown; any other measure follows, A-Z. */
export const VALUE_MEASURES = ['MTI_A', 'Neo', 'Neo_wk2'];

/** Measures that get a badge even when the genotype has no value ("–"). */
export const ALWAYS_SHOWN = ['Neo_wk2'];

/**
 * Bands of a measure, best first: the cut points between them, ascending, for
 * a measure where lower is better. A value below the first cut is band 1; a
 * value equal to a cut goes to the band above it.
 */
export const BANDS                           = { Neo_wk2: [10.5, 17, 23] };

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

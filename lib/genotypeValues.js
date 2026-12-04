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

                                
                  
                                                                                                 
                     
                     
 

/** Measures that are indexes, shown as their percentile; every other measure is a single trait, shown as its value. */
export const INDEX_MEASURES = ['MTI_A'];

/** The number a badge (or export cell) shows: an index's percentile, a single trait's own value. */
export function valueShown(v                                                         )                {
  return INDEX_MEASURES.includes(v.measure) ? v.percentile : v.value;
}

/** Measures in the order they are shown; any other measure follows, A-Z. */
export const VALUE_MEASURES = ['MTI_A', 'Neo'];

/** The badges for one genotype, in VALUE_MEASURES order. */
export function valueBadges(values                 )                  {
  const rank = (m        ) => { const i = VALUE_MEASURES.indexOf(m); return i < 0 ? VALUE_MEASURES.length : i; };
  return [...values].sort((a, b) => rank(a.measure) - rank(b.measure) || a.measure.localeCompare(b.measure));
}

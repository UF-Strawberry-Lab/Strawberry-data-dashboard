// Built from scripts/export/familySelections.ts by apps/export-web/build.ts. Do not edit.
// View Selections tab (dashboard, admins; Mark, 2026-12-06): for a trial
// (MainStage1 first), one row per family with how many of its seedlings were
// selected, drawn as a horizontal bar, plus the family's category, MTI_A
// percentile and Neo value.
//
//   - Selected: different seedlings with a Select = YES in the trial this
//     season (a seedling selected twice counts once), as the Selections export.
//   - Values: the siblings share one mid-parent estimate, so a family has one
//     MTI_A and one Neo; if they ever differ, the value most seedlings carry
//     wins (ties: the estimate, then the lower value). Shown as on the genotype
//     card (packages/shared genotypeValues.ts): MTI_A as its percentile, Neo
//     as its value.
//   - Pedigree (Mark, 2026-12-06): the female and male parent, each with its
//     own parents (the seedlings' grandparents) as "mother × father", "?"
//     for an unknown one, as on the genotype card's tree.
//   - Order: most selections first, then family name; families with none
//     come after, kept apart by the page.
//
// Data from family_selections() (supabase/migrations/20261206000002_family_selections.sql,
// pedigree from 20261206000003).
// No database code here, so the rules are unit-tested (familySelections.test.ts).

import { valueShown } from './genotypeValues.js?v=1796617014060';

                             
                 
                       
                    
                     
                                                                                                          
              
                                               
                                                                             
                                                                             
           
 

/** One parent of a family: its name, and its own parents as "mother × father" ('' when both are unknown). */
                                                              

                            
                 
                      
                    
                                                                            
                                                              
                                                           
                                               
                                                                                                       
                                                                                                   
                                                                        
 

const byName = (a        , b        ) => a.localeCompare(b, 'en', { numeric: true });

/** A parent and its own parents: "?" for an unknown name; no grandparent line when both are unknown. */
function parentShown(name                           , mother                           , father                           )              {
  return { name: name || '?', parents: mother || father ? `${mother || '?'} × ${father || '?'}` : '' };
}

/** The value most of a family's seedlings carry, for one measure. */
function familyValue(values                      , measure        ) {
  return values.filter((v) => v.measure === measure)
    .sort((a, b) => b.seedlings - a.seedlings || Number(b.estimated) - Number(a.estimated) || a.value - b.value)[0];
}

/** A column the table can be sorted by: 'count' (selections), 'seedlings' (planted), or a measure (MTI_A, Neo). */
                                                           

/**
 * Sort by a numeric column (Mark, 2026-12-06: click a column header; the
 * first click is largest first, the next smallest first). Families with no
 * value (e.g. no MTI_A) always go last; ties by family name.
 */
export function sortFamilyRows(rows             , key               , dir                )              {
  const num = (r           ) => (key === 'count' ? r.count : key === 'seedlings' ? r.seedlings : r.values[key] ?? null);
  return [...rows].sort((a, b) => {
    const x = num(a), y = num(b);
    if (x === null || y === null) return x === y ? byName(a.family, b.family) : x === null ? 1 : -1;
    return (dir === 'desc' ? y - x : x - y) || byName(a.family, b.family);
  });
}

export function familySelectionRows(data              , measures          )                                                                          {
  const most = Math.max(0, ...data.map((f) => new Set(f.selected).size));
  const rows = data.map((f)            => {
    const selected = [...new Set(f.selected)].sort(byName);
    const shown = measures.map((m) => [m, familyValue(f.values, m)]         );
    const p = f.pedigree;
    return {
      family: f.family,
      female: parentShown(p?.female, p?.maternal_grandmother, p?.maternal_grandfather),
      male: parentShown(p?.male, p?.paternal_grandmother, p?.paternal_grandfather),
      category: [...f.categories].sort(byName).join('/'),
      seedlings: Number(f.seedlings),
      selected,
      count: selected.length,
      share: most ? selected.length / most : 0,
      values: Object.fromEntries(shown.map(([m, v]) => [m, v ? valueShown(v) : null])),
      estimated: shown.some(([, v]) => v?.estimated),
    };
  }).sort((a, b) => b.count - a.count || byName(a.family, b.family));
  return {
    selected: rows.filter((r) => r.count > 0),
    none: rows.filter((r) => r.count === 0),
    seedlingsSelected: rows.reduce((n, r) => n + r.count, 0),
  };
}

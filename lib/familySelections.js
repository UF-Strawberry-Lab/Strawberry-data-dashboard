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

import { valueShown } from './genotypeValues.js?v=1796913502919';

                             
                 
                       
                    
                     
                                                                                                          
              
                                               
                                                                             
                                                                             
           
 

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
                                                     

/** What sorting needs from a row: a family row or a genotype row. */
                                                                                                             

/**
 * Sort by a numeric column (Mark, 2026-12-06: click a column header; the
 * first click is largest first, the next smallest first). Rows with no
 * value (e.g. no MTI_A) always go last; ties by name (family or genotype).
 */
export function sortSelectionRows                    (rows     , key         , dir                )      {
  const num = (r   ) => (key === 'count' ? r.count : key === 'seedlings' ? r.seedlings ?? null : r.values[key] ?? null);
  return [...rows].sort((a, b) => {
    const x = num(a), y = num(b);
    if (x === null || y === null) return x === y ? byName(a.name, b.name) : x === null ? 1 : -1;
    return (dir === 'desc' ? y - x : x - y) || byName(a.name, b.name);
  });
}

export function familySelectionRows(data              , measures          )                                                                          {
  const most = Math.max(0, ...data.map((f) => new Set(f.selected).size));
  const rows = data.map((f)            => {
    const selected = [...new Set(f.selected)].sort(byName);
    const shown = measures.map((m) => [m, familyValue(f.values, m)]         );
    const p = f.pedigree;
    return {
      name: f.family,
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

// ---- One row per selected genotype (MainStage2; Mark, 2026-12-06) ----
// In MainStage2 most genotypes have their own measured MTI_A and Neo, so
// siblings differ and a family row would hide that: the tab lists the
// selected genotypes themselves. Selections = how many times it was
// selected (each Select = YES: a person on a day), the bar against the
// most; hover lists who and when. A genotype with no family shows
// "No family" (Mark). Values as on the genotype card; estimated = a
// mid-parent estimate (the page shows it grey).
// Data from genotype_selections() (supabase/migrations/20261206000004_genotype_selections.sql).

export const NO_FAMILY = 'No family';

                               
                   
                        
                          
                                                       
                                                                                       
                                                           
 

                              
                                            
                                                   
                   
                      
                    
                                        
                                                                                        
                                              
                                                                 
                                                                                                 
 

/** "2026-12-02" -> "12/2" */
const monthDay = (iso        ) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

export function genotypeSelectionRows(data                , measures          )                                              {
  const most = Math.max(0, ...data.map((g) => g.selections?.length ?? 0));
  const rows = data.map((g)              => {
    const sel = [...(g.selections ?? [])].sort((a, b) => a.visit_date.localeCompare(b.visit_date) || byName(a.researcher, b.researcher));
    const own = new Map(g.values.map((v) => [v.measure, v]));
    const p = g.pedigree;
    return {
      name: g.genotype,
      family: g.family || NO_FAMILY,
      category: g.category ?? '',
      female: parentShown(p?.female, p?.maternal_grandmother, p?.maternal_grandfather),
      male: parentShown(p?.male, p?.paternal_grandmother, p?.paternal_grandfather),
      values: Object.fromEntries(measures.map((m) => { const v = own.get(m); return [m, v ? valueShown(v) : null]; })),
      estimated: Object.fromEntries(measures.map((m) => [m, own.get(m)?.estimated ?? false])),
      count: sel.length,
      share: most ? sel.length / most : 0,
      by: sel.map((s) => `${monthDay(s.visit_date)} ${s.researcher}`).join(', '),
    };
  }).filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count || byName(a.name, b.name));
  return { rows, selections: rows.reduce((n, r) => n + r.count, 0) };
}

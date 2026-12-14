// Built from scripts/export/selected.ts by apps/export-web/build.ts. Do not edit.
// Selections file (dashboard, Data export -> Selections; Mark, 2026-12-04).
// Replaces the old selections.csv (one row per genotype, from export_data()).
//
// One row per genotype x week in which anyone selected it (Select = YES) or
// marked it CHECK LATER, all weeks of the season, both locations together:
//   Genotype, Week
//   Trial: every trial it was selected (or marked) in that week, each once
//     however many people picked it, A-Z, "; " (Mark, 2026-12-11)
//   Bed, Position: where to find it in the field, as the app names it: the
//     bed in its trial (trial_bed) and the plot position from the stake end.
//     One entry per plot picked, in Trial order, "; " (a shared bed counts
//     for each of its trials)
//   one column per location (Balm, Dover): YES if anyone selected it there
//     that week, else CHECK if anyone marked it CHECK LATER there, else
//     blank, so one location or both shows at a glance (Mark, 2026-12-04:
//     how many times doesn't matter; YES outranks CHECK)
//   Selected_By: who selected it that week, A-Z
//   Check_Later_By: who marked it CHECK LATER that week, A-Z (shows when
//     people disagree: YES in the column, names here)
//   Category and pedigree (parents, grandparents), from the genotype table
//   genotype values (packages/shared genotypeValues.ts, as on the genotype
//     card): an index (INDEX_MEASURES, MTI_A) as its percentile
//     (MTI_A_Percentile, 0-100); a single trait (Neo, and any new one) as its
//     own value (Neo, 0-1). Neo_wk2 (week-2 Neo AUDPC) is the column
//     Neo_Wk2_AUDPC, to 2 decimals (Mark, 2026-12-13). NA: no value.
//     Values_Estimated: YES when a value is a mid-parent estimate, NO when
//     measured, blank when there are none.
//   Notes_<researcher>: that week's notes on the genotype by each admin or
//     student (crew notes left out), "Dover 12/2: text", oldest first,
//     joined " | ". One column per person who wrote any. Before the trait
//     means: the notes matter most (Mark, 2026-12-04).
//   one mean per Flavor / Fruit Quality trait: every score on that genotype
//     that week, at either location, by anyone, selected visit or not (each
//     berry is a score). NA when nobody scored it.
//   Mean_N: the number of scores per trait, averaged over the traits that
//     were scored (an unscored trait doesn't pull it down). A rough idea of
//     how much the means rest on.
//
// Data from export_selections() (latest: 20261211000001_export_selections_trial_bed.sql).
// No database code here, so the rules are unit-tested (selected.test.ts).

import { SELECT_CHECK_LATER, SELECT_YES, weekNumber } from './selections.js?v=1797223688707';
import { INDEX_MEASURES, valueShown } from './genotypeValues.js?v=1797223688707';
import { NA, toCsv } from './format.js?v=1797223688707';

                               
                                                      
                                                                    
                                                                   
                                                                  
                                                                         
                                                                                             
                                                                                                                        
                                                                            
                                                                                                     
                                                                                                                            
              
                                          
                                                             
                                                                             
                                                                             
                                                                                         
      
 

/** Column names for measures whose name in the file differs (Mark, 2026-12-13). */
const COLUMN_NAMES                         = { Neo_wk2: 'Neo_Wk2_AUDPC' };
const measureColumn = (m        ) => COLUMN_NAMES[m] ?? (INDEX_MEASURES.includes(m) ? `${m}_Percentile` : m);
const byName = (a        , b        ) => a.localeCompare(b, 'en', { numeric: true });
/** "2026-12-02" -> "12/2" */
const monthDay = (iso        ) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const round = (x        , places        ) => Number(x.toFixed(places));

export function selectedGenotypesFile(data              )                                                   {
  const weekOf = (date        ) => weekNumber(date, data.season.start_date);
  const key = (genotype        , date        ) => `${genotype}\u0000${weekOf(date)}`;

  // Rows: genotype x week with a YES or a CHECK LATER.
  const rows = new Map                                                 
                                                                                                               
                                                                                          ();   // trial x bed x position
  for (const s of data.selections) {
    const yes = Number(s.value) === SELECT_YES;
    if (!yes && Number(s.value) !== SELECT_CHECK_LATER) continue;
    const k = key(s.genotype, s.visit_date);
    let r = rows.get(k);
    if (!r) rows.set(k, r = { genotype: s.genotype, week: weekOf(s.visit_date), yes: new Set(), check: new Set(), by: new Set(), checkBy: new Set(), places: new Map() });
    (yes ? r.yes : r.check).add(s.location);
    (yes ? r.by : r.checkBy).add(s.researcher);
    for (const t of s.trials ?? []) {
      const place = { trial: t.trial, bed: t.bed, position: s.position ?? null };
      r.places.set(`${place.trial}\u0000${place.bed}\u0000${place.position}`, place);
    }
  }

  const scores = new Map                               ();   // row key -> trait -> values
  for (const s of data.scores) {
    const k = key(s.genotype, s.visit_date);
    if (!rows.has(k)) continue;
    if (!scores.has(k)) scores.set(k, new Map());
    const t = scores.get(k) ;
    if (!t.has(s.trait)) t.set(s.trait, []);
    t.get(s.trait) .push(Number(s.value));
  }

  const notes = new Map                           ();        // row key -> notes, oldest first
  for (const n of [...data.notes].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    const k = key(n.genotype, n.visit_date);
    if (!rows.has(k) || !n.text.trim()) continue;
    if (!notes.has(k)) notes.set(k, []);
    notes.get(k) .push(n);
  }
  const noteAuthors = [...new Set([...notes.values()].flat().map((n) => n.researcher))].sort(byName);

  const genotypes = new Map(data.genotypes.map((g) => [g.name, g]));
  const measures = [...data.measures].sort((a, b) =>
    Number(!INDEX_MEASURES.includes(a)) - Number(!INDEX_MEASURES.includes(b)) || byName(a, b));   // indexes first

  const header = ['Genotype', 'Week', 'Trial', 'Bed', 'Position', ...data.locations, 'Selected_By', 'Check_Later_By', 'Category',
    'Female', 'Male', 'Maternal_Grandmother', 'Maternal_Grandfather', 'Paternal_Grandmother', 'Paternal_Grandfather',
    ...measures.map(measureColumn), 'Values_Estimated',
    ...noteAuthors.map((r) => `Notes_${r}`), ...data.traits, 'Mean_N'];

  const out = [...rows.entries()]
    .sort(([, a], [, b]) => (a.week ?? -Infinity) - (b.week ?? -Infinity) || byName(a.genotype, b.genotype))
    .map(([k, r]) => {
      const g = genotypes.get(r.genotype);
      const values = new Map((g?.values ?? []).map((v) => [v.measure, v]));
      const traitScores = data.traits.map((t) => scores.get(k)?.get(t) ?? []);
      const counts = traitScores.map((v) => v.length).filter((n) => n > 0);
      const rowNotes = notes.get(k) ?? [];
      const places = [...r.places.values()].sort((a, b) => byName(a.trial, b.trial)
        || byName(a.bed ?? '', b.bed ?? '') || (a.position ?? 0) - (b.position ?? 0));
      return [
        r.genotype, r.week !== null ? `Week_${r.week}` : NA,
        places.length ? [...new Set(places.map((p) => p.trial))].join('; ') : NA,
        places.length ? places.map((p) => p.bed ?? NA).join('; ') : NA,
        places.length ? places.map((p) => p.position ?? NA).join('; ') : NA,
        ...data.locations.map((l) => (r.yes.has(l) ? 'YES' : r.check.has(l) ? 'CHECK' : null)),
        [...r.by].sort(byName).join('; '),
        [...r.checkBy].sort(byName).join('; '),
        g?.category ?? null,
        g?.female_parent ?? null, g?.male_parent ?? null,
        g?.maternal_grandmother ?? null, g?.maternal_grandfather ?? null,
        g?.paternal_grandmother ?? null, g?.paternal_grandfather ?? null,
        ...measures.map((m) => {
          const v = values.get(m);
          return v ? valueShown(v) ?? NA : NA;
        }),
        values.size ? ([...values.values()].some((v) => v.estimated) ? 'YES' : 'NO') : null,
        ...noteAuthors.map((a) => rowNotes.filter((n) => n.researcher === a)
          .map((n) => `${n.location} ${monthDay(n.visit_date)}: ${n.text.trim()}`).join(' | ')),
        ...traitScores.map((v) => (v.length ? round(v.reduce((a, b) => a + b, 0) / v.length, 2) : NA)),
        counts.length ? round(counts.reduce((a, b) => a + b, 0) / counts.length, 1) : 0,
      ];
    });

  return { csv: toCsv(header, out), rows: out.length, genotypes: new Set(out.map((r) => r[0])).size };
}

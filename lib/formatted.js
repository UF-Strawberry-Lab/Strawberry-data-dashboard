// Built from scripts/export/formatted.ts by apps/export-web/build.ts. Do not edit.
// Formatted trial data (dashboard, Data export; Mark, 2026-11-17): files laid
// out the way a trial's researchers asked for, built from export_formatted()
// (supabase/migrations/20261117000013_export_formatted.sql).
//
// Phyto: one row per plot for the whole trial map, scored or not:
//   Rep, Bed (within the rep), Position, Genotype, Stake,
//   Plants        plants actually planted (plants per plot minus not planted)
//   Dead_Week0, Dead_Week1, ...   plants dead at the end of that week (a Dead
//                 mark stays until someone revives the plant, so the count
//                 only goes down when a plant is revived; not-planted plants
//                 never count; Dying is not counted). One column per season
//                 week up to the current one.
//   Researcher    who scored the plot (Mark, 2026-11-18): the people whose Dead
//                 marks count today (the latest per plant, so a mark someone
//                 later changed drops out) and anyone who left a note; "; "
//                 between names, A-Z. Blank when nobody marked or noted it:
//                 swiping past a plot saves nothing.
//   Comment       the plot's notes, oldest first, joined with "; "
//   Plot_ID       the raw export's key (Location-Block-Field_Bed-Position)
//
// Phyto, Catalina format (Mark, 2026-11-20): the same rows and columns, but
// one column per rating, named by its date (M/D/YYYY), instead of Dead_WeekN:
//   * a rating = a week in which anyone rated the trial: the paper sheet's
//     DeadPlants counts (10/26, 11/4, 11/11-12) or the app's Dead/Dying marks;
//     the column takes the week's most common rating day (by plots rated;
//     a tie goes to the earlier day), so 11/11 and 11/12 make one column;
//   * the first column = plants dead at that rating; every later column = the
//     NEW dead since the rating before (dead then minus dead before). Below
//     zero is kept (Mark: e.g. a revived plant, or a paper count higher than
//     the field), so the columns add up to the plot's dead at the last rating;
//   * dead at a rating: the plot's paper count that week if it has one (the
//     sheet's dead plants so far; the latest that week), else its Dead marks
//     as in the Phyto file (dead at the end of that week).
//
// CGS plot visits (Mark, 2026-12-08): the raw export's plot_visits.csv for
// CGS alone, all weeks. Every CGS trait is plot-level, so scores.csv would
// hold only the Dead census rows; this file leaves it out. Built from
// export_data(), like Raw trial data, not from export_formatted(). Rep and
// Rep_Bed after Trial_Bed (Mark, 2026-12-08): the bed as the app names it,
// "Rep 2 · Bed 1" (CGS Trial_Bed 5 = Rep 2, Rep_Bed 1).
//
// Runners, CGS and CGSGA (Mark, 2026-12-10): one file per trial. One row per
// plot of the trial map, counted or not, in trial order (Trial_Bed, Rep,
// Rep_Bed, Position, Genotype, Stake, ..., Dead, Plot_ID), then one column
// per week in which anyone counted runners in the trial, named by the week's
// most common counting day (M/D/YYYY; a tie goes to the earlier day), as in
// the Catalina format. A cell = the plot's average Runners count that week
// (every live count that week, any day, any researcher; at most 2 decimals);
// NA when nobody counted it that week, or when the plant stood dead at the
// end of that week (a count on a dead plant is dropped). No other math.
// Dead = 1 when the plant stands dead today (every planted plant: the latest
// Dead mark per plant, by anyone, as in the Phyto file; Dying doesn't
// count), else 0. Rows and Dead from export_formatted(); counts from
// export_data() (source 'map+raw': the dashboard reads both).
//
// Flavor & Fruit Quality (Mark, 2026-12-10): every trial the person may
// export except CGS (its CGS quality group shares Firmness), all season, in
// one file. One row per berry per plot visit (plot x researcher x day) with
// at least one Flavor or Fruit Quality score: Plot_ID, Visit_ID, Trial,
// Trial_Bed, Position, Stake, Genotype, Researcher, Date, Week, Berry, the
// nine traits (NA = not scored on that berry), then the plot visit's Comment
// (its notes, oldest first, " | " between, as in plot_visits.csv) and Select
// (YES / NO / CHECK_LATER; blank if not set), repeated on each berry of the
// visit. Rows in field order (trial, day, researcher, bed, position, berry).
// Built from export_data() (source 'raw', trial null = every trial).
//
// No database code here, so the rules are unit-tested (formatted.test.ts).

import { latestMarks, marksDead } from './marks.js?v=1797344122367';
import { selectLabel, weekDates, weekNumber } from './selections.js?v=1797344122367';
import { buildExport, expandExport, NA, plotId, SELECT_TRAIT, TIME_ZONE, toCsv, usDate, usTimestamp, visitId, weekLabel,                                      } from './format.js?v=1797344122367';
import { deadPlants, plantedPlants } from './census.js?v=1797344122367';

export { plantedPlants };

                                
                                                                                          
                                                                                            
                                                    
 
                                
                                                                             
                                                              
 
/** A plot-level dead count from the paper sheet (trait DeadPlants: dead plants so far). */
                                                                                                           
                                                                                                                            
                                
                
                                                      
                                                                         
                                                                                       
 

/** A formatted file's text and the line the dashboard shows after saving it. */
                                                               

/**
 * A formatted file: its trial, its file name, where its data comes from
 * ('formatted' = export_formatted(trial); 'raw' = export_data([trial]), all
 * weeks, as Raw trial data; 'map+raw' = both) and the function that writes it.
 * A 'raw' file with trial null reads every trial the person may export,
 * except those in exclude.
 */
                    
                                                                                                                      
                                                                                                                                          
                                                                                                                                                      

const plotsSummary = (r                                )                => ({ csv: r.csv, summary: `${r.plots} plots.` });

/** The Flavor group's and the Fruit Quality group's traits (docs/traits.md). */
export const FLAVOR_QUALITY_TRAITS = ['Flavor', 'Sweetness', 'Sourness', 'Astringency', 'Lactone', 'Furaneol', 'Firmness', 'SkinToughness', 'InternalColor'];
/** Trials left out: CGS scores Firmness in its own CGS quality group (Mark, 2026-12-10). */
export const FLAVOR_QUALITY_EXCLUDE = ['CGS'];

/** The formatted files, by the name listed on the dashboard. */
// The plain Phyto file (phytoFile, Dead_WeekN) is off the list (Mark,
// 2026-12-03: not very useful next to the Catalina format). To bring it back:
//   Phyto: { trial: 'Phyto', file: 'Phyto_formatted', source: 'formatted', build: (d, today) => plotsSummary(phytoFile(d, today)) },
export const FORMATS                         = {
  'Phyto (Catalina format)': { trial: 'Phyto', file: 'Phyto_Catalina', source: 'formatted', build: (d, today) => plotsSummary(catalinaFile(d, today)) },
  'CGS (yield/quality)': { trial: 'CGS', file: 'CGS_yield_quality', source: 'raw', build: (d) => plotVisitsOnly(d) },
  'CGS (runners)': { trial: 'CGS', file: 'CGS_runners', source: 'map+raw', build: (m, d, today) => runnersFile(m, d, today) },
  'CGSGA (runners)': { trial: 'CGSGA', file: 'CGSGA_runners', source: 'map+raw', build: (m, d, today) => runnersFile(m, d, today) },
  'Flavor & Fruit Quality (all trials)': { trial: null, exclude: FLAVOR_QUALITY_EXCLUDE, file: 'Flavor_Fruit_Quality', source: 'raw', build: (d) => flavorQualityFile(d) },
};

/** The trials the Flavor & Fruit Quality file reads: every trial this person may export, minus the excluded ones. */
export function formatTrials(format                                              , mine          )           {
  return format.trial !== null ? [format.trial] : mine.filter((t) => !(format.exclude ?? []).includes(t));
}

/**
 * Flavor & Fruit Quality: one row per scored berry per plot visit, with the
 * visit's Comment and Select. See the top of this file.
 */
export function flavorQualityFile(sent                             )                {
  const data = expandExport(sent);
  const start = data.season.start_date;
  const wanted = new Set(FLAVOR_QUALITY_TRAITS);
  const traits = FLAVOR_QUALITY_TRAITS;   // columns: Flavor group, then Fruit Quality
  const excluded = (r                    ) => r.trials.split(';').some((t) => FLAVOR_QUALITY_EXCLUDE.includes(t.trim()));

                                            
  const berries = new Map                                                                   ();   // key: visit|berry; at = earliest score on the berry
  const selectOf = new Map                ();   // visit -> Select
  for (const s of data.scores) {
    if (excluded(s)) continue;
    if (s.replicate === null && s.plant_number === null && s.trait === SELECT_TRAIT) selectOf.set(visitId(s), Number(s.value));
    if (s.replicate === null || !wanted.has(s.trait)) continue;
    const key = `${visitId(s)}|${s.replicate}`;
    const at = new Date(s.observed_at).getTime();
    const b = berries.get(key) ?? berries.set(key, { first: s, at, values: new Map() }).get(key) ;
    b.values.set(s.trait, Number(s.value));
    if (at < b.at) b.at = at;
  }
  const notesOf = new Map                             ();
  for (const n of data.notes) if (!excluded(n)) notesOf.set(visitId(n), [...(notesOf.get(visitId(n)) ?? []), n]);
  const comment = (visit        ) => (notesOf.get(visit) ?? [])
    .sort((a, b) => a.created_at.localeCompare(b.created_at)).map((n) => n.text.trim()).filter(Boolean).join(' | ');

  const rows = [...berries.values()]
    .sort(({ first: a }, { first: b }) => a.trials.localeCompare(b.trials) || a.visit_date.localeCompare(b.visit_date) ||
      a.researcher.localeCompare(b.researcher) || a.block.localeCompare(b.block) || a.field_bed - b.field_bed ||
      a.position - b.position || a.replicate  - b.replicate )
    .map(({ first: f, at, values }) => {
      const visit = visitId(f);
      const select = selectOf.get(visit);
      return [
        plotId(f), visit, f.trials, f.trial_bed || NA, f.position, f.stake_label, f.genotype, f.researcher,
        Number.isNaN(at) ? NA : usTimestamp(new Date(at), TIME_ZONE), usDate(f.visit_date), weekLabel(f.visit_date, start), f.replicate,
        ...traits.map((t) => values.get(t) ?? NA),
        comment(visit), select === undefined ? '' : selectLabel(select).replace(' ', '_'),
      ];
    });
  const header = ['Plot_ID', 'Visit_ID', 'Trial', 'Trial_Bed', 'Position', 'Stake', 'Genotype', 'Researcher', 'Timestamp', 'Date', 'Week', 'Berry', ...traits, 'Comment', 'Select'];
  const visits = new Set(rows.map((r) => r[1])).size;
  const trials = new Set(rows.map((r) => r[2])).size;
  return { csv: toCsv(header, rows), summary: `${rows.length} berries from ${visits} plot visits in ${trials} trials.` };
}

/** The trait the runners files read. */
export const RUNNERS_TRAIT = 'Runners';

/**
 * Runners (CGS, CGSGA): one row per plot of the trial map, one column per
 * week with runner counts, each cell the plot's average count that week (NA =
 * not counted, or dead at the end of the week), and a Dead flag (dead today).
 * See the top of this file.
 */
export function runnersFile(map               , raw                             , today        )                {
  const start = map.season.start_date;
  const onMap = new Map(map.plots.map((p) => [plotId(p), p]));
  const marksBy = new Map                         ();
  for (const m of map.marks) marksBy.set(m.plot_id, [...(marksBy.get(m.plot_id) ?? []), m]);
  /** Every planted plant of the plot stands dead on that day. */
  const deadOnDay = (p               , day        ) => {
    const planted = plantedPlants(p).length;
    return planted > 0 && deadOn(p, marksBy.get(p.id) ?? [], day) >= planted;
  };

  // Columns: the weeks with runner counts on the map's plots (no season start date: one per day).
  const counts = expandExport(raw).scores.filter((s) => s.trait === RUNNERS_TRAIT && s.replicate === null && s.plant_number === null && onMap.has(plotId(s)));
  const weekOf = (day        ) => String(weekNumber(day, start) ?? day);
  const weekEnd = (week        ) => (start ? weekDates(Number(week), start) .end : week);
  const plotsByDay = new Map                     ();
  for (const c of counts) (plotsByDay.get(c.visit_date) ?? plotsByDay.set(c.visit_date, new Set()).get(c.visit_date) ).add(plotId(c));
  const weeks = new Map                                        ();   // week -> the day naming its column
  for (const [day, ps] of [...plotsByDay].sort(([a], [b]) => a.localeCompare(b))) {
    const w = weeks.get(weekOf(day));
    if (!w || ps.size > w.plots) weeks.set(weekOf(day), { day, plots: ps.size });
  }
  const cols = [...weeks].sort(([, a], [, b]) => a.day.localeCompare(b.day));

  // Cells: the average of the plot's counts that week.
  const sums = new Map                                    ();   // key: plot|week
  for (const c of counts) {
    const key = `${plotId(c)}|${weekOf(c.visit_date)}`;
    const s = sums.get(key) ?? sums.set(key, { sum: 0, n: 0 }).get(key) ;
    s.sum += Number(c.value);
    s.n++;
  }
  const cell = (p               , week        ) => {
    const s = sums.get(`${plotId(p)}|${week}`);
    if (!s || deadOnDay(p, weekEnd(week))) return NA;
    return Math.round((s.sum / s.n) * 100) / 100;
  };

  // Rows: the map, already in trial order (trial bed, then position).
  const rows = map.plots.map((p) => [
    p.trial_bed || NA, p.rep || NA, p.bed ?? NA, p.position, p.genotype, p.stake_label,
    ...cols.map(([w]) => cell(p, w)), deadOnDay(p, today) ? 1 : 0, plotId(p),
  ]);
  const header = ['Trial_Bed', 'Rep', 'Rep_Bed', 'Position', 'Genotype', 'Stake', ...cols.map(([, c]) => usDate(c.day)), 'Dead', 'Plot_ID'];
  const dead = rows.filter((r) => r.at(-2) === 1).length;
  return { csv: toCsv(header, rows), summary: `${rows.length} plots (${dead} dead), ${cols.length} weeks of runner counts.` };
}

/**
 * The raw export's plot_visits.csv alone (CGS plot visits), with Rep and
 * Rep_Bed after Trial_Bed. The Dead census only feeds scores.csv, so it is
 * dropped before building (saves the work).
 */
export function plotVisitsOnly(data                             )                {
  const r = buildExport({ ...data, census: undefined }, { repColumns: true });
  const csv = r.files['plot_visits.csv'];
  const visits = csv.trimEnd().split('\r\n').length - 1;
  return { csv, summary: `${visits} plot visits (${r.scores} scores, ${r.notes} notes).` };
}

/**
 * Plants dead in one plot on a day (marks up to and including that day): the
 * latest Dead mark per plant, by anyone. A whole-plot Dead mark counts every
 * planted plant. Not-planted plants never count. (Same rule as the raw
 * export's Dead census: deadPlants in census.ts.)
 */
export function deadOn(plot               , marks                 , day        )         {
  return deadPlants(plot, marks.filter((m) => m.plot_id === plot.id), day).size;
}

/**
 * Who scored a plot, up to a day: whoever made the Dead marks that stand
 * (latest per plant, by anyone; a revive counts, Dying doesn't) plus whoever
 * left a non-empty note. Names A-Z, each once, joined "; ".
 */
export function plotResearchers(plot               , marks                 , notes                 , day        )         {
  const dead = marks
    .filter((m) => m.plot_id === plot.id && marksDead({ name: m.trait, carriesForward: true }) && m.visit_date <= day)
    .map((m) => ({ traitId: m.trait, plantNumber: m.plant_number || null, value: m.value, visitDate: m.visit_date,
      observedAt: m.observed_at, deleted: false, researcher: m.researcher }));
  const names = new Set(latestMarks(dead).map((m) => m.researcher));
  for (const n of notes) if (n.plot_id === plot.id && n.visit_date <= day && n.text.trim()) names.add(n.researcher);
  return [...names].sort((a, b) => a.localeCompare(b)).join('; ');
}

/** Season weeks from Week 0 to the current week (none if the start date is unset). */
export function weeksSoFar(seasonStart               , today        )           {
  const now = weekNumber(today, seasonStart);
  return now === null ? [] : Array.from({ length: now + 1 }, (_, k) => k);
}

/** One column of the Catalina format: a rated week and the day that names it. */
                                                     

/**
 * The trial's ratings, oldest first: every week with a paper count or a
 * Dead/Dying mark, named by its most common day (plots rated that day; a tie
 * goes to the earlier day). Weeks unknown (no start date): none.
 */
export function ratings(data               )           {
  const start = data.season.start_date;
  const plotsByDay = new Map                     ();
  const add = (plot        , day        ) => { (plotsByDay.get(day) ?? plotsByDay.set(day, new Set()).get(day) ).add(plot); };
  for (const c of data.counts ?? []) add(c.plot_id, c.visit_date);
  for (const m of data.marks) add(m.plot_id, m.visit_date);
  const best = new Map                                        ();
  for (const [day, plots] of [...plotsByDay].sort(([a], [b]) => a.localeCompare(b))) {
    const week = weekNumber(day, start);
    if (week === null) continue;
    const b = best.get(week);
    if (!b || plots.size > b.plots) best.set(week, { day, plots: plots.size });
  }
  return [...best].sort(([a], [b]) => a - b).map(([week, b]) => ({ week, day: b.day }));
}

/** Phyto, Catalina format: dead at the first rating, then the new dead at each later one. */
export function catalinaFile(data               , today        )                                 {
  const start = data.season.start_date;
  const cols = ratings(data);
  const weekEnd = (n        ) => weekDates(n, start) .end;
  const notesBy = new Map                         ();
  for (const n of data.notes) if (n.text.trim()) notesBy.set(n.plot_id, [...(notesBy.get(n.plot_id) ?? []), n]);
  const marksBy = new Map                         ();
  for (const m of data.marks) marksBy.set(m.plot_id, [...(marksBy.get(m.plot_id) ?? []), m]);
  // Paper count per plot and week: the latest that week.
  const countBy = new Map                        ();
  for (const c of data.counts ?? []) {
    const key = `${c.plot_id}|${weekNumber(c.visit_date, start)}`;
    const had = countBy.get(key);
    if (!had || `${c.visit_date}${c.observed_at}` > `${had.visit_date}${had.observed_at}`) countBy.set(key, c);
  }
  const header = ['Rep', 'Bed', 'Position', 'Genotype', 'Stake', 'Plants', ...cols.map((r) => usDate(r.day)), 'Researcher', 'Comment', 'Plot_ID'];
  const rows = data.plots.map((p) => {
    const marks = marksBy.get(p.id) ?? [];
    const dead = cols.map((r) => {
      const c = countBy.get(`${p.id}|${r.week}`);
      return c ? Number(c.value) : deadOn(p, marks, weekEnd(r.week));
    });
    const comment = (notesBy.get(p.id) ?? [])
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((n) => n.text.trim().replace(/\s+/g, ' '))
      .join('; ');
    return [
      p.rep ?? '', p.bed ?? '', p.position, p.genotype, p.stake_label, plantedPlants(p).length,
      ...dead.map((d, k) => (k === 0 ? d : d - dead[k - 1] )),
      plotResearchers(p, marks, notesBy.get(p.id) ?? [], today), comment, plotId(p),
    ];
  });
  return { csv: toCsv(header, rows), plots: rows.length };
}

/** Phyto: one row per plot, the whole trial map. */
export function phytoFile(data               , today        )                                 {
  const weeks = weeksSoFar(data.season.start_date, today);
  const weekEnd = (n        ) => weekDates(n, data.season.start_date) .end;
  const notesBy = new Map                         ();
  for (const n of data.notes) {
    if (!n.text.trim()) continue;
    notesBy.set(n.plot_id, [...(notesBy.get(n.plot_id) ?? []), n]);
  }
  const marksBy = new Map                         ();
  for (const m of data.marks) marksBy.set(m.plot_id, [...(marksBy.get(m.plot_id) ?? []), m]);

  const header = ['Rep', 'Bed', 'Position', 'Genotype', 'Stake', 'Plants', ...weeks.map((n) => `Dead_Week${n}`), 'Researcher', 'Comment', 'Plot_ID'];
  const rows = data.plots.map((p) => {
    const marks = marksBy.get(p.id) ?? [];
    const comment = (notesBy.get(p.id) ?? [])
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((n) => n.text.trim().replace(/\s+/g, ' '))
      .join('; ');
    return [
      p.rep ?? '', p.bed ?? '', p.position, p.genotype, p.stake_label, plantedPlants(p).length,
      ...weeks.map((n) => deadOn(p, marks, weekEnd(n))),
      plotResearchers(p, marks, notesBy.get(p.id) ?? [], today), comment, plotId(p),
    ];
  });
  return { csv: toCsv(header, rows), plots: rows.length };
}

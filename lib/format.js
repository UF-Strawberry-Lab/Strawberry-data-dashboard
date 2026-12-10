// Built from scripts/export/format.ts by apps/export-web/build.ts. Do not edit.
// Turns database rows into the two export files (rules in CLAUDE.md, Export):
//
//   scores.csv       one row per plot x researcher x visit date x berry (or plant),
//                    one column per berry/plant trait. No Comment/Select.
//   plot_visits.csv  one row per plot x researcher x visit date, with plot-level
//                    traits, Comment (all notes, oldest first) and Select.
//
// Both carry Plot_ID (location-block-field_bed-position, e.g. "Balm-S3-74-12")
// and Visit_ID (Plot_ID + date + researcher), so they join without confusing
// the same genotype in another plot.
//
// Trials with dead_census on (Phyto) also get a Dead row for every planted
// plant in each rated week (census.ts).
//
// No database code here, so these rules are unit-tested (format.test.ts).

import { selectLabel, weekNumber } from './selections.js?v=1796916051735';
import { choicesText } from './traits.js?v=1796916051735';
import { CHECKED, censusRows, NOT_PLANTED,                 } from './census.js?v=1796916051735';

/** One live (not cleared) score, joined to its plot, bed and trait. */
                           
                                                                                                                  
                                                                       
                                                                                                   
                                                                                                                                  
                                                                                                                                 
                                                                        
                                                                                                                      
                                                                                                          
 

/** One live note, joined the same way. */
                          
                                                                       
                                                        
                                                               
                                               
                                                                         
 

                                
                                                                      
                                                                                           
                                                                    
                                                                                           
                                                                                                
                                                                        
                                                                                                                        
                                                                                                                                  
                                                                                                                         
 

export const NA = 'NA';

export const plotId = (r                                                                          ) =>
  `${r.location}-${r.block}-${r.field_bed}-${r.position}`;
export const visitId = (r                    ) => `${plotId(r)}_${r.visit_date}_${r.researcher}`;

/** "2026-11-09" -> "11/9/2026" */
export function usDate(isoDate        )         {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${m}/${d}/${y}`;
}

/** A moment -> "11/9/2026 10:53:43 AM" in the given time zone. */
export function usTimestamp(when      , timeZone        )         {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true,
  }).formatToParts(when).map((p) => [p.type, p.value]));
  return `${parts.month}/${parts.day}/${parts.year} ${parts.hour}:${parts.minute}:${parts.second} ${parts.dayPeriod}`;
}

/**
 * Week number: Week_1 is the Sunday-to-Saturday week that contains
 * the season start date, Week_0 the week before, Week_-1 the one before that,
 * and so on. NA only if the start date isn't set.
 */
export function weekLabel(visitDate        , seasonStart               )         {
  const week = weekNumber(visitDate, seasonStart);   // same rule the app uses for selection flags
  return week !== null ? `Week_${week}` : NA;
}

/** CSV cell: quoted only when needed; quotes inside are doubled. */
export function csvCell(v                                    )         {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header          , rows                              )         {
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/**
 * Position counted the way the trial is read (Mark, 2026-11-20): odd trial
 * beds from the stake end (= position), even trial beds from the far end
 * (the bed's last plot = 1). A shared bed whose trial beds are odd in one
 * trial and even in the other, or an unknown trial bed, gives NA.
 */
export function snakedPosition(trialBed                           , position        , lastPosition                           )                  {
  const beds = (trialBed ?? '').split(';').map((b) => Number(b.trim())).filter((b) => b !== 0 && Number.isInteger(b));
  if (!beds.length || new Set(beds.map((b) => b % 2)).size > 1) return NA;
  if (beds[0]  % 2 === 1) return position;
  return lastPosition ? lastPosition + 1 - position : NA;
}
/** Trial_Bed, Position, Position_Snaked: written after Trial in both raw files. */
const where = (r                    ) => [r.trial_bed || NA, r.position, snakedPosition(r.trial_bed, r.position, r.bed_last_position)];
const WHERE = ['Trial_Bed', 'Position', 'Position_Snaked'];
/** A per-trial value ("2", "2;1"); NA when every trial's part is blank. */
const perTrial = (v                           ) => (v ?? '').replace(/;/g, '').trim() === '' ? NA : v ;
/** WHERE with Rep and Rep_Bed after Trial_Bed (the app's "Rep 2 · Bed 1"). */
const whereWithRep = (r                    ) => { const [bed, ...rest] = where(r); return [bed, perTrial(r.rep), perTrial(r.rep_bed), ...rest]; };
const WHERE_WITH_REP = ['Trial_Bed', 'Rep', 'Rep_Bed', 'Position', 'Position_Snaked'];

const score = (v                    , label         , boxes         ) =>
  v === undefined ? NA : boxes !== undefined ? choicesText(boxes, Number(v)) : `${label ?? ''}${Number(v)}`;
const earliest = (dates                 ) => {
  const known = dates.filter((d)            => d !== null);
  return known.length ? new Date(Math.min(...known.map((d) => d.getTime()))) : null;
};
const timestamp = (when             , timeZone        ) => (when ? usTimestamp(when, timeZone) : NA);
const fieldOrder = (a                    , b                    ) =>
  a.trials.localeCompare(b.trials) || a.visit_date.localeCompare(b.visit_date) || a.researcher.localeCompare(b.researcher) ||
  a.block.localeCompare(b.block) || a.field_bed - b.field_bed || a.position - b.position;

/** scores.csv: berry- and plant-level scores, one row per berry or plant. */
export function scoresFile(scores            , o               )         {
  const groups = new Map                    ();
  for (const s of scores) {
    if (s.replicate === null && s.plant_number === null) continue;   // plot-level: goes in plot_visits
    const key = `${visitId(s)}|${s.replicate ?? ''}|${s.plant_number ?? ''}`;
    (groups.get(key) ?? groups.set(key, []).get(key) ).push(s);
  }
  const rows = [...groups.values()]
    .sort((a, b) => fieldOrder(a[0] , b[0] ) || (a[0] .replicate ?? 0) - (b[0] .replicate ?? 0) || (a[0] .plant_number ?? 0) - (b[0] .plant_number ?? 0))
    .map((g) => {
      const f = g[0] ;
      const byTrait = new Map(g.map((s) => [s.trait, s.value]));
      return [
        plotId(f), visitId(f), f.stake_label, f.genotype, f.trials, ...where(f),
        timestamp(earliest(g.map((s) => s.observed_at)), o.timeZone), usDate(f.visit_date),
        o.season.replace('-', '_'), f.location, weekLabel(f.visit_date, o.seasonStart), f.researcher,
        f.replicate ?? NA, f.plant_number ?? NA,
        ...o.berryPlantTraits.map((t) => score(byTrait.get(t), o.labels?.[t], o.choices?.[t])),
      ];
    });
  return toCsv(['Plot_ID', 'Visit_ID', 'Stake', 'Genotype', 'Trial', ...WHERE, 'Timestamp', 'Date', 'Season', 'Location', 'Week',
    'Researcher', 'Berry', 'Plant', ...o.berryPlantTraits], rows);
}

/** plot_visits.csv: one row per plot visit (any score or note), with Comment and Select. */
export function plotVisitsFile(scores            , notes           , o               )         {
  const visits = new Map                                                                                                                                                       ();
  const visit = (r                    ) => {
    const id = visitId(r);
    let v = visits.get(id);
    if (!v) visits.set(id, v = { first: r, times: [], plot: new Map(), notes: [], berries: new Set(), plants: new Set() });
    return v;
  };
  for (const s of scores) {
    const v = visit(s);
    v.times.push(s.observed_at);
    if (s.replicate !== null) v.berries.add(s.replicate);
    else if (s.plant_number !== null) v.plants.add(s.plant_number);
    else v.plot.set(s.trait, s.value);
  }
  for (const n of notes) {
    const v = visit(n);
    v.times.push(n.created_at);
    v.notes.push(n);
  }
  const rows = [...visits.values()].sort((a, b) => fieldOrder(a.first, b.first)).map((v) => {
    const f = v.first;
    const select = v.plot.get(o.selectTrait);
    const comment = v.notes.sort((a, b) => a.created_at.getTime() - b.created_at.getTime()).map((n) => n.text.trim()).filter(Boolean).join(' | ');
    return [
      plotId(f), visitId(f), f.stake_label, f.genotype, f.trials, ...(o.repColumns ? whereWithRep(f) : where(f)),
      timestamp(earliest(v.times), o.timeZone), usDate(f.visit_date),
      o.season.replace('-', '_'), f.location, weekLabel(f.visit_date, o.seasonStart), f.researcher,
      v.berries.size, v.plants.size,
      ...o.plotTraits.map((t) => score(v.plot.get(t), o.labels?.[t], o.choices?.[t])),
      comment,
      select === undefined ? '' : selectLabel(Number(select)).replace(' ', '_'),   // YES, NO, CHECK_LATER
    ];
  });
  return toCsv(['Plot_ID', 'Visit_ID', 'Stake', 'Genotype', 'Trial', ...(o.repColumns ? WHERE_WITH_REP : WHERE), 'Timestamp', 'Date', 'Season', 'Location', 'Week',
    'Researcher', 'Berries_Scored', 'Plants_Scored', ...o.plotTraits, 'Comment', 'Select'], rows);
}

// ---- the whole export, from what the database function export_rows() returns ----
// Used by npm run export and by the export web page (apps/export-web), so both
// write the same files.

/** Every row joined to its plot: the layout buildExport works on. Times are ISO text. */
                             
                                                                  
                                                                                                            
                                                                                                                      
                                                                      
                                                                  
                                                                                       
 

/** A table sent as its column names once, then one list of values per row. */
                                                                   

/** A plot's label, sent once (export_rows since 20261208000002). */
                           
                                                                                                        
                                                                                                                    
                                                                         
 

/**
 * What public.export_rows() / export_data() return since 2026-12-08
 * (20261208000002): each plot once, and scores, notes and census activity as
 * tables that point to their plot by plot_id. Much smaller than ExportData
 * (CGS all weeks: 27 MB before).
 */
                                 
                               
                               
                    
                                                                                                             
                                                                           
            
                                                                                                                         
                               
                                                                      
    
 

/** A table's rows as objects ({ column: value }). */
export function tableRows(t           )                            {
  return t.rows.map((r) => Object.fromEntries(t.columns.map((c, i) => [c, r[i]])));
}

/**
 * Puts each plot's label back on the rows that point to it, giving the
 * layout buildExport works on. The old layout (every row already joined)
 * passes through unchanged, so the page works before and after the database
 * change. A row pointing to a plot that wasn't sent stops the export (it
 * would otherwise be written without its plot).
 */
export function expandExport(data                             )             {
  if (!('plots' in data)) return data;
  const plots = new Map(data.plots.map((p) => [p.plot_id, p]));
  const plotOf = (id         )           => {
    const p = plots.get(String(id));
    if (!p) throw new Error(`The export points to plot ${String(id)}, which it didn't send. Nothing was saved.`);
    return p;
  };
  const joined =    (t           ) => tableRows(t).map((r) => ({ ...plotOf(r.plot_id), ...r })     );
  const census = data.census && {
    plots: data.census.plots.map((c) => ({ ...plotOf(c.plot_id), ...c })),
    marks: data.census.marks,
    activity: tableRows(data.census.activity).map((a) => {
      const p = plotOf(a.plot_id);
      return { ...a, bed_id: p.bed_id, position: p.position }                                  ;
    }),
  };
  return {
    season: data.season, traits: data.traits,
    scores: joined                              (data.scores),
    notes: joined                             (data.notes),
    ...(census ? { census } : {}),
  };
}

export const TIME_ZONE = 'America/New_York';
export const SELECT_TRAIT = 'Select';

/** scores.csv and plot_visits.csv, plus counts for the summary line. scores.csv also gets the Dead census rows. */
export function buildExport(sent                             , extra                                    = {})                                                                                                {
  const data = expandExport(sent);
  const scores             = data.scores.map((s) => ({ ...s, observed_at: new Date(s.observed_at) }));
  const notes            = data.notes.map((n) => ({ ...n, created_at: new Date(n.created_at) }));
  // Trait columns: every active trait of that kind, plus any other trait that
  // has scores of that kind (e.g. a legacy trait, or a per-trial override).
  const usedAs = (plot         ) => new Set(scores
    .filter((s) => plot === (s.replicate === null && s.plant_number === null)).map((s) => s.trait));
  const berryPlantUsed = usedAs(false);
  const plotUsed = usedAs(true);
  const census = censusRows(data.census, scores, data.season.start_date);
  // A QR trait (NIR code, value_type 'qr') is never saved: no column.
  const columnTraits = data.traits.filter((t) => t.value_type !== 'qr');
  const berryPlantTraits = columnTraits.filter((t) => (t.active && t.scoring_unit !== 'plot') || berryPlantUsed.has(t.name)).map((t) => t.name);
  if (census.length) berryPlantTraits.push(NOT_PLANTED, CHECKED);   // last columns, only in exports with a Dead census trial
  const plotTraits = columnTraits.filter((t) => t.name !== SELECT_TRAIT && ((t.active && t.scoring_unit === 'plot') || plotUsed.has(t.name))).map((t) => t.name);
  const labels = Object.fromEntries(data.traits.filter((t) => t.value_type === 'sequence').map((t) => [t.name, t.value_label ?? '']));
  const choices = Object.fromEntries(data.traits.filter((t) => t.value_type === 'choices').map((t) => [t.name, t.value_label ?? '']));
  const o                = { season: data.season.name, seasonStart: data.season.start_date, berryPlantTraits, plotTraits, selectTrait: SELECT_TRAIT, timeZone: TIME_ZONE, labels, choices, ...extra };
  return {
    scores: scores.length, notes: notes.length,
    files: { 'scores.csv': scoresFile([...scores, ...census], o), 'plot_visits.csv': plotVisitsFile(scores, notes, o) },
  };
}


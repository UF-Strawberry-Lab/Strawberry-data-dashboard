// Built from packages/shared/src/selections.ts by apps/export-web/build.ts. Do not edit.
// Selection flags: when a plot was selected (Select = YES) this season.
// In the field a selected plot gets a yellow flag with the week number that
// stays up all season, so the app shows the same thing: every YES on the
// plot, by anyone, with its week and date, and the plot shaded yellow.
//
// A later NO does not take an earlier flag down (the physical flag stays);
// clearing a YES (tap it again) does remove it, because that score is gone.
//
// A student's YES waits for an admin's review (observations.needs_review):
// such a flag is "pending" and drawn darker yellow. An approved YES, or any
// admin's, makes the day's flag a normal one. A rejected YES is deleted.
//
// CHECK LATER (Mark, 2026-12-04) gets a blue flag, by the same rules (every
// day, by anyone, names listed), except that it is taken down once anyone
// answers YES or NO on the plot on a later day: blue means still waiting for
// a decision. An answer the same day doesn't count (it isn't "later"). A
// plot with both kinds is drawn yellow (YES outranks CHECK, as in the
// Selections export), with both flags listed. Never pending: only a YES is
// reviewed.

/**
 * Week number: weeks run Sunday to Saturday (Mark, 2026-12-03: a Sunday
 * tasting, moved there by weather, belongs to the coming week; until then
 * weeks ran Monday to Sunday, and no data had a Sunday date). Week 1 is the
 * week that contains the season start date, and week 0 the week before it
 * (Mark, 2026-11-17: the physical flags start at week 1). Earlier weeks count down:
 * -1, -2, ... (Mark, 2026-11-19: UAVThrips scored 11/3/2026 is Week -1).
 * null only if the start date isn't set. Dates are YYYY-MM-DD. The export
 * uses the same rule.
 */
export function weekNumber(date        , seasonStart               )                {
  if (!seasonStart) return null;
  const day = (iso        ) => {            // a date as milliseconds at UTC midnight
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    return Date.UTC(y , m  - 1, d );
  };
  const start = day(seasonStart);
  const firstSunday = start - new Date(start).getUTCDay() * 86_400_000;   // getUTCDay: Sunday = 0
  const week = Math.floor((day(date) - firstSunday) / (7 * 86_400_000)) + 1;
  return week;
}

/**
 * The earliest week the dashboard's week lists offer. 2026-27: data from
 * Week -2 (Phyto paper sheet, 10/26; UAVThrips 11/3 is Week -1). Older visits still export under their own week
 * number and under "All weeks"; lower this if a season has earlier data.
 */
export const EARLIEST_LISTED_WEEK = -2;

/** First and last day (start = Sunday, end = Saturday) of season week n (0 = the week before the start, -1 the week before that), as YYYY-MM-DD. null if the start date isn't set. */
export function weekDates(n        , seasonStart               )                                        {
  if (!seasonStart) return null;
  const [y, m, d] = seasonStart.slice(0, 10).split('-').map(Number);
  const seasonDay = Date.UTC(y , m  - 1, d );
  const sunday = seasonDay - new Date(seasonDay).getUTCDay() * 86_400_000 + (n - 1) * 7 * 86_400_000;
  const iso = (ms        ) => new Date(ms).toISOString().slice(0, 10);
  return { start: iso(sunday), end: iso(sunday + 6 * 86_400_000) };
}

/**
 * Select's answers as stored (observations.value). CHECK LATER (Mark,
 * 2026-12-04; migration 20261204000003): not decided yet, look again.
 */
export const SELECT_NO = 0;
export const SELECT_YES = 1;
export const SELECT_CHECK_LATER = 2;

/** A Select value as words: "YES", "NO", "CHECK LATER" ('' for anything else). */
export function selectLabel(value                           )         {
  if (value === SELECT_YES) return 'YES';
  if (value === SELECT_NO) return 'NO';
  if (value === SELECT_CHECK_LATER) return 'CHECK LATER';
  return '';
}

/** One Select score as stored (observations row for the Select trait). */
                              
             
                 
                         
                                           
                                                                            
                   
                                                                             
 

                                
                                                                   
                    
                      
                                                                                    
                                                                          
 

/**
 * Selection flags per plot, oldest first (a YES flag before a CHECK LATER
 * flag of the same day). One flag per kind and visit date; if two
 * researchers marked the plot the same way on the same day, both names are
 * listed. A CHECK LATER flag is left out once the plot has a YES or NO on a
 * later day.
 */
export function selectionFlags(scores               , seasonStart               )                               {
  const live = scores.filter((s) => !s.deleted);
  // The last day each plot got a YES or NO: CHECK LATER before it is answered.
  const lastAnswer = new Map                ();
  for (const s of live) {
    if (s.value !== SELECT_YES && s.value !== SELECT_NO) continue;
    if (s.visitDate > (lastAnswer.get(s.plotId) ?? '')) lastAnswer.set(s.plotId, s.visitDate);
  }
  const byPlot = new Map                                                                                                             ();
  for (const s of live) {
    const kind = s.value === SELECT_YES ? 'select' : s.value === SELECT_CHECK_LATER ? 'check' : null;
    if (!kind) continue;
    if (kind === 'check' && s.visitDate < (lastAnswer.get(s.plotId) ?? '')) continue;
    const days = byPlot.get(s.plotId) ?? new Map();
    const k = `${s.visitDate}|${kind}`;
    const day = days.get(k) ?? { kind, visitDate: s.visitDate, who: new Set        (), pending: kind === 'select' };
    day.who.add(s.researcherName);
    day.pending = day.pending && !!s.pending;
    days.set(k, day);
    byPlot.set(s.plotId, days);
  }
  const out = new Map                         ();
  for (const [plotId, days] of byPlot) {
    out.set(plotId, [...days.values()]
      .sort((a, b) => a.visitDate.localeCompare(b.visitDate) || (a.kind === 'select' ? -1 : 1))
      .map((d) => ({ kind: d.kind, visitDate: d.visitDate, week: weekNumber(d.visitDate, seasonStart), researchers: [...d.who].sort(), pending: d.pending })));
  }
  return out;
}

/**
 * How a plot's flags colour it: 'selected' (yellow), 'pending' (darker
 * yellow: every YES still waits for review), 'check' (blue: CHECK LATER
 * only), or null (no flags). YES outranks CHECK LATER.
 */
export function flagShade(flags                             )                                          {
  const selects = (flags ?? []).filter((f) => f.kind === 'select');
  if (selects.length) return selects.every((f) => f.pending) ? 'pending' : 'selected';
  return flags?.length ? 'check' : null;
}

/** "Week 2 · 11/17" (or just the date when weeks are unknown). */
export function flagLabel(f               )         {
  const date = usShortDate(f.visitDate);
  return f.week !== null ? `Week ${f.week} · ${date}` : date;
}

/** "2026-11-09" -> "11/9" */
export function usShortDate(isoDate        )         {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${m}/${d}`;
}

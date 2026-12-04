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
 * Selection flags per plot, oldest first. One flag per visit date; if two
 * researchers selected the same plot on the same day, both names are listed.
 */
export function selectionFlags(scores               , seasonStart               )                               {
  const byPlot = new Map                                                             ();
  for (const s of scores) {
    if (s.deleted || s.value !== 1) continue;
    const days = byPlot.get(s.plotId) ?? new Map                                                ();
    const day = days.get(s.visitDate) ?? { who: new Set        (), pending: true };
    day.who.add(s.researcherName);
    day.pending = day.pending && !!s.pending;
    days.set(s.visitDate, day);
    byPlot.set(s.plotId, days);
  }
  const out = new Map                         ();
  for (const [plotId, days] of byPlot) {
    out.set(plotId, [...days].sort(([a], [b]) => a.localeCompare(b)).map(([visitDate, day]) => ({
      visitDate, week: weekNumber(visitDate, seasonStart), researchers: [...day.who].sort(), pending: day.pending,
    })));
  }
  return out;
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

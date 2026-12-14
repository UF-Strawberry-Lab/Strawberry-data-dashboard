// Built from packages/shared/src/nirPage.ts by apps/nir-web/build.ts. Do not edit.
// NIR tablet page (apps/nir-web; Mark, 2026-12-13). The NIR person carries
// the Windows tablet that runs the OnSite-W software; this page, open beside
// it, shows the same QR code as the phone's NIR group (nir.ts) for each plot
// and berry, walking the beds in the app's order (walk.ts). It saves nothing.
//
// The page downloads one trial's field map and keeps it in the browser, so it
// opens in the field with no signal. These are its rules; the page only
// downloads, stores and draws.

import { bedNumbersInRep, bedsInTrialOrder, buildWalk, flip, groupByBed, sideAtBedEnd,                            } from './walk.js?v=1797223688943';
import { nirCode, QR_VALUE_TYPE } from './nir.js?v=1797223688943';
import { flagShade, selectionFlags,                    } from './selections.js?v=1797223688943';
import { HIGHLIGHT_COLORS, isHighlightColor, scopeIncludes,                     } from './highlights.js?v=1797223688943';
                                                  

/** One trial's field map as the page downloads it from Supabase (and keeps in the browser). */
                             
                                                        
                                                                                      
                                                                                                                   
                                                                                                                            
                                                                       
                                                                                      
                                                                              
                                                                                                          
                                                                                                    
                                                                                                                     
                                                      
                                                                                                                
                                                                                                      
                                                                               
                                                                                         
                                                                                                         
                                                                                                  
                                                     
 

                         
                             
                                                                                                    
                                                                                                    
                                  
                                     
                                                                                                      
                                                                                               
                       
 

/** A highlight list a plot is on: its color as drawn, and the list's name. */
                                                                 

/**
 * The trials that offer NIR: those with a trait group holding a QR trait
 * (value_type 'qr'). qrTraits: active QR traits; trialGroups: trial_trait_groups rows.
 */
export function nirTrialIds(qrTraits                                                  ,
  trialGroups                                                )              {
  const groups = new Set(qrTraits.filter((t) => t.value_type === QR_VALUE_TYPE).map((t) => t.trait_group_id));
  return new Set(trialGroups.filter((x) => groups.has(x.trait_group_id)).map((x) => x.trial_id));
}

/** The downloaded rows as the beds, plots and genotype names the walk needs. */
export function nirFieldMap(rows            )         {
  const labels = new Map(rows.bedTrials.map((x) => [x.bed_id, x]));
  const beds        = rows.beds.filter((b) => labels.has(b.id)).map((b) => ({
    id: b.id, block: b.block, fieldBed: b.field_bed, stakeDirection: b.stake_direction, isPlanted: b.is_planted,
    trialBed: labels.get(b.id) .trial_bed, trialRep: labels.get(b.id) .trial_rep,
  }));
  const repBeds = bedNumbersInRep(beds);
  for (const b of beds) b.repBed = repBeds.get(b.id) ?? null;
  const plots         = rows.plots.map((p) => ({
    id: p.id, bedId: p.bed_id, position: p.position, stakeLabel: p.stake_label, genotypeId: p.genotype_id,
    note: null, plantsPerPlot: null, span: p.plot_span ?? 1,
  }));
  const plotsByBed = groupByBed(plots);
  const genotypeNames = new Map                ();
  for (const p of rows.plots) if (p.genotypes?.name) genotypeNames.set(p.genotype_id, p.genotypes.name);
  const gaps        = (rows.gaps ?? []).map((g) => ({
    id: g.id, block: g.block, fieldBed: g.field_bed, stakeDirection: null, isPlanted: false,
    isSprinkler: g.is_sprinkler, gapLabel: g.label, trialBed: null, trialRep: null,
  }));
  return { trial: rows.trial, beds: bedsInTrialOrder(beds, plotsByBed), gaps, plotsByBed, genotypeNames,
    flags: nirFlags(rows), highlights: nirHighlights(rows), downloadedAt: rows.downloadedAt };
}

/** The whole trial as one walk, starting at a bed from the end the person stands at (single-bed view, serpentine). */
export function nirWalk(map        , bedId        , start               )                                       {
  const bed = map.beds.find((b) => b.id === bedId);
  if (!bed) throw new Error('That bed is not in this trial');
  const side = start === 'north' || start === 'south' ? start : sideAtBedEnd(bed.stakeDirection, start);
  const w = buildWalk(map.beds, map.plotsByBed, { startBedId: bedId, startSide: side, step: 1 });
  return { stops: w.stops, index: w.startStop };
}

/** Where the page was: kept in the browser so it reopens at the same plot and berry. */
                                                                                                                        

/** The place to keep for a stop and berry. */
export function nirPlace(trialId        , stop          , berry        , berries        )           {
  return { trialId, bedId: stop.bed.id, side: stop.side, plotId: stop.plot.id, berry, berries };
}

/**
 * Reopen at a kept place. The walk is rebuilt from that bed and side, so the
 * serpentine carries on as before. A plot gone from a refreshed map: its
 * bed's first plot. A bed gone: null (pick a bed).
 */
export function nirResume(map        , place                 )                                                                              {
  if (!place || place.trialId !== map.trial.id || !map.beds.some((b) => b.id === place.bedId)) return null;
  const w = nirWalk(map, place.bedId, place.side);
  const at = w.stops.findIndex((s) => s.plot.id === place.plotId);
  return at >= 0
    ? { ...w, index: at, berry: place.berry, berries: Math.max(place.berry, place.berries) }
    : { ...w, berry: 1, berries: 1 };
}

/** The QR code's text for a stop and berry: <Plot_ID>;<genotype>;B<berry> (nir.ts). */
export function nirStopCode(map        , stop          , berry        )         {
  return nirCode({ location: map.trial.location, block: stop.bed.block, fieldBed: stop.bed.fieldBed,
    position: stop.plot.position, genotype: map.genotypeNames.get(stop.plot.genotypeId) ?? '?', berry });
}

/** A gap bed's tile text, as on the app's bed diagram: Sprinkler, Empty, or the other trial's name. */
export function nirGapText(bed     )         {
  return bed.gapLabel === 'Empty' ? 'Empty' : !bed.gapLabel || bed.gapLabel === 'Sprinkler' ? 'Sprinkler' : bed.gapLabel;
}

/**
 * The bed of a stop in the walk (its unit; one bed per unit here): where its
 * stops start and end, and whether there is a bed before / after it.
 */
export function nirBedOf(stops            , index        )                                                                          {
  const unit = stops[index] .unit;
  const first = stops.findIndex((s) => s.unit === unit);
  let last = first;
  while (last + 1 < stops.length && stops[last + 1] .unit === unit) last += 1;
  return { first, last, hasPrevious: first > 0, hasNext: last < stops.length - 1 };
}

/** Turn round (Flip ⇅, as in the app): the same plot, walked from the other side; later beds follow. */
export function nirFlip(map        , stops            , index        )                                       {
  const here = stops[index] ;
  const w = nirWalk(map, here.bed.id, flip(here.side));
  return { stops: w.stops, index: Math.max(0, w.stops.findIndex((s) => s.plot.id === here.plot.id)) };
}

/**
 * Selection flags per plot, by the app's rules (selections.ts): every YES this
 * season by anyone (darker while a student's YES waits for review), and
 * CHECK LATER until answered on a later day.
 */
export function nirFlags(rows            )                               {
  const names = new Map((rows.researchers ?? []).map((r) => [r.id, r.name ?? '']));
  return selectionFlags((rows.selects ?? []).map((x) => ({
    id: x.id, plotId: x.plot_id, researcherName: names.get(x.researcher_id) || 'someone',
    visitDate: x.visit_date, value: x.value, deleted: !!x.deleted_at, pending: !!x.needs_review,
  })), rows.seasonStart ?? null);
}

/**
 * The highlight lists each plot is on, by list name, as in the app
 * (repo.ts highlightsFor): the plot's genotype is on the list, the item names
 * no trial or this one, and the list's scope takes in this trial and the
 * plot's rep (its own, else its bed's).
 */
export function nirHighlights(rows            )                              {
  const lists = [...(rows.highlightLists ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const scopes = new Map                          ();
  for (const x of rows.highlightScope ?? []) scopes.set(x.list_id, [...(scopes.get(x.list_id) ?? []), { trialId: x.trial_id, rep: x.rep }]);
  const bedRep = new Map(rows.bedTrials.map((b) => [b.bed_id, b.trial_rep]));
  const out = new Map                        ();
  for (const list of lists) {
    const items = (rows.highlightItems ?? []).filter((i) => i.list_id === list.id && (i.trial_id === null || i.trial_id === rows.trial.id));
    if (!items.length) continue;
    const colorOf = new Map(items.map((i) => [i.genotype_id, i.color]));
    for (const p of rows.plots) {
      const c = colorOf.get(p.genotype_id);
      if (c === undefined) continue;
      const rep = p.rep?.trim() || bedRep.get(p.bed_id)?.trim() || null;
      if (!scopeIncludes(scopes.get(list.id) ?? [], rows.trial.id, rep)) continue;
      out.set(p.id, [...(out.get(p.id) ?? []), { color: isHighlightColor(c) ? HIGHLIGHT_COLORS[c] : HIGHLIGHT_COLORS.black, listName: list.name }]);
    }
  }
  return out;
}

/** A plot's flag background, the app's colors: yellow (selected), darker yellow (waiting for review), blue (CHECK LATER). */
export function nirFlagColor(flags                             )                {
  const shade = flagShade(flags);
  return shade === 'pending' ? '#F2CF4A' : shade === 'check' ? '#D6E8FF' : shade === 'selected' ? '#FFF0A6' : null;
}

/** Short flag text for a bed row: "W1, W3" (dates when weeks are unknown); "?" = waiting for review. */
export function nirWeeksText(flags                 )         {
  return flags.map((f) => (f.week !== null ? `W${f.week}` : f.visitDate.slice(5).replace('-', '/')) + (f.pending ? '?' : '')).join(', ');
}

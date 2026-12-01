// Built from packages/shared/src/walk.ts by apps/export-web/build.ts. Do not edit.
// Walking order: which plot comes next as a researcher moves through a
// trial. All of it lives here so the app never works out direction itself.
//
// Rules (CLAUDE.md, "Walking order" and "Multi-bed view"):
//   * Standing north: N beds ascending position, S beds descending.
//     Standing south: N beds descending, S beds ascending.
//   * Beds follow field order (block, then Field_Bed east to west), run
//     the way the trial numbers them: a trial whose Trial_Bed 1 is the
//     westmost bed (CGS) goes west to east (Mark, 2026-11-13).
//   * Serpentine: after each unit (one bed, or one group of beds in
//     multi-bed view) the walking side flips.
//   * Unplanted beds and beds without plots are skipped.

                                                                  

export const flip = (side      )       => (side === 'north' ? 'south' : 'north');

/** Which end of a bed someone starts at: the start is where plot 1 is (crew phones, Mark 2026-11-16). */
                                     

/**
 * The side of the block someone at that end of the bed stands on. Plot 1 is
 * the first plot reached standing north on an N bed (ascending), and
 * standing south on an S bed. A bed without a direction counts as N.
 */
export function sideAtBedEnd(stakeDirection                       , end        )       {
  const plotOneSide       = (stakeDirection ?? 'N') === 'N' ? 'north' : 'south';
  return end === 'start' ? plotOneSide : flip(plotOneSide);
}

/** The number in a Trial_Bed label: "12" -> 12, "M12" -> 12, "22;1" -> 22; null when it has none. */
export function trialBedNumber(label                           )                {
  const m = /\d+/.exec(label ?? '');
  return m ? Number(m[0]) : null;
}

const byFieldOrder = (a     , b     ) => (a.block === b.block ? a.fieldBed - b.fieldBed : a.block.localeCompare(b.block));

/**
 * True when the trial numbers its beds against field order: Trial_Bed 1 is
 * the westmost bed (CGS: Field_Bed 156 = Trial_Bed 1). Judged from the first
 * and last numbered beds in field order.
 */
export function numberedWestToEast(beds       )          {
  const nums = [...beds].sort(byFieldOrder).map((b) => trialBedNumber(b.trialBed)).filter((n)              => n !== null);
  return nums.length >= 2 && nums[0]  > nums[nums.length - 1] ;
}

/**
 * Planted beds with plots, in field order, running the way the trial numbers
 * them (Trial_Bed 1 first). Neighbours in the list are always neighbours in
 * the field; only the direction changes.
 */
export function bedsInTrialOrder(beds       , plotsByBed                     )        {
  const ordered = beds.filter((b) => b.isPlanted && (plotsByBed.get(b.id)?.length ?? 0) > 0).sort(byFieldOrder);
  return numberedWestToEast(beds) ? ordered.reverse() : ordered;
}

/**
 * Each bed's number within its rep, as the beds are counted in the field:
 * the rep's lowest Trial_Bed is 1 (CGS rep 2 = Trial_Bed 5-8 -> Bed 1-4).
 * Display only; Trial_Bed itself is never changed. Beds without a rep get
 * no number. Pass all of a trial's beds.
 */
export function bedNumbersInRep(beds       )                      {
  const byRep = new Map               ();
  for (const b of beds) {
    const rep = b.trialRep?.trim();
    if (rep) byRep.set(rep, [...(byRep.get(rep) ?? []), b]);
  }
  const out = new Map                ();
  const westToEast = numberedWestToEast(beds);
  for (const list of byRep.values()) {
    list.sort((a, b) => {
      const na = trialBedNumber(a.trialBed);
      const nb = trialBedNumber(b.trialBed);
      if (na !== null && nb !== null && na !== nb) return na - nb;
      return westToEast ? byFieldOrder(b, a) : byFieldOrder(a, b);   // unnumbered: the trial's direction
    });
    list.forEach((b, i) => out.set(b.id, i + 1));
  }
  return out;
}

/** One bed's plots in the order they're reached walking from `side`. */
export function plotsInWalkOrder(plots        , direction                , side      )         {
  const ascending = (side === 'north') === (direction === 'N');
  return [...plots].sort((a, b) => (ascending ? a.position - b.position : b.position - a.position));
}

/** Group plots by bed id. */
export function groupByBed(plots        )                      {
  const m = new Map                ();
  for (const p of plots) m.set(p.bedId, [...(m.get(p.bedId) ?? []), p]);
  return m;
}

                           
             
           
                                                                   
                                                   
                     
                                                                                                                                                  
                      
                     
                                                                             
 

                              
                     
                  
                                                                                                
               
 

/**
 * The whole walk for a trial, as one list a researcher swipes through.
 * Units are the start bed and every `step`-th bed before and after it; the
 * side alternates unit by unit, so the start unit uses `startSide`.
 * Returns the stops and the index of the first stop of the start bed.
 */
export function buildWalk(orderedBeds       , plotsByBed                     , opts             ) {
  const startIdx = orderedBeds.findIndex((b) => b.id === opts.startBedId);
  if (startIdx < 0) throw new Error('Start bed is not in this trial');
  const step = Math.max(1, Math.floor(opts.step));

  const unitBeds                                 = [];
  for (let i = startIdx % step; i < orderedBeds.length; i += step) {
    unitBeds.push({ bed: orderedBeds[i] , offset: (i - startIdx) / step });
  }

  const stops             = [];
  let startStop = 0;
  unitBeds.forEach(({ bed, offset }, unit) => {
    const side = Math.abs(offset) % 2 === 0 ? opts.startSide : flip(opts.startSide);
    const plots = plotsInWalkOrder(plotsByBed.get(bed.id) ?? [], bed.stakeDirection ?? 'N', side);
    if (offset === 0) startStop = stops.length;
    stops.push(...bedStops(plots, bed, side, unit));
  });
  return { stops, startStop };
}

/** One bed's stops, its plots already in walk order (plotsInWalkOrder). */
export function bedStops(plots        , bed     , side      , unit = 0)             {
  const cellsInBed = bedCells(plots);
  let cellsWalked = 0;
  return plots.map((plot, i) => {
    cellsWalked += plotCells(plot);
    return { plot, bed, side, indexInBed: i + 1, plotsInBed: plots.length, cellsWalked, cellsInBed, unit };
  });
}

                        
                                                                                    
                            
                               

/** One swipe: +1 = next plot, -1 = previous. */
export function step(stops            , current        , direction        )             {
  const next = current + direction;
  if (next >= stops.length) return { kind: 'end-of-trial' };
  if (next < 0) return { kind: 'start-of-trial' };
  const a = stops[current];
  const b = stops[next] ;
  return { kind: 'plot', index: next, crossedBed: a && a.bed.id !== b.bed.id ? { from: bedLabel(a.bed), to: bedLabel(b.bed) } : null };
}

/**
 * A bed's name in two parts, so the app can color the rep: { rep: "Rep 2",
 * bed: "Bed 1" }. In a rep, the bed number counts within the rep (repBed);
 * otherwise it is the Trial_Bed, or the field address when there is none.
 */
export function bedLabelParts(bed     )                                      {
  const rep = bed.trialRep?.trim() || null;
  const num = rep && bed.repBed ? String(bed.repBed) : bed.trialBed;
  return { rep: rep ? `Rep ${rep}` : null, bed: num ? `Bed ${num}` : `${bed.block}-${bed.fieldBed}` };
}

/** "Rep 2 · Bed 1", or the field address when the trial gives no label. */
export function bedLabel(bed     )         {
  const p = bedLabelParts(bed);
  return p.rep ? `${p.rep} · ${p.bed}` : p.bed;
}

/** Progress along the block for the progress bar: 0..1. */
export function progress(indexInBed        , expectedPlotsPerBed               , plotsInBed        )         {
  const denom = expectedPlotsPerBed && expectedPlotsPerBed > 0 ? expectedPlotsPerBed : plotsInBed;
  return Math.min(1, Math.max(0, indexInBed / Math.max(1, denom)));
}

// ---------------------------------------------------------------------
// Full-length beds (trials.full_length_beds, MainStage1)
// ---------------------------------------------------------------------
// Every bed is drawn the same length, as in the field, whatever its plot
// spacing. Distances are fractions of the bed length (0..1).

                          
                                                                     
                                                                                          
 

/**
 * Cells of the bed one plot covers: 1, or more for a long plot (plots.plot_span;
 * MainStage1 M44's last plot, 24.18-340, fills the rest of the bed; Mark, 2026-11-18).
 */
export const plotCells = (plot      ) => Math.max(1, Math.floor(plot.span ?? 1));
/** A bed's plots in cells: the plot count, plus the extra cells of long plots. */
export const bedCells = (plots        ) => plots.reduce((n, p) => n + plotCells(p), 0);

/** A bed's length in plots and where its plots start. Blank values = a full bed. plotCount: in cells (bedCells). */
export function bedSpan(bed     , plotCount        )          {
  const firstSlot = Math.max(1, bed.firstSlot ?? 1);
  // Never shorter than the plots it holds (in case plots were added in the field).
  const slots = Math.max(1, bed.plotSlots ?? 0, firstSlot - 1 + plotCount);
  return { slots, firstSlot };
}

/** True when this bed is walked from its stake end (position 1 reached first). */
export const walkedFromStake = (direction                       , side      ) => (side === 'north') === ((direction ?? 'N') === 'N');

/** Progress along a full-length bed after `indexInBed` plots (walk order): 0..1, true distance. */
export function progressAlongBed(indexInBed        , plotsInBed        , span         , fromStake         )         {
  const emptyBefore = fromStake ? span.firstSlot - 1 : span.slots - (span.firstSlot - 1 + plotsInBed);
  return Math.min(1, Math.max(0, (emptyBefore + indexInBed) / span.slots));
}

/**
 * The progress bar for one stop: true distance on full-length beds,
 * otherwise plots walked / expected_plots_per_bed (see `progress`).
 */
export function stopProgress(
  indexInBed        , plotsInBed        , bed     , side      , expectedPlotsPerBed               , fullLengthBeds         ,
)         {
  return fullLengthBeds
    ? progressAlongBed(indexInBed, plotsInBed, bedSpan(bed, plotsInBed), walkedFromStake(bed.stakeDirection, side))
    : progress(indexInBed, expectedPlotsPerBed, plotsInBed);
}

                             
             
                                                                                                     
                                            
 

/**
 * Multi-bed view for full-length beds: each column is one bed drawn the
 * full length; each plot is a cell of height 1/slots at its true place.
 * Top = the end the researcher is walking from. `offsets` (display only)
 * shift a bed by whole plots; positive = south, as in alignGroup.
 * Cells come back top to bottom.
 */
export function layoutFullLength(
  columns                ,
  plotsByBed                     ,
  side      ,
  offsets                         = {},
)                 {
  return columns.map((bed) => {
    if (!bed) return [];
    const plots = [...(plotsByBed.get(bed.id) ?? [])].sort((a, b) => a.position - b.position);
    const { slots, firstSlot } = bedSpan(bed, bedCells(plots));
    const h = 1 / slots;
    const shift = (offsets[bed.id] ?? 0) * h;
    let cellsBefore = 0;   // cells of the plots nearer the stake (a long plot takes several)
    return plots
      .map((plot) => {
        const height = plotCells(plot) * h;
        const fromStake = (firstSlot - 1 + cellsBefore) * h;   // near edge, from the stake end
        cellsBefore += plotCells(plot);
        const fromNorth = (bed.stakeDirection === 'S' ? 1 - fromStake - height : fromStake) + shift;
        return { plot, top: side === 'north' ? fromNorth : 1 - fromNorth - height, height };
      })
      .sort((a, b) => a.top - b.top);
  });
}

// ---------------------------------------------------------------------
// Multi-bed view
// ---------------------------------------------------------------------

/** `size` columns with the anchor in the middle; null pads past the trial's edges. */
export function groupAround(orderedBeds       , anchorId        , size = 5)                 {
  const i = orderedBeds.findIndex((b) => b.id === anchorId);
  if (i < 0) throw new Error('Anchor bed is not in this trial');
  const half = Math.floor(size / 2);
  return Array.from({ length: size }, (_, k) => orderedBeds[i - half + k] ?? null);
}

/**
 * The multi-bed columns left to right as the researcher sees them in the
 * field (Mark, 2026-11-19). Field_Bed counts east to west. Standing north
 * (walking south), east is on the left, so the columns run in field order.
 * Standing south (walking north), they are mirrored. In a trial numbered east
 * to west, the start of an N bed puts the previous beds on the left and the
 * next beds on the right, and the end of the bed mirrors that. A trial
 * numbered west to east (CGS) is the other way round, as it is in the field.
 */
export function columnsAsSeen(orderedBeds       , anchorId        , side      , size = 5)                 {
  const cols = groupAround(orderedBeds, anchorId, size);
  const listEastToWest = orderedBeds.length < 2 || byFieldOrder(orderedBeds[0] , orderedBeds[1] ) < 0;
  return listEastToWest === (side === 'north') ? cols : cols.reverse();
}

                              
                                                                                  
                          
 

/**
 * Lines up a group of beds by physical slot along the bed.
 * Each bed's position 1 sits at its stake end (north for N, south for S);
 * a shorter bed is empty at the end opposite its position 1.
 * `offsets` (display only) shift a bed's plots by whole rows; positive = south.
 */
export function alignGroup(
  columns                ,
  plotsByBed                     ,
  side      ,
  offsets                         = {},
)              {
  const longest = Math.max(1, ...columns.map((b) => (b ? plotsByBed.get(b.id)?.length ?? 0 : 0)));
  // slot 1 = northernmost row
  const placed = columns.map((bed) => {
    const m = new Map              ();
    if (!bed) return m;
    const off = offsets[bed.id] ?? 0;
    for (const p of plotsByBed.get(bed.id) ?? []) {
      const slot = (bed.stakeDirection === 'S' ? longest - p.position + 1 : p.position) + off;
      m.set(slot, p);
    }
    return m;
  });
  const slots = placed.flatMap((m) => [...m.keys()]);
  const lo = Math.min(1, ...slots);
  const hi = Math.max(longest, ...slots);
  const order = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  if (side === 'south') order.reverse();
  return { rows: order.map((slot) => placed.map((m) => m.get(slot) ?? null)) };
}

// ---- Gap beds (Mark, 2026-11-16) ----
// Beds lying between a trial's own beds that aren't part of it: sprinkler
// rows, empty beds, other trials' beds (from trial_gap_beds() on the server).
// Never walked, but shown, so the screen matches the field: greyed tiles on
// the bed diagram, one strip per gap in the multi-bed view.

/** The gap beds lying between two beds in the field (same block, field bed in between), in field order. */
export function gapBedsBetween(a                        , b                        , gaps       )        {
  if (!a || !b || a.block !== b.block) return [];
  const lo = Math.min(a.fieldBed, b.fieldBed);
  const hi = Math.max(a.fieldBed, b.fieldBed);
  return gaps.filter((g) => g.block === a.block && g.fieldBed > lo && g.fieldBed < hi).sort((x, y) => x.fieldBed - y.fieldBed);
}

/** Beds in walking order with the gap beds between them put in where they are, for the bed diagram. */
export function withGaps(ordered       , gaps       )                               {
  const out                               = [];
  ordered.forEach((b, i) => {
    const prev = ordered[i - 1];
    const between = gapBedsBetween(prev, b, gaps);
    if (prev && b.fieldBed < prev.fieldBed) between.reverse();   // walking east to west
    for (const g of between) out.push({ bed: g, gap: true });
    out.push({ bed: b, gap: false });
  });
  return out;
}

/**
 * The bed list's sections (app bed diagram, dashboard Bed notes): runs of
 * neighbouring beds in the same rep, in trial order, each under its rep
 * header; rep null = no header (trials without reps). A gap bed stays in the
 * run it sits in.
 */
export function repSections(tiles                              )                                                               {
  const out                                                               = [];
  for (const t of tiles) {
    const last = out[out.length - 1];
    if (t.gap && last) { last.beds.push(t); continue; }
    const rep = bedLabelParts(t.bed).rep;
    if (last && last.rep === rep) last.beds.push(t);
    else out.push({ rep, beds: [t] });
  }
  return out;
}

/**
 * Which end of a bed someone starts from (Mark, 2026-11-16, every account).
 * The setup screen's Start of bed / End of bed covers the first bed of the
 * session; after that 'ask'. Crew phones ask at every bed change; other
 * phones follow the walk and only ask for a bed outside it.
 *   setupEnd     the setup screen's answer
 *   setupUsed    a bed has already been opened this session
 */
export function bedEndToUse(setupEnd               , setupUsed         )                 {
  return !setupUsed && setupEnd ? setupEnd : 'ask';
}

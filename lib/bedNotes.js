// Built from packages/shared/src/bedNotes.ts by apps/export-web/build.ts. Do not edit.
// Bed notes (Mark, 2026-12-01): one note per bed, written by admins (dashboard
// or press-and-hold on a bed tile in the app), shown to everyone under the
// bed's today count and under the single-bed view's header.
// The database checks the same rules (set_bed_note, 20261201000001).

export const BED_NOTE_MAX = 300;

/** A note as typed -> as saved: trimmed; blank = no note (null). */
export function bedNoteText(typed                           )                {
  const t = (typed ?? '').trim();
  return t ? t : null;
}

/** Why a typed note can't be saved, or null when it can. */
export function bedNoteProblem(typed                           )                {
  const t = bedNoteText(typed);
  return t && t.length > BED_NOTE_MAX ? `A bed note can be at most ${BED_NOTE_MAX} characters (this one is ${t.length}).` : null;
}

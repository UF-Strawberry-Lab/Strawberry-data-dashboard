// Built from packages/shared/src/nir.ts by apps/nir-web/build.ts. Do not edit.
// NIR scan codes (Mark, 2026-12-03). While one person tastes, another scans
// fruit with a handheld NIR device. Its phone app has a sample-name box filled
// by a Bluetooth 2D barcode scanner, so our phone shows a QR code for the
// plot and berry, and the scanner types it into that box. Later the NIR scans
// line up with the flavor scores by Plot_ID.
//
// The code is  <Plot_ID>;<genotype>;B<berry>, e.g. Balm-S3-74-12;26.35-44;B1:
//   - Plot_ID exactly as in the exports (location-block-field_bed-position,
//     scripts/export/format.ts plotId);
//   - the genotype, so a person can read it;
//   - parts separated by ";" (Mark, 2026-12-06): genotype names may contain
//     "_" (FL_10-128) or "-", never ";", so the code splits cleanly in three;
//   - the berry chosen at the top of the plot card.
// Nothing is saved: the QR trait (value_type 'qr') is display only.
// Its group is exclusive (trait_groups.exclusive): chosen alone, with no other
// group, not even Selection.

import qrcode from './qrcode.js?v=1797219353790';

/** value_type of a trait that is shown as a QR code and never saved. */
export const QR_VALUE_TYPE = 'qr';

/** The text in the QR code for one berry of a plot. */
export function nirCode(at                                                                                                          )         {
  return `${at.location}-${at.block}-${at.fieldBed}-${at.position};${at.genotype};B${at.berry}`;
}

/** The QR code for a text, as rows of dark (true) / light (false) squares, without the white margin. */
export function qrModules(text        )              {
  const q = qrcode(0, 'M');   // smallest size that fits; medium error correction (reads off a phone screen)
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}

/**
 * Tap a group chip on the setup screen. An exclusive group (NIR) is chosen
 * alone: picking it drops every other group, and picking another group drops it.
 */
export function toggleGroupChoice(chosen             , id        , exclusiveIds             )              {
  if (chosen.has(id)) {
    const next = new Set(chosen);
    next.delete(id);
    return next;
  }
  if (exclusiveIds.has(id)) return new Set([id]);
  return new Set([...chosen].filter((g) => !exclusiveIds.has(g)).concat(id));
}

/** The groups a session starts with: an exclusive group alone (no always-on Selection either), else all of them. */
export function sessionGroupIds(groupIds          , exclusiveIds             )           {
  const only = groupIds.find((g) => exclusiveIds.has(g));
  return only ? [only] : groupIds;
}

/**
 * The groups ticked when a trial is picked: every group except an exclusive
 * one (NIR is never the default; Mark, 2026-12-03). Coming back from the
 * trial (reset false) keeps the previous choice.
 */
export function defaultGroupChoice(groups                                       , previous             , reset         )              {
  return new Set(groups.filter((g) => (reset ? !g.exclusive : previous.has(g.id))).map((g) => g.id));
}

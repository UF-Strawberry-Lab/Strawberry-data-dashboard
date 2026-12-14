// NIR tablet page (Mark, 2026-12-13; docs/spec/nir-web.md). Open in Edge beside
// the OnSite-W software: it shows the QR code for each plot and berry, the
// Bluetooth scanner reads it into the sample-name box. Saves nothing.
//
// The rules (which trials, walking order, resume, the code's text) are in
// packages/shared nirPage.ts, tested; this file downloads, stores and draws.
//
// Kept in the browser (localStorage), so the page works with no signal once a
// trial is downloaded:
//   nir_me           { name, role } of the signed-in account
//   nir_trials       the trials that offer NIR (id, name, location)
//   nir_map_<id>     one trial's field map (NirMapRows)
//   nir_open         the trial open now
//   nir_place        where the page was (NirPlace): reopens at that plot and berry
// Only a download needs the network; sign-out clears all of it.

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config.js?v=1797215650622';
import { bedLabel, bedLabelParts, repSections, withGaps } from './lib/walk.js?v=1797215650622';
import { qrModules } from './lib/nir.js?v=1797215650622';
import { flagLabel } from './lib/selections.js?v=1797215650622';
import { nirBedOf, nirFieldMap, nirFlagColor, nirFlip, nirGapText, nirWeeksText, nirPlace, nirResume, nirStopCode, nirTrialIds, nirWalk } from './lib/nirPage.js?v=1797215650622';

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (id) => document.getElementById(id);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

// ---------------- browser storage ----------------

const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } },
  set(key, value) { localStorage.setItem(key, JSON.stringify(value)); },
  clear() { for (const k of Object.keys(localStorage)) if (k.startsWith('nir_')) localStorage.removeItem(k); },
};

// ---------------- screens ----------------

function show(screen) {
  for (const id of ['login', 'trials', 'beds', 'bed', 'plot']) $(id).hidden = id !== screen;
}
function message(el, text) { el.hidden = !text; el.textContent = text ?? ''; }

let flashTimer = null;
function flash(text, ms = 1800) {
  const el = $('flash');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { el.hidden = true; }, ms);
}

/** "Rep 2 · Bed 1" into an element, the rep in the app's rep color. */
function bedName(el, bed) {
  const p = bedLabelParts(bed);
  el.replaceChildren();
  if (p.rep) {
    const r = document.createElement('span');
    r.className = 'repName';
    r.textContent = p.rep;
    el.append(r, ` · ${p.bed}`);
  } else el.append(p.bed);
}

const shortTime = (iso) => new Date(iso).toLocaleString('en-US', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// ---------------- sign in ----------------

$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  message($('loginMsg'), '');
  $('loginBtn').disabled = true;
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
    if (error) throw error;
    const me = await loadMe(data.user.id);
    if (me.role !== 'admin' && me.role !== 'student') {
      await supabase.auth.signOut();
      throw new Error('NIR is for admins and students.');
    }
    store.set('nir_me', me);
    $('password').value = '';
    await refreshTrials();
    openTrials();
  } catch (err) {
    message($('loginMsg'), err.message ?? String(err));
  } finally {
    $('loginBtn').disabled = false;
  }
});

$('signOut').addEventListener('click', async () => {
  store.clear();
  await supabase.auth.signOut().catch(() => {});
  show('login');
});

async function loadMe(authUserId) {
  const { data, error } = await supabase.from('researchers').select('id, name, role').eq('auth_user_id', authUserId).single();
  if (error || !data) throw new Error('No researcher record for this login.');
  return { name: data.name, role: data.role };
}

/** Signed in with signal? Otherwise show the sign-in screen and say why. */
async function needSignIn() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return false;
  show('login');
  message($('loginMsg'), 'Sign in again to download.');
  return true;
}

// ---------------- downloads ----------------

const PAGE = 1000;   // Supabase returns at most 1000 rows per request

/** Every row of a query, 1000 at a time (sorted by id, so no row is skipped or repeated). */
async function all(build) {
  const out = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}
/** `.in()` filters go in the URL: 150 ids per request. */
const chunks = (xs, size = 150) => Array.from({ length: Math.ceil(xs.length / size) }, (_, i) => xs.slice(i * size, (i + 1) * size));

/** This season's trials that offer NIR (a group with a QR trait). */
async function refreshTrials() {
  const { data: season, error: sErr } = await supabase.from('seasons').select('id').eq('is_current', true).single();
  if (sErr || !season) throw new Error('No current season in the database yet.');
  const [trials, qrTraits, groups] = await Promise.all([
    all((a, b) => supabase.from('trials').select('id, name, location').eq('season_id', season.id)
      .not('expected_plots_per_bed', 'is', null).order('id').range(a, b)),
    all((a, b) => supabase.from('traits').select('id, trait_group_id, value_type').eq('value_type', 'qr')
      .eq('active', true).eq('status', 'approved').order('id').range(a, b)),
    all((a, b) => supabase.from('trial_trait_groups').select('trial_id, trait_group_id').order('trial_id').order('trait_group_id').range(a, b)),
  ]);
  const ids = nirTrialIds(qrTraits, groups);
  store.set('nir_trials', trials.filter((t) => ids.has(t.id)).sort((a, b) => a.name.localeCompare(b.name)));
}

/** One trial's field map: its beds, their labels, and live plots with genotype names. */
async function downloadMap(trial) {
  const bedTrials = await all((a, b) => supabase.from('bed_trials').select('bed_id, trial_bed, trial_rep')
    .eq('trial_id', trial.id).order('bed_id').range(a, b));
  const ids = bedTrials.map((x) => x.bed_id);
  const [beds, plots] = await Promise.all([
    Promise.all(chunks(ids).map((part) => all((a, b) => supabase.from('beds')
      .select('id, block, field_bed, stake_direction, is_planted').in('id', part).order('id').range(a, b)))),
    Promise.all(chunks(ids).map((part) => all((a, b) => supabase.from('plots')
      .select('id, bed_id, position, stake_label, genotype_id, plot_span, rep, genotypes(name)')
      .in('bed_id', part).is('deleted_at', null).order('id').range(a, b)))),
  ]);
  // Beds between the trial's beds that aren't part of it (sprinklers, empty, other trials): grey tiles.
  const { data: gaps, error: gapErr } = await supabase.rpc('trial_gap_beds', { p_trial_id: trial.id });
  if (gapErr) throw gapErr;
  // Selection flags and highlight lists, as in the app's bed view (download.ts makes the same requests).
  const [season, selects, researchers, highlightLists, highlightItems, highlightScope] = await Promise.all([
    supabase.from('seasons').select('start_date').eq('is_current', true).single(),
    // Everyone's Select scores in this trial: observations -> plot -> bed -> this trial.
    all((a, b) => supabase.from('observations')
      .select('id, plot_id, researcher_id, visit_date, value, deleted_at, needs_review, traits!inner(name), plots!inner(beds!inner(bed_trials!inner(trial_id)))')
      .eq('traits.name', 'Select').eq('plots.beds.bed_trials.trial_id', trial.id).is('deleted_at', null)
      .order('id').range(a, b)),
    all((a, b) => supabase.from('researchers').select('id, name').order('id').range(a, b)),
    // Highlight lists this account may see (Row Level Security decides), this season, not archived.
    all((a, b) => supabase.from('highlight_lists').select('id, name, seasons!inner(is_current)')
      .is('archived_at', null).eq('seasons.is_current', true).order('id').range(a, b)),
    all((a, b) => supabase.from('highlight_list_items')
      .select('id, list_id, genotype_id, color, trial_id, highlight_lists!inner(archived_at, seasons!inner(is_current))')
      .is('highlight_lists.archived_at', null).eq('highlight_lists.seasons.is_current', true).order('id').range(a, b)),
    all((a, b) => supabase.from('highlight_list_scope')
      .select('id, list_id, trial_id, rep, highlight_lists!inner(archived_at, seasons!inner(is_current))')
      .is('highlight_lists.archived_at', null).eq('highlight_lists.seasons.is_current', true).order('id').range(a, b)),
  ]);
  if (season.error) throw season.error;
  const rows = { trial: { id: trial.id, name: trial.name, location: trial.location },
    bedTrials, beds: beds.flat(), plots: plots.flat(), gaps: gaps ?? [],
    seasonStart: season.data?.start_date ?? null,
    selects: selects.map(({ id, plot_id, researcher_id, visit_date, value, deleted_at, needs_review }) => ({ id, plot_id, researcher_id, visit_date, value, deleted_at, needs_review })),
    researchers,
    highlightLists: highlightLists.map(({ id, name }) => ({ id, name })),
    highlightItems: highlightItems.map(({ list_id, genotype_id, color, trial_id }) => ({ list_id, genotype_id, color, trial_id })),
    highlightScope: highlightScope.map(({ list_id, trial_id, rep }) => ({ list_id, trial_id, rep })),
    downloadedAt: new Date().toISOString() };
  try {
    store.set(`nir_map_${trial.id}`, rows);
  } catch {
    throw new Error('Not enough room in the browser for this trial. Remove another trial first.');
  }
  return rows;
}

// ---------------- trials screen ----------------

function openTrials() {
  store.set('nir_open', null);
  const me = store.get('nir_me');
  $('who').textContent = me ? `Signed in as ${me.name}` : '';
  const list = $('trialList');
  list.replaceChildren();
  const trials = store.get('nir_trials') ?? [];
  if (!trials.length) list.textContent = 'No trial offers NIR this season.';
  for (const t of trials) {
    const map = store.get(`nir_map_${t.id}`);
    const row = document.createElement('div');
    row.className = 'trial';
    const left = document.createElement('div');
    left.innerHTML = `<div class="name"></div><div class="muted"></div>`;
    left.firstChild.textContent = t.name;
    left.lastChild.textContent = map ? `Downloaded ${shortTime(map.downloadedAt)}` : 'Not downloaded';
    const buttons = document.createElement('div');
    const get = document.createElement('button');
    get.className = 'quiet';
    get.textContent = map ? 'Refresh' : 'Download';
    get.addEventListener('click', () => void download(t, get));
    buttons.append(get);
    if (map) {
      const open = document.createElement('button');
      open.textContent = 'Open';
      open.style.marginLeft = '8px';
      open.addEventListener('click', () => openTrial(t.id));
      buttons.append(open);
    }
    row.append(left, buttons);
    list.append(row);
  }
  show('trials');
}

async function download(trial, button) {
  message($('trialsMsg'), '');
  if (await needSignIn()) return;
  button.disabled = true;
  button.textContent = 'Downloading…';
  try {
    await refreshTrials();
    await downloadMap(trial);
    openTrials();
  } catch (err) {
    message($('trialsMsg'), `Download failed: ${err.message ?? err}`);
    button.disabled = false;
    button.textContent = 'Retry';
  }
}

// ---------------- beds screen ----------------

let map = null;        // the open trial (NirMap)
let walk = null;       // { stops, index }
let berry = 1;         // the berry chosen at the top
let berries = 1;       // berry chips shown

function openTrial(trialId, resume = false) {
  const rows = store.get(`nir_map_${trialId}`);
  if (!rows) { openTrials(); return; }
  map = nirFieldMap(rows);
  store.set('nir_open', trialId);
  const r = nirResume(map, store.get('nir_place'));
  if (resume && r) { walk = r; berry = r.berry; berries = r.berries; drawPlot(); return; }
  drawBeds(r);
}

function drawBeds(resumable) {
  $('bedsTitle').textContent = map.trial.name;
  const place = store.get('nir_place');
  const hereBed = resumable ? place?.bedId : null;
  $('continueBtn').hidden = !resumable;
  const list = $('bedList');
  list.replaceChildren();
  for (const section of repSections(withGaps(map.beds, map.gaps))) {
    if (section.rep) {
      const h = document.createElement('div');
      h.className = 'rep';
      h.textContent = section.rep;
      list.append(h);
    }
    const tiles = document.createElement('div');
    tiles.className = 'tiles';
    for (const { bed, gap } of section.beds) {
      if (gap) {
        const g = document.createElement('div');
        g.className = 'tile gap';
        g.textContent = nirGapText(bed);
        g.title = g.textContent;
        tiles.append(g);
        continue;
      }
      const tile = document.createElement('button');
      tile.className = `tile${bed.id === hereBed ? ' here' : ''}`;
      tile.textContent = bedLabelParts(bed).bed;
      const small = document.createElement('small');
      small.textContent = `${map.plotsByBed.get(bed.id)?.length ?? 0} plots`;
      tile.append(small);
      tile.addEventListener('click', () => askEnd(bed));
      tiles.append(tile);
    }
    list.append(tiles);
  }
  show('beds');
}

$('bedsBack').addEventListener('click', openTrials);
$('continueBtn').addEventListener('click', () => openTrial(map.trial.id, true));

// Which end of the bed? Start of bed = where plot 1 is (walk.ts sideAtBedEnd).
let endBed = null;
function askEnd(bed) {
  endBed = bed;
  $('endTitle').textContent = bedLabel(bed);
  $('endDialog').showModal();
}
function startAt(end) {
  $('endDialog').close();
  walk = nirWalk(map, endBed.id, end);
  berry = 1; berries = 1;
  drawBed();
}
$('startEnd').addEventListener('click', () => startAt('start'));
$('farEnd').addEventListener('click', () => startAt('end'));
$('endCancel').addEventListener('click', () => $('endDialog').close());

// ---------------- plot screen ----------------

const stop = () => walk.stops[walk.index];
const code = () => nirStopCode(map, stop(), berry);

function drawPlot() {
  const s = stop();
  store.set('nir_place', nirPlace(map.trial.id, s, berry, berries));
  bedName($('plotBed'), s.bed);
  $('plotCount').textContent = `Plot ${s.indexInBed} of ${s.plotsInBed}`;
  $('plotGenotype').textContent = map.genotypeNames.get(s.plot.genotypeId) ?? '?';
  $('plotStake').textContent = s.plot.stakeLabel !== $('plotGenotype').textContent ? `Stake: ${s.plot.stakeLabel}` : '';
  drawPlotMarks(s.plot.id);

  const chips = $('berries');
  chips.replaceChildren();
  for (let b = 1; b <= berries; b++) {
    const chip = document.createElement('button');
    chip.className = `chip${b === berry ? ' on' : ''}`;
    chip.textContent = `B${b}`;
    chip.addEventListener('click', () => { berry = b; drawPlot(); });
    chips.append(chip);
  }
  const add = document.createElement('button');
  add.className = 'chip';
  add.textContent = '+';
  add.addEventListener('click', () => { berries += 1; berry = berries; drawPlot(); });
  chips.append(add);

  $('code').textContent = code();
  $('prevBtn').disabled = walk.index === 0;
  $('nextBtn').disabled = walk.index === walk.stops.length - 1;
  show('plot');
  drawQr(code());   // once shown, so it can size itself to the room left
}

/** On the plot card: each selection flag (as on the app's genotype page) and each highlight list. */
function drawPlotMarks(plotId) {
  const box = $('plotMarks');
  box.replaceChildren();
  const flags = map.flags.get(plotId) ?? [];
  const line = (cls, text, bg) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; if (bg) d.style.background = bg; box.append(d); };
  const who = (f) => (f.researchers.length ? ` · ${f.researchers.join(', ')}` : '');
  for (const f of flags.filter((x) => x.kind === 'select')) {
    line('mark yes', `⚑ Selected ${flagLabel(f)}${who(f)}${f.pending ? ' · waiting for review' : ''}`, f.pending ? '#F2CF4A' : '#FFF0A6');
  }
  for (const f of flags.filter((x) => x.kind === 'check')) line('mark check', `⚑ Check later ${flagLabel(f)}${who(f)}`, '#D6E8FF');
  for (const h of map.highlights.get(plotId) ?? []) {
    const d = document.createElement('div');
    d.className = 'list';
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.style.background = h.color;
    d.append(sw, `On list: ${h.listName}`);
    box.append(d);
  }
}

const MARGIN = 4;   // white squares round the code (the QR "quiet zone")
function drawQr(text) {
  const modules = qrModules(text);
  const cells = modules.length + 2 * MARGIN;
  // As big as fits: the screen's width, and the height left under the chips.
  // As big as fits: the page's width, and the height left between the flags / lists above and
  // the code text and Previous / Next below (flagged plots have less room).
  const canvas = $('qr');
  canvas.width = canvas.height = 0;
  const below = $('code').offsetHeight + document.querySelector('#plot .walk').offsetHeight + 60;   // gaps, margins, page padding
  const room = Math.min(document.querySelector('main').clientWidth - 28, window.innerHeight - canvas.parentElement.getBoundingClientRect().top - below, 520);
  const cell = Math.max(3, Math.floor(room / cells));   // whole pixels per square keep the edges sharp
  canvas.width = canvas.height = cell * cells;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  modules.forEach((row, r) => row.forEach((dark, c) => {
    if (dark) ctx.fillRect((c + MARGIN) * cell, (r + MARGIN) * cell, cell, cell);
  }));
}
window.addEventListener('resize', () => { if (!$('plot').hidden) drawQr(code()); });

function go(direction) {
  const next = walk.index + direction;
  if (next < 0 || next >= walk.stops.length) return;
  const from = stop().bed;
  walk.index = next;
  berry = 1; berries = 1;
  drawPlot();
  if (stop().bed.id !== from.id) flash(`Now ${bedLabel(stop().bed)}`);
}
$('prevBtn').addEventListener('click', () => go(-1));
$('nextBtn').addEventListener('click', () => go(1));
$('plotBack').addEventListener('click', () => drawBed());

// ---------------- bed view ----------------
// The bed's plots in walking order, first plot at the bottom, scroll up to walk
// on; the plot last opened is marked and in view. Previous / Next bed sit at the
// top, where the bed ends (the app's single-bed view, BedViewScreen.tsx).

function drawBed() {
  const here = stop();
  const range = nirBedOf(walk.stops, walk.index);
  store.set('nir_place', nirPlace(map.trial.id, here, berry, berries));
  bedName($('bedTitle'), here.bed);
  const list = $('plotList');
  list.replaceChildren();
  let focus = null;
  for (let i = range.first; i <= range.last; i++) {
    const s = walk.stops[i];
    const row = document.createElement('div');
    row.className = `plotRow${i === walk.index ? ' here' : ''}`;
    row.innerHTML = '<span class="n"></span><div class="names"><div class="stakeText"></div><div class="geno"></div></div>';
    paintFlagsAndHighlights(row, s.plot.id, i === walk.index);
    row.append(flagText(map.flags.get(s.plot.id)));
    row.querySelector('.n').textContent = `${s.indexInBed}/${s.plotsInBed}`;
    row.querySelector('.stakeText').textContent = s.plot.stakeLabel;
    row.querySelector('.geno').textContent = map.genotypeNames.get(s.plot.genotypeId) ?? '';
    row.addEventListener('click', () => { walk.index = i; berry = 1; berries = 1; drawPlot(); });
    list.append(row);
    if (i === walk.index) focus = row;
  }
  // Last in a column-reverse list = at the top, where the bed ends.
  const foot = document.createElement('div');
  foot.className = 'bedFoot';
  const prev = document.createElement('button');
  prev.className = 'quiet';
  prev.textContent = '← Previous bed';
  prev.disabled = !range.hasPrevious;
  prev.addEventListener('click', () => toBed(nirBedOf(walk.stops, range.first - 1).first));
  const next = document.createElement('button');
  next.textContent = 'Next bed →';
  next.disabled = !range.hasNext;
  next.addEventListener('click', () => toBed(range.last + 1));
  foot.append(prev, next);
  list.append(foot);
  show('bed');
  // Open with the plot last opened in view, a couple of rows up from the bottom.
  // (Scrolls the list only, so the header stays put.)
  list.scrollTop = 0;
  if (focus && walk.index - range.first > 2) {
    const box = list.getBoundingClientRect();
    const row = focus.getBoundingClientRect();
    list.scrollTop += row.top - box.top - box.height / 2 + row.height / 2;
  }
  bedProgress();
}

/**
 * A plot's selection flag and highlight lists, as in the app's bed view: the
 * row shaded yellow (blue for CHECK LATER); each highlight list a tinted
 * stripe, the flag keeping the left part (ui.tsx HighlightFill).
 */
function paintFlagsAndHighlights(row, plotId, focused) {
  const flag = focused ? null : nirFlagColor(map.flags.get(plotId));
  const lit = map.highlights.get(plotId) ?? [];
  if (flag && !lit.length) row.style.background = flag;
  if (!lit.length) return;
  const fill = document.createElement('div');
  fill.className = 'fill';
  if (flag) { const f = document.createElement('div'); f.style.flex = String(lit.length); f.style.background = flag; fill.append(f); }
  for (const h of lit) { const d = document.createElement('div'); d.style.background = /^#[0-9a-f]{6}$/i.test(h.color) ? `${h.color}4D` : h.color; fill.append(d); }
  row.prepend(fill);
}

/** "⚑ W1, W3" in yellow-brown for YES, then "⚑ W2" in blue for CHECK LATER. */
function flagText(flags) {
  const out = document.createElement('span');
  out.className = 'flags';
  const selects = (flags ?? []).filter((f) => f.kind === 'select');
  const checks = (flags ?? []).filter((f) => f.kind === 'check');
  if (selects.length) { const y = document.createElement('span'); y.className = 'yes'; y.textContent = `⚑ ${nirWeeksText(selects)}`; out.append(y); }
  if (checks.length) { const c = document.createElement('span'); c.className = 'check'; c.textContent = ` ⚑ ${nirWeeksText(checks)}`; out.append(c); }
  return out;
}

function toBed(index) {
  walk.index = index;
  berry = 1; berries = 1;
  drawBed();
}

/** The bar beside the list fills from the bottom as the list scrolls up the bed. */
function bedProgress() {
  const list = $('plotList');
  const room = list.scrollHeight - list.clientHeight;
  const ratio = room > 0 ? Math.min(1, Math.max(0, -list.scrollTop / room)) : 1;   // column-reverse: scrollTop runs 0 to -room
  $('bedProgress').style.height = `${Math.round(ratio * 100)}%`;
}
$('plotList').addEventListener('scroll', bedProgress);
$('bedBack').addEventListener('click', () => drawBeds(nirResume(map, store.get('nir_place'))));
$('flipBtn').addEventListener('click', () => { walk = nirFlip(map, walk.stops, walk.index); drawBed(); });

$('copyBtn').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(code()); flash('Copied'); } catch { flash('Copy failed'); }
});

// The scanner types into whichever window has focus. A scan that lands on this
// page (fast keys ending in Enter) means the sample-name box lost focus: say so.
let typed = '';
let typedAt = 0;
document.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;   // typing in the sign-in form
  const now = Date.now();
  if (now - typedAt > 100) typed = '';
  typedAt = now;
  if (e.key === 'Enter' && typed.length >= 8) { flash('That scan went to this page. Tap the sample-name box, then scan again.', 4000); typed = ''; return; }
  if (e.key.length === 1) typed += e.key;
});

// ---------------- start ----------------

// Signed in before: straight back to the open trial (and plot), even with no signal.
if (store.get('nir_me')) {
  const open = store.get('nir_open');
  if (open && store.get(`nir_map_${open}`)) openTrial(open, true);
  else openTrials();
} else {
  show('login');
}

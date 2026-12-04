import { h, shuffle } from '../lib/ui.js';
import { content, saveScore, asset } from '../lib/data.js';
import { decode, stripCanvas } from '../lib/ekg.js';

// Textbook criteria for each rhythm (what to look for). The strip's label itself always comes from the database experts.
export const RHYTHMS = {
  nsr: { name: 'Normal sinus rhythm', group: 'sinus', crit: { Rate: '60-100', Regularity: 'Regular', 'P waves': 'Upright, one before every QRS', PR: '0.12-0.20 s', QRS: 'Narrow (< 0.12 s)' } },
  sinus_brady: { name: 'Sinus bradycardia', group: 'sinus', crit: { Rate: 'Below 60', Regularity: 'Regular', 'P waves': 'Upright, one before every QRS', PR: '0.12-0.20 s', QRS: 'Narrow' } },
  sinus_tach: { name: 'Sinus tachycardia', group: 'sinus', crit: { Rate: '101-160 (usually)', Regularity: 'Regular', 'P waves': 'Upright, one before every QRS (may merge with the T wave)', PR: '0.12-0.20 s', QRS: 'Narrow' } },
  nsr_pac: { name: 'Sinus rhythm with PACs', group: 'atrial', crit: { Rate: 'Depends on the underlying rhythm', Regularity: 'Irregular where the early beats occur', 'P waves': 'Early beat has a P wave that looks different', PR: 'May differ on the early beat', QRS: 'Narrow' } },
  nsr_pvc: { name: 'Sinus rhythm with PVCs', group: 'ventricular', crit: { Rate: 'Depends on the underlying rhythm', Regularity: 'Irregular where the PVCs occur', 'P waves': 'None before the PVC', PR: 'None for the PVC', QRS: 'PVC is early, wide (≥ 0.12 s) and bizarre, usually followed by a compensatory pause' } },
  afib: { name: 'Atrial fibrillation', group: 'atrial', crit: { Rate: 'Atrial 350-600; ventricular varies', Regularity: 'Irregularly irregular', 'P waves': 'None: wavy fibrillatory baseline', PR: 'Not measurable', QRS: 'Usually narrow' } },
  aflutter: { name: 'Atrial flutter', group: 'atrial', crit: { Rate: 'Atrial 250-350; ventricular depends on the ratio', Regularity: 'Often regular (can vary)', 'P waves': 'Sawtooth flutter waves', PR: 'Not measurable', QRS: 'Usually narrow' } },
  svt: { name: 'Supraventricular tachycardia', group: 'atrial', crit: { Rate: '150-250', Regularity: 'Regular', 'P waves': 'Usually hidden in the T wave', PR: 'Usually not measurable', QRS: 'Narrow' } },
  junctional_accel: { name: 'Accelerated junctional rhythm', group: 'junctional', crit: { Rate: '60-100', Regularity: 'Regular', 'P waves': 'Absent, inverted, or after the QRS', PR: 'Short (< 0.12 s) if a P is seen before the QRS', QRS: 'Narrow' } },
  aivr: { name: 'Accelerated idioventricular rhythm', group: 'ventricular', crit: { Rate: '40-100', Regularity: 'Usually regular', 'P waves': 'None', PR: 'None', QRS: 'Wide (≥ 0.12 s)' } },
  vtach: { name: 'Ventricular tachycardia', group: 'lethal', crit: { Rate: '100-250', Regularity: 'Usually regular', 'P waves': 'Not seen', PR: 'None', QRS: 'Wide and bizarre. Check the patient right away.' } },
  vflutter: { name: 'Ventricular flutter', group: 'lethal', crit: { Rate: 'About 250-350', Regularity: 'Regular sine-wave pattern', 'P waves': 'None', PR: 'None', QRS: 'No separate QRS and T: one continuous wave. Often turns into VF.' } },
  vfib: { name: 'Ventricular fibrillation', group: 'lethal', crit: { Rate: 'Cannot be counted', Regularity: 'Chaotic', 'P waves': 'None', PR: 'None', QRS: 'No identifiable QRS. No pulse: call for help, start CPR, defibrillate.' } },
  bigeminy: { name: 'Ventricular bigeminy', group: 'ventricular', crit: { Rate: 'Depends on the underlying rhythm', Regularity: 'Pattern: normal beat, PVC, normal beat, PVC', 'P waves': 'Before the normal beats only', PR: 'Normal for the sinus beats', QRS: 'Every other beat is a wide PVC' } },
  trigeminy: { name: 'Ventricular trigeminy', group: 'ventricular', crit: { Rate: 'Depends on the underlying rhythm', Regularity: 'Pattern: two normal beats, then a PVC', 'P waves': 'Before the normal beats only', PR: 'Normal for the sinus beats', QRS: 'Every third beat is a wide PVC' } },
  paced: { name: 'Paced rhythm', group: 'paced', crit: { Rate: 'Usually the pacemaker’s set rate (often 60-80)', Regularity: 'Regular', 'P waves': 'Depends on the pacing mode', PR: 'Depends on the pacing mode', QRS: 'Sharp pacing spike before the complex; ventricular-paced QRS is wide' } },
  avb2: { name: 'Second-degree AV block', group: 'block', crit: { Rate: 'Atrial normal; ventricular slower', Regularity: 'Irregular or a regular pattern of dropped beats', 'P waves': 'Some P waves are not followed by a QRS', PR: 'Type I: lengthens until a beat drops. Type II (and 2:1): stays the same.', QRS: 'Narrow or wide' } },
};

const SRC = {
  mitdb: (s) => `MIT-BIH Arrhythmia Database, record ${s.record} at ${fmt(s.start_s)} (PhysioNet). Rhythm label by the database’s expert annotators.`,
  vfdb: (s) => `MIT-BIH Malignant Ventricular Ectopy Database, record ${s.record} at ${fmt(s.start_s)} (PhysioNet). Rhythm label by the database’s expert annotators.`,
};
function fmt(sec) { const m = Math.floor(sec / 60), s = Math.round(sec % 60); return `${m}:${String(s).padStart(2, '0')}`; }

export default async function (root) {
  const data = await content('data/strips.json');
  const strips = data.strips.filter((s) => RHYTHMS[s.label]);
  const page = h('div', { class: 'page' }); root.append(page);
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Mode' });
  const body = h('div', {});
  page.append(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Rhythm strips'), h('p', {}, `${strips.length} real 6-second strips. Every answer is the label the database’s cardiology experts gave, never a computer’s reading.`)), seg), body);
  let cleanup = null;
  const modes = [['name', 'Name that rhythm'], ['rate', 'Rate it'], ['library', 'Study library']];
  function setMode(m) {
    seg.replaceChildren(...modes.map(([k, l]) => h('button', { 'aria-pressed': String(k === m), onclick: () => setMode(k) }, l)));
    if (cleanup) cleanup(); body.replaceChildren();
    cleanup = m === 'name' ? nameGame(body, strips) : m === 'rate' ? rateGame(body, strips) : library(body, strips);
  }
  setMode('name');
  return () => cleanup && cleanup();
}

function stripBlock(s, { beats = false } = {}) {
  const cv = h('canvas', { role: 'img', 'aria-label': `EKG rhythm strip, lead ${s.lead}, 6 seconds. Drag on the strip to measure with calipers.` });
  const box = h('div', { class: 'strip-wrap' }, cv);
  const sc = stripCanvas(cv, decode(s.signal), s.fs, { seconds: 6, beats: beats ? s.beats : null });
  return { box, destroy: sc.destroy };
}

function criteria(label) { const r = RHYTHMS[label]; return h('dl', { class: 'criteria' }, Object.entries(r.crit).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])); }

function nameGame(root, strips) {
  const ROUND = 10; let round = [], i = 0, right = 0, destroy = null;
  const labels = Object.keys(RHYTHMS).filter((l) => strips.some((s) => s.label === l));
  function start() {
    // one strip per rhythm where possible, so a round covers variety
    round = shuffle(labels).slice(0, ROUND).map((l) => shuffle(strips.filter((s) => s.label === l))[0]); i = 0; right = 0; show();
  }
  function show() {
    if (destroy) destroy(); root.replaceChildren();
    const s = round[i]; if (!s) return done();
    const sb = stripBlock(s); destroy = sb.destroy;
    const same = labels.filter((l) => l !== s.label && RHYTHMS[l].group === RHYTHMS[s.label].group);
    const other = labels.filter((l) => l !== s.label && !same.includes(l));
    const opts = shuffle([s.label, ...shuffle(same).slice(0, 2), ...shuffle(other)].slice(0, 4));
    const fb = h('div', { role: 'status' });
    let answered = false;
    const btns = opts.map((l) => h('button', { class: 'choice', onclick: (e) => {
      if (answered) return; answered = true; const ok = l === s.label; if (ok) right++;
      btns.forEach((b, k) => { if (opts[k] === s.label) b.classList.add('right'); else if (b === e.currentTarget) b.classList.add('wrong'); });
      fb.replaceChildren(h('div', { class: ok ? 'msg-good' : 'msg-error' }, ok ? 'Correct.' : `This is ${RHYTHMS[s.label].name}.`),
        h('div', { class: 'panel', style: 'margin-top:12px' }, h('h3', {}, `What makes it ${RHYTHMS[s.label].name.toLowerCase()}`), criteria(s.label),
          s.rate_bpm ? h('p', { style: 'margin:12px 0 0' }, `Heart rate on this strip: ${s.rate_bpm} bpm (from the experts’ beat marks).`) : null,
          h('p', { class: 'source-line', style: 'margin:8px 0 0' }, SRC[s.db](s))),
        h('button', { class: 'btn', style: 'margin-top:12px', onclick: () => { i++; show(); } }, i + 1 < round.length ? 'Next strip' : 'See results'));
    } }, RHYTHMS[l].name));
    root.append(h('div', { class: 'scoreline', style: 'margin-bottom:10px' }, h('span', {}, `Strip ${i + 1} of ${round.length}`), h('span', {}, `${right} correct`)),
      sb.box, h('p', { class: 'source-line', style: 'margin:8px 0 16px' }, `Lead ${s.lead} · 25 mm/s · 10 mm/mV · drag on the strip to use calipers`),
      h('h2', {}, 'What rhythm is this?'), h('div', { class: 'choices' }, btns), h('div', { style: 'margin-top:14px' }, fb));
  }
  async function done() {
    const pts = right * 10; const msg = h('div', { role: 'status' });
    root.replaceChildren(h('div', { class: 'panel' }, h('h2', {}, `${right} of ${round.length} correct`), msg, h('button', { class: 'btn', onclick: start }, 'Play another round')));
    try { await saveScore({ activity: 'strips', points: pts, correct: right, total: round.length }); msg.className = 'msg-good'; msg.textContent = `${pts} points added to your total.`; }
    catch (err) { msg.className = 'msg-error'; msg.textContent = `Your score didn’t save: ${err.message}`; }
  }
  start();
  return () => destroy && destroy();
}

function rateGame(root, strips) {
  const pool = strips.filter((s) => s.rate_bpm && s.qrs_in_6s >= 3 && s.db === 'mitdb');
  const ROUND = 8; let round = [], i = 0, right = 0, destroy = null;
  function start() { round = shuffle(pool).slice(0, ROUND); i = 0; right = 0; show(); }
  function show() {
    if (destroy) destroy(); root.replaceChildren();
    const s = round[i]; if (!s) return done();
    const sb = stripBlock(s); destroy = sb.destroy;
    const input = h('input', { type: 'number', min: 10, max: 300, inputmode: 'numeric', style: 'width:140px', 'aria-label': 'Heart rate in beats per minute' });
    const fb = h('div', { role: 'status' }); let answered = false;
    const form = h('form', { style: 'display:flex;gap:10px;align-items:end;flex-wrap:wrap' }, h('label', { class: 'field' }, 'Heart rate (bpm)', input), h('button', { class: 'btn', type: 'submit' }, 'Check'));
    form.addEventListener('submit', (e) => {
      e.preventDefault(); if (answered) return; const v = Number(input.value); if (!v) return;
      answered = true; const six = s.qrs_in_6s * 10; const ok = Math.abs(v - s.rate_bpm) <= Math.max(6, s.rate_bpm * 0.1) || Math.abs(v - six) <= 5; if (ok) right++;
      fb.replaceChildren(h('div', { class: ok ? 'msg-good' : 'msg-error' }, ok ? `Correct. The rate is about ${s.rate_bpm} bpm.` : `The rate is about ${s.rate_bpm} bpm.`),
        h('div', { class: 'panel', style: 'margin-top:12px' }, h('h3', {}, 'Check it two ways'),
          h('p', {}, `6-second method: the experts marked ${s.qrs_in_6s} QRS complexes in this 6-second strip. ${s.qrs_in_6s} × 10 = ${six} bpm.`),
          h('p', { style: 'margin:0' }, `R-to-R method: the average R-R interval works out to ${s.rate_bpm} bpm (1500 ÷ small boxes between R waves). For irregular rhythms, use the 6-second method.`),
          h('p', { class: 'source-line', style: 'margin:8px 0 0' }, `${RHYTHMS[s.label].name}. ${SRC[s.db](s)}`)),
        h('button', { class: 'btn', style: 'margin-top:12px', onclick: () => { i++; show(); } }, i + 1 < round.length ? 'Next strip' : 'See results'));
    });
    root.append(h('div', { class: 'scoreline', style: 'margin-bottom:10px' }, h('span', {}, `Strip ${i + 1} of ${round.length}`), h('span', {}, `${right} correct`)),
      sb.box, h('p', { class: 'source-line', style: 'margin:8px 0 16px' }, 'Drag across one R-R interval to measure it. The strip is 6 seconds (30 large boxes).'), form, h('div', { style: 'margin-top:14px' }, fb));
    input.focus();
  }
  async function done() {
    const pts = right * 10; const msg = h('div', { role: 'status' });
    root.replaceChildren(h('div', { class: 'panel' }, h('h2', {}, `${right} of ${round.length} within range`), msg, h('button', { class: 'btn', onclick: start }, 'Play another round')));
    try { await saveScore({ activity: 'rate', points: pts, correct: right, total: round.length }); msg.className = 'msg-good'; msg.textContent = `${pts} points added to your total.`; }
    catch (err) { msg.className = 'msg-error'; msg.textContent = `Your score didn’t save: ${err.message}`; }
  }
  start();
  return () => destroy && destroy();
}

function library(root, strips) {
  const labels = Object.keys(RHYTHMS).filter((l) => strips.some((s) => s.label === l));
  let destroy = []; let cur = labels[0], k = 0;
  const list = h('div', { class: 'decks', style: 'margin-bottom:16px' }); const view = h('div', {});
  const intro = h('details', { class: 'panel', style: 'margin-bottom:16px' }, h('summary', { style: 'cursor:pointer;font-weight:700' }, 'How the heart’s electrical system makes these waves'),
    h('div', { class: 'split', style: 'margin-top:14px;align-items:center' },
      h('figure', { style: 'margin:0' }, h('img', { src: asset('img/servier_conduction.png'), alt: 'Illustration of the heart’s conduction system: SA node, AV node, bundle of His, bundle branches and Purkinje fibers', style: 'width:100%;max-width:420px;display:block;margin:auto' }),
        h('figcaption', { class: 'source-line' }, 'Illustration: Servier Medical Art, CC BY 4.0 (upscaled).')),
      h('div', {}, h('p', {}, 'The SA node fires first (60-100 per minute) and spreads through the atria: that is the P wave. The AV node briefly holds the impulse (the flat PR segment) so the ventricles can fill.'),
        h('p', {}, 'The impulse then races down the bundle of His, the right and left bundle branches and the Purkinje fibers: that is the QRS complex. The ventricles recover during the T wave.'),
        h('p', { style: 'margin:0' }, 'Backup pacemakers: the AV junction fires at 40-60 per minute, and the ventricles at 20-40.'))));
  root.append(intro, list, view);
  function render() {
    destroy.forEach((d) => d()); destroy = [];
    list.replaceChildren(...labels.map((l) => h('button', { class: 'deck-row', 'aria-pressed': String(l === cur), onclick: () => { cur = l; k = 0; render(); } }, RHYTHMS[l].name, h('small', {}, `${strips.filter((s) => s.label === l).length} strips`))));
    const ex = strips.filter((s) => s.label === cur); const s = ex[k % ex.length]; const sb = stripBlock(s, { beats: s.db === 'mitdb' }); destroy.push(sb.destroy);
    view.replaceChildren(h('div', { class: 'split', style: 'margin-top:0' },
      h('div', {}, sb.box, h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:10px;flex-wrap:wrap' },
        h('span', { class: 'source-line' }, `Example ${(k % ex.length) + 1} of ${ex.length}${s.db === 'mitdb' ? ' · red letters are the experts’ beat labels (N normal, V PVC, A PAC, / paced)' : ''}`),
        h('button', { class: 'btn secondary', onclick: () => { k++; render(); } }, 'Next example')), h('p', { class: 'source-line', style: 'margin-top:8px' }, SRC[s.db](s))),
      h('div', { class: 'panel' }, h('h2', {}, RHYTHMS[cur].name), criteria(cur), s.rate_bpm ? h('p', { style: 'margin:12px 0 0' }, `This strip: ${s.rate_bpm} bpm.`) : null)));
  }
  render();
  return () => destroy.forEach((d) => d());
}

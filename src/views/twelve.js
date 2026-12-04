import { h, shuffle } from '../lib/ui.js';
import { content, saveScore } from '../lib/data.js';
import { twelveCanvas } from '../lib/ekg.js';

// Where to look for each finding: textbook lead groups (the diagnosis itself comes from PTB-XL's cardiologists).
const LOOK = {
  IMI: 'Inferior leads II, III, aVF: Q waves and/or ST-T changes.', ASMI: 'Septal and anterior leads V1-V4.', AMI: 'Anterior leads V3-V4 (often V1-V4).',
  ALMI: 'Anterior and lateral leads: V3-V6, I, aVL.', ILMI: 'Inferior and lateral leads: II, III, aVF, V5-V6.', ISCAL: 'ST depression / T inversion in anterior and lateral leads.',
  ISCAN: 'ST depression / T inversion in V1-V4.', CLBBB: 'QRS ≥ 0.12 s; broad, notched R in I, aVL, V5-V6; deep S in V1.', CRBBB: 'QRS ≥ 0.12 s; rSR’ (“rabbit ears”) in V1-V2; wide S in I and V6.',
  LAFB: 'Left axis deviation: lead I positive, II and aVF mostly negative.', WPW: 'Short PR and a slurred upstroke (delta wave) on the QRS.', LVH: 'Very tall R waves in V5-V6 and deep S waves in V1-V2.',
  '1AVB': 'PR interval longer than 0.20 s on every beat.', '2AVB': 'Some P waves are not followed by a QRS.', '3AVB': 'P waves and QRS complexes march independently.',
  AFIB: 'No P waves; irregularly irregular rhythm.', AFLT: 'Sawtooth flutter waves, best seen in II, III, aVF and V1.', LNGQT: 'QT interval long for the heart rate.',
  PACE: 'Pacing spikes before the complexes.', NORM: 'Rate 60-100, normal intervals, no ST or T-wave changes.', SBRAD: 'Sinus rhythm below 60.', STACH: 'Sinus rhythm above 100.',
  SARRH: 'Sinus rhythm with R-R intervals that vary with breathing.', PVC: 'Early, wide QRS with no P wave.', BIGU: 'Every other beat is premature.', TRIGU: 'Every third beat is premature.',
  SVTAC: 'Fast, narrow-QRS rhythm above the ventricles.', PSVT: 'Sudden-onset fast, narrow-QRS rhythm.',
};

export default async function (root) {
  const idx = await content('data/twelve/index.json');
  const cases = idx.cases;
  const page = h('div', { class: 'page' }); root.append(page);
  const holder = h('div', {});
  page.append(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, '12-lead EKGs'), h('p', {}, `${cases.length} real 12-leads from the PTB-XL database. Every diagnosis was made by cardiologists.`))), holder);
  const ROUND = 8; let round = [], i = 0, right = 0, destroy = null;
  const titles = [...new Set(cases.map((c) => c.title))];
  const groupOf = (t) => (/infarction|Ischemia/i.test(t) ? 'mi' : /block|Wolff|hypertrophy|Long QT/i.test(t) ? 'cond' : 'rhythm');
  function start() { const byTag = {}; cases.forEach((c) => { (byTag[c.tag] ||= []).push(c); }); round = shuffle(Object.keys(byTag)).slice(0, ROUND).map((t) => shuffle(byTag[t])[0]); i = 0; right = 0; show(); }
  async function show() {
    if (destroy) destroy(); holder.replaceChildren();
    const c = round[i]; if (!c) return done();
    const d = await content(`data/twelve/${c.id}.json`);
    const cv = h('canvas', { role: 'img', 'aria-label': '12-lead EKG in the standard 3 by 4 layout with a lead II rhythm strip' });
    const box = h('div', { class: 'strip-wrap' }, cv); holder.append(h('div', { class: 'scoreline', style: 'margin-bottom:10px' }, h('span', {}, `EKG ${i + 1} of ${round.length}`), h('span', {}, `${right} correct`)), box);
    destroy = twelveCanvas(cv, d.leads, d.fs).destroy;
    const same = titles.filter((t) => t !== c.title && groupOf(t) === groupOf(c.title)); const other = titles.filter((t) => t !== c.title && !same.includes(t));
    const opts = shuffle([c.title, ...shuffle(same).slice(0, 2), ...shuffle(other)].slice(0, 4));
    const fb = h('div', { role: 'status' }); let answered = false;
    const btns = opts.map((t) => h('button', { class: 'choice', onclick: (e) => {
      if (answered) return; answered = true; const ok = t === c.title; if (ok) right++;
      btns.forEach((b, k) => { if (opts[k] === c.title) b.classList.add('right'); else if (b === e.currentTarget) b.classList.add('wrong'); });
      fb.replaceChildren(h('div', { class: ok ? 'msg-good' : 'msg-error' }, ok ? 'Correct.' : `The main finding is ${c.title.toLowerCase()}.`),
        h('div', { class: 'panel', style: 'margin-top:12px' }, h('h3', {}, 'The cardiologists’ statements'), h('ul', { style: 'margin:0 0 10px;padding-left:20px' }, d.statements.map((s) => h('li', {}, capital(s.text)))),
          LOOK[c.tag] ? h('p', { style: 'margin:0' }, h('strong', {}, 'Where to look: '), LOOK[c.tag]) : null,
          h('p', { class: 'source-line', style: 'margin:8px 0 0' }, `PTB-XL record ${d.ecg_id} (${d.sex}, ${Math.round(d.age)}). Wagner et al., PhysioNet, CC BY 4.0.`)),
        h('button', { class: 'btn', style: 'margin-top:12px', onclick: () => { i++; show(); } }, i + 1 < round.length ? 'Next EKG' : 'See results'));
    } }, t));
    holder.append(h('h2', { style: 'margin-top:18px' }, 'What is the main finding?'), h('div', { class: 'choices' }, btns), h('div', { style: 'margin-top:14px' }, fb));
  }
  async function done() {
    const pts = right * 15; const msg = h('div', { role: 'status' });
    holder.replaceChildren(h('div', { class: 'panel' }, h('h2', {}, `${right} of ${round.length} correct`), msg, h('button', { class: 'btn', onclick: start }, 'Play another round')));
    try { await saveScore({ activity: 'twelve', points: pts, correct: right, total: round.length }); msg.className = 'msg-good'; msg.textContent = `${pts} points added to your total.`; }
    catch (err) { msg.className = 'msg-error'; msg.textContent = `Your score didn’t save: ${err.message}`; }
  }
  start();
  return () => destroy && destroy();
}
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

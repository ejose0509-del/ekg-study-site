import { h } from '../lib/ui.js';
import { content, asset, saveScore } from '../lib/data.js';
import { beep, buzz } from '../lib/sound.js';
import { AHA } from './placement-data.js';

// 2D placement on illustrations rendered from the same measured body.
const SETS = [
  { id: 'chest', img: 'img/diagram_front_chest.png', key: 'front_chest', title: 'Chest, front', leads: ['V1', 'V2', 'V4', 'V3', 'V5'], tol: 0.028 },
  { id: 'side', img: 'img/diagram_left_side.png', key: 'left_side', title: 'Chest, left side', leads: ['V4', 'V5', 'V6'], tol: 0.03 },
  { id: 'limbs', img: 'img/diagram_front_full.png', key: 'front_full', title: 'Limb leads', leads: ['RA', 'LA', 'RL', 'LL'], tol: 0.04 },
];
const LABEL = { V1: '4th intercostal space, right sternal border', V2: '4th intercostal space, left sternal border', V3: 'Halfway between V2 and V4', V4: '5th intercostal space, left midclavicular line', V5: 'Left anterior axillary line, level with V4', V6: 'Left midaxillary line, level with V4', RA: 'Right forearm', LA: 'Left forearm', RL: 'Right lower leg', LL: 'Left lower leg' };

export default function place2d(root) {
  const wrap = h('div', { class: 'game' }); root.append(wrap);
  let set = SETS[0]; let pts = null; let i = 0, misses = 0, first = 0, score = 0;
  const imgBox = h('div', { class: 'stage', style: 'min-height:0;background:#fff;display:grid;place-items:center;cursor:crosshair' });
  const img = h('img', { alt: 'Illustration of the patient for electrode placement. Click where the electrode goes.', style: 'max-width:100%;max-height:78vh;display:block;user-select:none', draggable: 'false' });
  const layer = h('div', { style: 'position:absolute;inset:0;pointer-events:none' });
  const holder = h('div', { style: 'position:relative;display:inline-block' }, img, layer); imgBox.append(holder);
  const side = h('div', { class: 'side' }); wrap.append(imgBox, side);
  const card = h('div', { class: 'target-card', 'aria-live': 'polite' }); const fb = h('div', { class: 'feedback', role: 'status' });
  const pick = h('div', { style: 'display:grid;gap:6px' });

  async function startSet(s) {
    set = s; i = 0; misses = 0; first = 0; score = 0; layer.replaceChildren();
    pts = (await content('data/diagram_points.json'))[s.key].points; img.src = asset(s.img);
    pick.replaceChildren(...SETS.map((x) => h('button', { class: 'deck-row', 'aria-pressed': String(x === s), onclick: () => startSet(x) }, x.title, h('small', {}, x.leads.join(' ')))));
    side.replaceChildren(card, fb, pick); next();
  }
  function next() {
    const lead = set.leads[i];
    if (!lead) return done();
    misses = 0; fb.className = 'feedback'; fb.textContent = '';
    card.replaceChildren(h('div', { class: 'lead' }, h('span', { class: 'swatch', style: `background:${AHA[lead]}` }), lead), h('p', {}, LABEL[lead]));
  }
  function dot(x, y, color, label) {
    layer.append(h('div', { style: `position:absolute;left:${x * 100}%;top:${y * 100}%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:${color};border:2px solid #222;box-shadow:0 1px 3px rgba(0,0,0,.4)` }),
      h('div', { class: 'label3d', style: `left:${x * 100}%;top:${y * 100}%` }, label));
  }
  img.addEventListener('click', (e) => {
    const lead = set.leads[i]; if (!lead || !pts) return;
    const r = img.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const [tx, ty] = pts['lm_' + lead]; const aspect = r.height / r.width; const d = Math.hypot(x - tx, (y - ty) * aspect);
    if (d <= set.tol) { beep(); if (!misses) first++; score += [15, 8, 3, 0][Math.min(misses, 3)]; dot(tx, ty, AHA[lead], lead); fb.className = 'feedback msg-good'; fb.textContent = misses ? `Got it on try ${misses + 1}.` : 'Correct.'; i++; setTimeout(next, 350); }
    else {
      buzz(); misses++; imgBox.classList.remove('buzz'); void imgBox.offsetWidth; imgBox.classList.add('buzz'); setTimeout(() => imgBox.classList.remove('buzz'), 450);
      const up = y < ty, lr = x < tx; fb.className = 'feedback msg-error';
      fb.textContent = `Not there. Try ${Math.abs(y - ty) > Math.abs(x - tx) ? (up ? 'lower' : 'higher') : (lr ? 'further right on the screen' : 'further left on the screen')}.`;
      if (misses >= 3) { dot(tx, ty, '#f3d0d0', lead); fb.textContent = `Here’s where ${lead} goes: ${LABEL[lead]}.`; i++; setTimeout(next, 1400); }
    }
  });
  async function done() {
    const msg = h('div', { role: 'status' }); card.replaceChildren(h('div', { class: 'lead' }, 'Done'), h('p', {}, `${first} of ${set.leads.length} on the first try · ${score} points`));
    fb.replaceChildren(msg); fb.className = 'feedback';
    side.append(h('button', { class: 'btn', onclick: () => startSet(set) }, 'Play again'));
    try { await saveScore({ activity: 'placement2d', points: Math.min(score, 100), correct: first, total: set.leads.length, detail: { set: set.id } }); msg.className = 'msg-good'; msg.textContent = `${Math.min(score, 100)} points added.`; }
    catch (err) { msg.className = 'msg-error'; msg.textContent = `Your score didn’t save: ${err.message}`; }
  }
  startSet(SETS[0]);
  return () => wrap.remove();
}

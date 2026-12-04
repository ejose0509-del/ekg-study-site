import { h, dayBadge } from '../lib/ui.js';
import { me, myScores, content, leaderboard } from '../lib/data.js';
import { decode, drawGrid } from '../lib/ekg.js';

const ACTIVITIES = [
  ['placement', 'Electrode placement', 'Place all 10 electrodes on a 3D patient. Practice, timed challenge, stress test, telemetry, right-sided, posterior and more.', 'Exam domain 2: EKG acquisition (44%)'],
  ['strips', 'Rhythm strips', 'Name the rhythm and count the rate on real 6-second strips labeled by experts.', 'Exam domain 3: analysis (24%)'],
  ['twelve', '12-lead EKGs', 'Find the main finding on real 12-leads read by cardiologists: MI, blocks, WPW and more.', 'Exam domain 3: analysis (24%)'],
  ['cards', 'Flashcards', 'Terms, measurements, safety and patient care with spaced repetition.', 'All three domains'],
];

export default async function (root) {
  const p = me();
  const page = h('div', { class: 'page' }); root.append(page);
  const cv = h('canvas', { 'aria-hidden': 'true' });
  const stat = h('div', { class: 'stat' }, 'Loading your points…');
  const hero = h('section', { class: 'hero' }, cv, h('div', { class: 'hero-copy' }, h('h1', {}, `Hi, ${p.display_name}`), stat));
  const acts = h('div', { class: 'activities' }, ACTIVITIES.map(([r, t, d, w]) => h('a', { class: 'activity', href: `#/${r}` }, h('h3', {}, t), h('p', {}, d), h('span', { class: 'weight' }, w))));
  const recent = h('div', { class: 'panel' }, h('h2', {}, 'Your recent rounds'));
  const rank = h('div', { class: 'panel' }, h('h2', {}, 'This week'));
  page.append(hero, acts, h('div', { class: 'split' }, recent, rank));

  // the hero: a real normal sinus rhythm sweeping across EKG paper, like a monitor
  let raf = 0;
  content('data/strips.json').then((d) => {
    const s = d.strips.find((x) => x.label === 'nsr'); const sig = decode(s.signal); const fs = s.fs;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches; const t0 = performance.now();
    const draw = () => {
      const w = cv.clientWidth, hh = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2); if (!w) return;
      if (cv.width !== Math.round(w * dpr)) { cv.width = w * dpr; cv.height = hh * dpr; }
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); const px = 4; drawGrid(g, w / px, hh / px, px);
      const mmW = w / px; const total = Math.ceil(mmW / 25 * fs); const sweep = still ? total : Math.floor(((performance.now() - t0) / 1000) * fs) % total;
      const mid = hh / px * 0.42; g.lineWidth = 2.2; g.lineJoin = 'round';
      const seg = (a, b, alpha) => { g.strokeStyle = `rgba(29,39,66,${alpha})`; g.beginPath(); for (let i = a; i < b; i++) { const x = (i / fs) * 25 * px, y = (mid - sig[i % sig.length] * 10) * px; i === a ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); };
      seg(0, sweep, 1); if (!still) seg(Math.min(total, sweep + Math.round(0.25 * fs)), total, 0.18);
      if (!still) { const x = (sweep / fs) * 25 * px; g.fillStyle = '#c4262e'; g.beginPath(); g.arc(x, (mid - sig[sweep % sig.length] * 10) * px, 4, 0, 7); g.fill(); raf = requestAnimationFrame(draw); }
    };
    draw();
  });

  try {
    const rows = await myScores(200); const week = startOfWeek();
    const total = rows.reduce((a, r) => a + r.points, 0); const wk = rows.filter((r) => new Date(r.created_at) >= week).reduce((a, r) => a + r.points, 0);
    stat.replaceChildren(dayBadge(p.class_day), ` ${wk.toLocaleString()} points this week · ${total.toLocaleString()} total`);
    const names = { placement3d: 'Placement (3D)', placement2d: 'Placement (2D)', scenario: 'Placement scenario', strips: 'Name that rhythm', rate: 'Rate it', twelve: '12-lead', flashcards: 'Flashcards' };
    recent.append(rows.length ? h('table', { class: 'board' }, h('tbody', {}, rows.slice(0, 6).map((r) => h('tr', {}, h('td', {}, names[r.activity] || r.activity), h('td', {}, r.total ? `${r.correct}/${r.total}` : ''), h('td', { class: 'pts' }, `+${r.points}`)))))
      : h('p', { style: 'color:var(--ink-soft);margin:0' }, 'No rounds yet. Start with electrode placement: it’s the biggest part of the exam.'));
  } catch (err) { stat.textContent = 'Points didn’t load.'; recent.append(h('div', { class: 'msg-error' }, err.message)); }
  try {
    const rows = await leaderboard('week'); const i = rows.findIndex((r) => r.user_id === p.id);
    const y = rows.filter((r) => r.class_day === 'yellow').reduce((a, r) => a + Number(r.points), 0); const b = rows.filter((r) => r.class_day === 'blue').reduce((a, r) => a + Number(r.points), 0);
    rank.append(h('p', {}, i >= 0 ? `You’re #${i + 1} of ${rows.length} this week.` : 'Finish a round to get ranked.'),
      h('p', {}, `Yellow Day ${y.toLocaleString()} vs Blue Day ${b.toLocaleString()}.`), h('a', { class: 'btn secondary', href: '#/leaderboard' }, 'Open the leaderboard'));
  } catch { rank.append(h('p', {}, 'The leaderboard didn’t load.')); }
  return () => cancelAnimationFrame(raf);
}
function startOfWeek() { const d = new Date(); const day = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - day); return d; }

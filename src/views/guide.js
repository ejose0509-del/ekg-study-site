import { h, icons } from '../lib/ui.js';
import { content, asset } from '../lib/data.js';
import { standard12, AHA } from './placement-data.js';

// Placement guide: the sheet to read before practicing. Printable.
const SRC = {
  aha: ['Kligfield P, et al. Recommendations for the standardization and interpretation of the ECG, Part I. AHA/ACCF/HRS, Circulation 2007.', 'https://www.ahajournals.org/doi/10.1161/CIRCULATIONAHA.106.180200'],
  scst: ['SCST. Clinical guidelines by consensus: recording a standard 12-lead electrocardiogram (2017).', 'http://www.scst.org.uk/resources/SCST_ECG_Recording_Guidelines_2017'],
  review: ['García-Niebla J, et al. Technical mistakes during the acquisition of the electrocardiogram. Ann Noninvasive Electrocardiol 2009;14(4):389–403.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6932211/'],
  litfl: ['Life in the Fast Lane. Paediatric ECG lead placement; ECG lead positioning.', 'https://litfl.com/paediatric-ecg-lead-placement/'],
  qld: ['Children’s Health Queensland. Electrocardiogram (ECG) in neonates, nursing skill sheet (2024).', 'https://www.childrens.health.qld.gov.au/wp-content/uploads/Neonate-ECG-nursing-skill-sheet.pdf'],
  ge: ['GE HealthCare. How to approach and interpret a pediatric ECG.', 'https://www.gehealthcare.com/insights/article/how-to-approach-and-interpret-pediatric-ecg'],
  act: ['ACT Ambulance Service. 12-lead ECG placement, clinical management guideline.', 'https://www.esa.act.gov.au/sites/default/files/wp-content/uploads/17-12-LEAD-ECG-PLACEMENT-left-justified.pdf'],
};
const cite = (...k) => h('span', { class: 'cite' }, '[', ...k.flatMap((x, i) => [i ? ', ' : '', h('a', { href: `#src-${x}` }, Object.keys(SRC).indexOf(x) + 1)]), ']');

const AGES = [
  { id: 'infant', title: 'Infant and newborn', show: ['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V4R', 'V3R', 'V7', 'RAp', 'LAp', 'RL', 'LL'], extra: ['V4R', 'V3R', 'V7'],
    points: [
      ['Same landmarks as adults: V1 and V2 in the 4th space beside the sternum, V4 in the 5th space at the midclavicular line, V5 and V6 level with V4.', ['qld']],
      ['Add V4R (5th space, right midclavicular line). In young children the right ventricle extends to the right of the sternum. Many pediatric labs record 15 leads: V3R, V4R and V7.', ['litfl', 'ge']],
      ['The chest is small: electrodes may need to be cut in half so they don’t touch.', ['qld']],
      ['Keep the baby warm (heated cot if possible) and record when they’re lying quietly.', ['qld']],
      ['Limb electrodes stay on the limbs, never on the torso: above the elbows on the arms, and on the lower legs.', ['ge']],
    ] },
  { id: 'child', title: 'Young child (under 5)', show: ['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V4R', 'V3R', 'V7', 'RAp', 'LAp', 'RL', 'LL'], extra: ['V4R', 'V3R', 'V7'],
    points: [
      ['V4R is needed under age five, at the mirror of V4 on the right side. Label it V4R on the tracing.', ['litfl']],
      ['V3R goes halfway between V1 and V4R; V7 goes after V6 on the posterior axillary line (15-lead EKG).', ['ge']],
      ['Upper arm and upper leg sites cut down on movement. Coach the child to stay still, or record while a caregiver holds them calm.', ['litfl']],
    ] },
  { id: 'school', title: 'School-age child and teen', show: ['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'RA', 'LA', 'RL', 'LL', 'V4R', 'V3R', 'V7'], extra: ['V4R', 'V3R', 'V7'],
    points: [
      ['Standard adult positions. Larger children usually have room for full-size electrodes without overlap.', ['ge']],
      ['Many pediatric clinics still add V3R, V4R and V7 (shown hollow). Follow the order.', ['ge']],
    ] },
  { id: 'older', title: 'Older adult', show: ['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'RA', 'LA', 'RL', 'LL', 'RAp', 'LAp', 'RLp', 'LLp'], extra: ['RAp', 'LAp', 'RLp', 'LLp'],
    points: [
      ['Standard positions. A semi-reclined position (about 45°) is fine and is often more comfortable.', ['scst']],
      ['Tremor: move limb electrodes up the limbs (hollow circles), both sides at the same level, and note it on the tracing. Never move them onto the torso.', ['scst']],
      ['Thin, fragile skin: prepare gently and remove electrodes slowly.', ['scst']],
    ] },
];

export default async function (root) {
  const page = h('article', { class: 'page guide' });
  root.append(page);
  const img = (f, alt) => h('img', { src: asset(`img/guide/${f}.webp`), alt, loading: 'lazy' });

  page.append(
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Placement guide'), h('p', {}, 'Read this before you practice. Every figure uses the same measured patients as the 3D game.')),
      h('div', { class: 'row-actions no-print' }, h('button', { class: 'btn secondary', onclick: () => print() }, 'Print'), h('a', { class: 'btn', href: '#/placement?mode=practice' }, 'Practice now'))),

    h('section', { class: 'g-sec' },
      h('h2', {}, 'Find the landmarks first'),
      h('div', { class: 'g-split' },
        h('figure', {}, img('landmarks_ribs', 'Ribcage inside the chest: the angle of Louis at the 2nd rib, ribs 1 to 6 numbered, V1 and V2 between ribs 4 and 5, V4 in the 5th space.'),
          h('figcaption', {}, 'Ribs measured from BodyParts3D, fitted inside the patient. The angle of Louis marks the 2nd rib.')),
        h('ol', { class: 'g-steps' },
          h('li', {}, h('strong', {}, 'Angle of Louis. '), 'Run a finger down the sternum until you feel a horizontal ridge. The 2nd rib attaches here. ', cite('scst')),
          h('li', {}, h('strong', {}, 'Count down. '), 'Slide just below it into the 2nd intercostal space, then count the 3rd and 4th spaces. V1 is in the 4th space at the right edge of the sternum. ', cite('scst')),
          h('li', {}, h('strong', {}, 'Count again on the left. '), 'The spaces on each side don’t always line up, so count again for V2. ', cite('scst')),
          h('li', {}, h('strong', {}, 'Midclavicular line. '), 'A line straight down from the middle of the collarbone. V4 sits on it in the 5th space.'),
          h('li', {}, h('strong', {}, 'Axillary lines. '), 'Anterior: down from the front fold of the armpit (V5). Mid: down from the middle of the armpit (V6). Both level with V4, not following the rib space down.'),
          h('li', {}, h('strong', {}, 'Never use the nipple. '), 'Its position varies too much between people. ', cite('act'))))),

    h('section', { class: 'g-sec' },
      h('h2', {}, 'The 10 electrodes'),
      h('div', { class: 'g-figs' },
        h('figure', {}, img('adult_full', 'Whole patient with RA and LA on the inner forearms and RL and LL above the ankles.'), h('figcaption', {}, 'Limb electrodes')),
        h('figure', {}, img('adult_male_chest', 'Male chest with V1 to V6.'), h('figcaption', {}, 'Chest electrodes'))),
      h('div', { class: 'g-table-wrap' }, h('table', { class: 'g-table' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Electrode'), h('th', {}, 'Where'), h('th', {}, 'Why there'), h('th', {}, 'If it’s misplaced'))),
        h('tbody', {}, standard12().sort((a, b) => order(a.lead) - order(b.lead)).map((x) => h('tr', {},
          h('th', { scope: 'row' }, h('span', { class: 'swatch', style: `background:${x.color}` }), x.lead),
          h('td', {}, x.how), h('td', {}, x.why), h('td', {}, x.pitfall)))))),
      h('p', { class: 'muted' }, 'Positions: ', cite('aha', 'scst'), ' Lead views: V1–V2 septal, V3–V4 anterior, V5–V6 and I, aVL lateral, II, III, aVF inferior. ', cite('litfl'), ' Misplacement effects: ', cite('review'))),

    h('section', { class: 'g-sec' },
      h('h2', {}, 'Female patients'),
      h('div', { class: 'g-split' },
        h('figure', {}, img('adult_female_chest', 'Female chest with the left breast lifted: V4, V5 and V6 on the chest wall underneath.'), h('figcaption', {}, 'Breast lifted. V4–V6 go on the chest wall, not on the breast.')),
        h('ul', { class: 'g-points' },
          h('li', {}, 'When breast tissue covers the sites, V4, V5 and V6 go ', h('strong', {}, 'under the breast'), ' on the chest wall. ', cite('scst')),
          h('li', {}, 'Find the 5th space by lifting the breast. Lift with the back of your hand to keep contact to a minimum. ', cite('scst')),
          h('li', {}, 'Placing electrodes on top of the breast lowers V3’s voltage and raises V5–V6, which can change the reading. ', cite('review')),
          h('li', {}, 'Explain what you’re doing and why before you start, keep the patient covered except where you’re working, and offer a chaperone.'),
          h('li', {}, 'In the 3D game, use “Lift breast” on the female patient.')))),

    h('section', { class: 'g-sec' },
      h('h2', {}, 'By age'),
      h('p', { class: 'muted' }, 'Outlines traced from MakeHuman infant, toddler, school-age and older-adult bodies; targets from the same fitted ribcage. Solid circles: standard electrodes. Hollow: extra or alternative sites.'),
      h('div', { class: 'g-ages', id: 'ages' })),

    h('section', { class: 'g-sec' },
      h('h2', {}, 'Special situations'),
      h('dl', { class: 'g-dl' },
        ...dl('Stress test or monitoring (Mason-Likar)', 'Arm electrodes below the outer collarbones, leg electrodes on the lower abdomen. They stay on during movement, but the waves differ from a standard EKG, so the tracing is labeled.', ['review']),
        ...dl('Tremor', 'Move limb electrodes up the limbs (upper arms, thighs), the same level on both sides. Note it on the tracing.', ['scst']),
        ...dl('Amputation or cast', 'Place the electrode on the remaining limb and move the opposite electrode to match.', ['scst']),
        ...dl('Right-sided EKG', 'Chest leads mirrored to the right: V4R in the 5th space at the right midclavicular line looks at the right ventricle.', ['litfl']),
        ...dl('Posterior leads', 'V7 posterior axillary line, V8 below the tip of the scapula, V9 beside the spine, all level with V6.', ['litfl']),
        ...dl('Any non-standard site', 'Label it on the recording, including electronically stored EKGs, so nobody misreads the changed waves.', ['scst']))),

    h('section', { class: 'g-sec' },
      h('h2', {}, 'Sources'),
      h('ol', { class: 'g-src' }, Object.entries(SRC).map(([k, [t, u]]) => h('li', { id: `src-${k}` }, h('a', { href: u, target: '_blank', rel: 'noopener' }, t)))),
      h('p', { class: 'muted' }, 'Bodies: MakeHuman (CC0). Anatomy: BodyParts3D, DBCLS (CC BY 4.0). This guide summarizes the sources in our own words; follow your facility’s policy.')));

  const data = await content('data/age_diagrams.json');
  const wrap = page.querySelector('#ages');
  for (const a of AGES) wrap.append(ageCard(a, data[a.id]));
}

function order(l) { return ['RA', 'LA', 'RL', 'LL', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'].indexOf(l); }
function dl(t, d, s) { return [h('dt', {}, t), h('dd', {}, d, ' ', cite(...s))]; }

function ageCard(a, d) {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (n, attrs) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  const P = d.pts; const col = (k) => AHA[k.replace(/p$/, '')] || AHA.C;
  const body = (svg, sw) => { for (const p of d.paths) svg.append(el('path', { d: p, fill: '#f6ebe7', stroke: '#1d2742', 'stroke-width': sw, 'stroke-linejoin': 'round' })); };
  const dot = (svg, k, r, sw) => {
    const hollow = a.extra.includes(k); const [x, y] = P[k];
    svg.append(el('circle', { cx: x, cy: y, r, fill: hollow ? '#fff' : col(k), stroke: hollow ? (col(k) === '#f5f5f5' ? '#1d2742' : col(k)) : '#1d2742', 'stroke-width': hollow ? sw * 1.6 : sw * 0.8 }));
  };
  // chest close-up
  const cx = (P.V1[0] + P.V2[0]) / 2; const k = Math.abs(P.V6[0] - cx) * 2.0; const cy = (P.V1[1] + P.V4[1]) / 2;
  const chest = el('svg', { viewBox: `${cx - k} ${cy - 0.62 * k} ${2 * k} ${1.25 * k}`, role: 'img', 'aria-label': `${a.title}: chest electrode positions`, class: 'age-chest' });
  body(chest, k / 90);
  const r = k / 24, fs = k / 9.5;
  const OFF = { V1: [-0.8, -1.6], V2: [0.8, -1.6], V3: [1.3, -0.6], V4: [-0.3, 1.9], V5: [0.2, 1.9], V6: [0.6, -1.7], V4R: [-0.3, 1.9], V3R: [-1.3, -0.4], V7: [1.4, 1.0] };
  for (const kk of a.show) {
    if (!P[kk] || !OFF[kk]) continue;
    dot(chest, kk, r, k / 70);
    const [ox, oy] = OFF[kk]; const [x, y] = P[kk];
    const t = el('text', { x: x + ox * r * 1.6, y: y + oy * r * 1.5 + fs * 0.35, 'text-anchor': ox < -0.5 ? 'end' : ox > 0.5 ? 'start' : 'middle', class: 'age-lab', 'font-size': fs, 'stroke-width': fs / 4 });
    t.textContent = kk; chest.append(t);
  }
  // whole body, limb electrodes
  const top = 8, bottom = Math.max(P.RL[1], P.LL[1]) + 30;
  const full = el('svg', { viewBox: `0 ${top} ${d.w} ${bottom - top}`, role: 'img', 'aria-label': `${a.title}: limb electrode positions`, class: 'age-full' });
  body(full, 2.4);
  for (const kk of a.show) if (P[kk] && !OFF[kk]) dot(full, kk, d.w / 34, 3);
  const limbs = a.show.filter((x) => !OFF[x]);
  return h('div', { class: 'age-card' }, h('h3', {}, a.title), h('div', { class: 'age-figs' }, chest, full),
    h('p', { class: 'age-key' }, 'Limbs: ', limbs.map((x, i) => [i ? ', ' : '', h('span', { class: 'swatch', style: `background:${a.extra.includes(x) ? '#fff' : col(x)};border-color:${col(x) === '#f5f5f5' ? '#1d2742' : col(x)}` }), x.replace(/p$/, '') + (a.extra.includes(x) ? ' (alt.)' : '')]).flat()),
    h('ul', { class: 'g-points' }, a.points.map(([txt, s]) => h('li', {}, txt, ' ', cite(...s)))));
}

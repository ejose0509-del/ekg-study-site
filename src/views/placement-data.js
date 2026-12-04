// Electrode definitions, explanations and scenarios for the placement game.
// Target positions are measured on each patient: BodyParts3D ribs, sternum and clavicles fitted inside the
// MakeHuman body (see public/data/landmarks_*.json). Explanations follow AHA/ACC/HRS 2007 and SCST 2017.
export const AHA = {
  RA: '#f5f5f5', LA: '#1b1b1b', RL: '#2e9e4f', LL: '#c8312b',
  V1: '#d32f2f', V2: '#f2c200', V3: '#2e9e4f', V4: '#1e63c6', V5: '#ef7d00', V6: '#7b3fb5', C: '#7a4b2a',
};

// Where it goes and how to find it
export const HOW = {
  RA: 'Right arm: inner forearm, on soft tissue a hand-width above the wrist.',
  LA: 'Left arm: the same spot on the left forearm.',
  RL: 'Right leg: inner lower leg above the ankle, off the shinbone. This one is the ground.',
  LL: 'Left leg: the same level on the left lower leg.',
  V1: '4th intercostal space, right edge of the sternum. Find the angle of Louis, slide down and to the right into the 2nd space, then count down to the 4th.',
  V2: '4th intercostal space, left edge of the sternum. Count the spaces again on the left: they don’t always line up with the right.',
  V3: 'Halfway between V2 and V4. Place V4 first, then come back for V3.',
  V4: '5th intercostal space on the midclavicular line (straight down from the middle of the collarbone).',
  V5: 'Anterior axillary line (front fold of the armpit), level with V4.',
  V6: 'Midaxillary line (middle of the armpit), level with V4 and V5.',
};

// Why it goes there (what the lead looks at, and what the spot protects against)
export const WHY = {
  RA: 'RA, LA and LL make the triangle the six limb leads are built from (I, II, III, aVR, aVL, aVF). Together they look at the heart from the front, top to bottom.',
  LA: 'With RA it makes lead I and aVL, which look at the high lateral wall of the left ventricle.',
  LL: 'The left leg is the positive end of leads II, III and aVF, the inferior leads that look up at the bottom of the heart.',
  RL: 'RL is the reference (ground). It isn’t part of any lead; it helps the machine cancel electrical noise.',
  V1: 'V1 and V2 sit on either side of the sternum, right over the septum between the ventricles.',
  V2: 'V1 and V2 together are the septal leads. V2 also starts to see the front of the left ventricle.',
  V3: 'V3 and V4 face the anterior wall of the left ventricle. V3 bridges the septal and anterior views.',
  V4: 'V4 sits over the apex and anterior wall of the left ventricle. It anchors the level for V5 and V6.',
  V5: 'V5 and V6 look at the lateral wall of the left ventricle, together with leads I and aVL.',
  V6: 'V6 is the far lateral view of the left ventricle. It must be level with V4, not lower.',
};

// What goes wrong if it's misplaced (shown after a miss or in the reference sheet)
export const PITFALL = {
  V1: 'The most common mistake is putting V1 and V2 too high (2nd or 3rd space). That flips the P wave negative, can make an rSr′ pattern that looks like a bundle branch block, and shrinks the R wave about 1 mm for every space too high.',
  V2: 'Too high gives the same false patterns as a high V1. Count down on the left side instead of copying V1’s height.',
  V3: 'V3 drifts when V4 is wrong. Fix V4 first, then put V3 exactly halfway.',
  V4: 'V4 is often placed too low and too far left. On women it goes on the chest wall under the breast, not on top of it.',
  V5: 'Don’t follow the 5th rib space as it curves down the side. V5 and V6 stay level with V4.',
  V6: 'If V6 drifts too far left (toward the back) it can show a qR pattern that looks like an old lateral heart attack.',
  RA: 'Swapping RA and LA flips lead I upside down (inverted P, QRS and T) and can look like dextrocardia.',
  LA: 'Swapping LA and LL shifts the P-wave axis and can move the signs of an inferior MI into the wrong leads.',
  LL: 'Limb electrodes belong on the limbs. Putting them on the torso changes the wave sizes and shifts the axis to the right.',
  RL: 'If the ground ends up on an arm, one of leads I, II or III can go almost flat.',
};

const t = (id, lead, opts = {}) => ({ id, lead, color: AHA[lead] || AHA.C, how: HOW[lead] || '', why: WHY[lead] || '', pitfall: PITFALL[lead] || '', tol: 0.02, ...opts });

export function standard12() {
  return [
    t('RA', 'RA', { tol: 0.045, view: 'rarm' }), t('LA', 'LA', { tol: 0.045, view: 'larm' }),
    t('RL', 'RL', { tol: 0.045, view: 'legs' }), t('LL', 'LL', { tol: 0.045, view: 'legs' }),
    t('V1', 'V1', { view: 'chest' }), t('V2', 'V2', { view: 'chest' }), t('V4', 'V4', { view: 'chest' }), t('V3', 'V3', { view: 'chest' }),
    t('V5', 'V5', { tol: 0.025, view: 'lside' }), t('V6', 'V6', { tol: 0.025, view: 'lside' }),
  ];
}

export const SCENARIOS = [
  {
    id: 'female', title: 'Female patient', patient: 'female',
    brief: 'A 12-lead on a woman. V4, V5 and V6 go on the chest wall under the left breast, not on top of it. Use “Lift breast” (in real life, lift with the back of your hand and explain why first).',
    targets: () => standard12().filter((x) => x.lead.startsWith('V')),
  },
  {
    id: 'stress', title: 'Treadmill stress test',
    brief: 'A 54-year-old is scheduled for an exercise stress test. Limb electrodes go on the torso so they stay on while the patient walks (Mason-Likar placement). Then place the chest leads as usual.',
    targets: () => [
      t('ML_RA', 'RA', { tol: 0.04, how: 'Right infraclavicular fossa: the hollow just below the outer part of the right collarbone.', view: 'chest', why: 'Torso positions keep the limb electrodes still during exercise. The tracing is labeled as modified, because waves look different than with true limb placement.' }),
      t('ML_LA', 'LA', { tol: 0.04, how: 'Left infraclavicular fossa: just below the outer part of the left collarbone.', view: 'chest' }),
      t('ML_RL', 'RL', { tol: 0.045, how: 'Right lower abdomen: between the bottom of the rib cage and the top of the hip bone.', view: 'abdomen' }),
      t('ML_LL', 'LL', { tol: 0.045, how: 'Left lower abdomen, toward the flank: between the bottom of the rib cage and the top of the hip bone.', view: 'abdomen' }),
      ...standard12().filter((x) => x.lead.startsWith('V')),
    ],
  },
  {
    id: 'tele3', title: '3-lead telemetry',
    brief: 'Set up a patient on 3-lead cardiac monitoring. “White on right, smoke (black) over fire (red).”',
    targets: () => [
      t('ML_RA', 'RA', { tol: 0.045, how: 'White: below the right collarbone.', view: 'chest' }),
      t('ML_LA', 'LA', { tol: 0.045, how: 'Black: below the left collarbone.', view: 'chest' }),
      t('ML_LL', 'LL', { tol: 0.05, how: 'Red: left lower rib cage / upper abdomen.', view: 'abdomen' }),
    ],
  },
  {
    id: 'tele5', title: '5-lead telemetry',
    brief: 'Same as 3-lead plus the green ground on the right and one chest lead (brown) in the V1 position.',
    targets: () => [
      t('ML_RA', 'RA', { tol: 0.045, how: 'White: below the right collarbone.', view: 'chest' }),
      t('ML_LA', 'LA', { tol: 0.045, how: 'Black: below the left collarbone.', view: 'chest' }),
      t('ML_RL', 'RL', { tol: 0.05, how: 'Green: right lower abdomen.', view: 'abdomen' }),
      t('ML_LL', 'LL', { tol: 0.05, how: 'Red: left lower abdomen.', view: 'abdomen' }),
      t('V1', 'C', { label: 'Chest (brown)', how: 'Brown chest lead, usually in the V1 position: 4th intercostal space, right sternal border.', view: 'chest', why: WHY.V1 }),
    ],
  },
  {
    id: 'tremor', title: 'Patient with a tremor',
    brief: 'This patient’s hands and feet shake, which puts noise on the limb leads. Move the limb electrodes up the limbs (upper arms and thighs) and keep both sides at the same level. Note the change on the tracing.',
    targets: () => [
      t('AMP_RA', 'RA', { tol: 0.05, how: 'Right upper arm, on soft tissue.', view: 'arms', why: 'Moving up the limb (not onto the torso) cuts tremor noise and keeps the waves close to standard. Both arms at the same level.' }),
      t('AMP_LA', 'LA', { tol: 0.05, how: 'Left upper arm, the same level as RA.', view: 'arms' }),
      t('AMP_RL', 'RL', { tol: 0.05, how: 'Right thigh.', view: 'thighs' }),
      t('AMP_LL', 'LL', { tol: 0.05, how: 'Left thigh, the same level as RL.', view: 'thighs' }),
    ],
  },
  {
    id: 'right', title: 'Right-sided EKG',
    brief: 'The provider suspects a right ventricular infarction and orders a right-sided EKG. The chest leads are mirrored onto the right side of the chest.',
    targets: () => [
      t('V2', 'C', { label: 'V1R', how: 'V1R is the mirror of V1: 4th intercostal space, LEFT sternal border (the usual V2 spot).', view: 'chest' }),
      t('V1', 'C', { label: 'V2R', how: 'V2R: 4th intercostal space, RIGHT sternal border (the usual V1 spot).', view: 'chest' }),
      t('V4R', 'C', { label: 'V4R', how: 'V4R: 5th intercostal space, RIGHT midclavicular line.', view: 'chest', why: 'V4R looks at the right ventricle. ST elevation there is a key sign of right ventricular infarction.' }),
      t('V3R', 'C', { label: 'V3R', how: 'V3R: halfway between V2R and V4R.', view: 'chest' }),
      t('V5R', 'C', { label: 'V5R', tol: 0.025, how: 'V5R: right anterior axillary line, level with V4R.', view: 'rside' }),
      t('V6R', 'C', { label: 'V6R', tol: 0.025, how: 'V6R: right midaxillary line, level with V4R.', view: 'rside' }),
    ],
  },
  {
    id: 'posterior', title: 'Posterior leads (V7-V9)',
    brief: 'To look for a posterior MI, add V7, V8 and V9 on the patient’s back, all at the same level as V6.',
    targets: () => [
      t('V7', 'C', { label: 'V7', tol: 0.025, how: 'V7: left posterior axillary line, level with V6.', view: 'backside', why: 'The back of the left ventricle has no standard lead. V7–V9 look at it directly.' }),
      t('V8', 'C', { label: 'V8', tol: 0.025, how: 'V8: below the tip of the left shoulder blade (midscapular line), level with V6.', view: 'back' }),
      t('V9', 'C', { label: 'V9', tol: 0.025, how: 'V9: left paraspinal area, beside the spine, level with V6.', view: 'back' }),
    ],
  },
  {
    id: 'amputee', title: 'Below-knee amputation',
    brief: 'This patient has a below-knee amputation of the left leg. Place LL on the remaining limb, then move RL to the same level so the limb leads stay symmetrical.',
    targets: () => [
      t('RA', 'RA', { tol: 0.045, view: 'rarm' }), t('LA', 'LA', { tol: 0.045, view: 'larm' }),
      t('AMP_LL', 'LL', { tol: 0.05, how: 'Left thigh, on the remaining part of the limb above the stump.', view: 'thighs', why: 'Limb electrodes stay on the limb, never the torso. Match the other side so the leads stay balanced.' }),
      t('AMP_RL', 'RL', { tol: 0.05, how: 'Right thigh, at the same level as LL.', view: 'thighs' }),
    ],
  },
  {
    id: 'cast', title: 'Cast on the left forearm',
    brief: 'The patient’s left forearm is in a cast. Place LA on the upper arm, then move RA to the same level on the right arm.',
    targets: () => [
      t('AMP_LA', 'LA', { tol: 0.05, how: 'Left upper arm, above the cast, on soft tissue.', view: 'larm' }),
      t('AMP_RA', 'RA', { tol: 0.05, how: 'Right upper arm, at the same level as LA.', view: 'rarm' }),
      t('RL', 'RL', { tol: 0.045, view: 'legs' }), t('LL', 'LL', { tol: 0.045, view: 'legs' }),
    ],
  },
  {
    id: 'dextro', title: 'Dextrocardia',
    brief: 'This patient’s heart is on the right side of the chest. Reverse the arm electrodes, then record the chest leads as a right-sided set.',
    targets: () => [
      t('LA', 'RA', { label: 'RA (on left arm)', tol: 0.045, how: 'Arm leads are reversed for dextrocardia: the RA (white) electrode goes on the LEFT forearm.', view: 'larm' }),
      t('RA', 'LA', { label: 'LA (on right arm)', tol: 0.045, how: 'The LA (black) electrode goes on the RIGHT forearm.', view: 'rarm' }),
      t('V2', 'C', { label: 'V1R', how: 'V1R: 4th intercostal space, left sternal border.', view: 'chest' }),
      t('V1', 'C', { label: 'V2R', how: 'V2R: 4th intercostal space, right sternal border.', view: 'chest' }),
      t('V4R', 'C', { label: 'V4R', how: 'V4R: 5th intercostal space, right midclavicular line.', view: 'chest' }),
    ],
  },
];

// Camera framing, built from the patient's own landmarks so it fits both bodies.
export function views(L) {
  const P = (k) => L[k].p;
  const chestY = (P('V1')[1] + P('V4')[1]) / 2, chestZ = P('V1')[2];
  const arm = (k, s) => [[P(k)[0] + s * 0.25, P(k)[1] + 0.1, 1.0], [P(k)[0] * 0.8, P(k)[1], 0.05]];
  return {
    full: [[0, L._meta.height * 0.56, 4.0], [0, L._meta.height * 0.52, 0.05]],
    chest: [[0, chestY + 0.06, chestZ + 0.85], [0, chestY, chestZ - 0.08]],
    abdomen: [[0, P('ML_LL')[1] + 0.06, 1.05], [0, P('ML_LL')[1] + 0.03, 0.06]],
    lside: [[0.85, chestY + 0.05, 0.45], [0.1, chestY - 0.02, 0.06]],
    rside: [[-0.85, chestY + 0.05, 0.45], [-0.1, chestY - 0.02, 0.06]],
    back: [[0.1, P('V8')[1] + 0.05, -0.95], [0.05, P('V8')[1], 0.0]],
    backside: [[0.75, P('V7')[1] + 0.05, -0.6], [0.1, P('V7')[1], 0.02]],
    arms: [[0, P('AMP_LA')[1], 2.1], [0, P('AMP_LA')[1] - 0.05, 0.05]],
    rarm: arm('RA', -1), larm: arm('LA', 1),
    legs: [[0, 0.3, 1.4], [0, 0.22, 0.05]],
    thighs: [[0, P('AMP_LL')[1] + 0.03, 1.3], [0, P('AMP_LL')[1], 0.06]],
  };
}

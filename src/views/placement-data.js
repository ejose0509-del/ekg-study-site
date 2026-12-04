// Electrode definitions, colors and the scenario list for the placement game.
// Every target position is measured from real anatomy (BodyParts3D): see public/data/*.json.
export const AHA = {
  RA: '#f5f5f5', LA: '#1b1b1b', RL: '#2e9e4f', LL: '#c8312b',
  V1: '#d32f2f', V2: '#f2c200', V3: '#2e9e4f', V4: '#1e63c6', V5: '#ef7d00', V6: '#7b3fb5', C: '#7a4b2a',
};

const HOW = {
  RA: 'Right arm: inner forearm, on soft tissue, about a hand-width above the wrist.',
  LA: 'Left arm: same spot as RA, on the left forearm.',
  RL: 'Right leg: inner lower leg, above the ankle, off the shinbone. This is the ground.',
  LL: 'Left leg: same level as RL, on the left lower leg.',
  V1: '4th intercostal space, right sternal border. Find the angle of Louis, slide down to the 2nd space, then count down to the 4th.',
  V2: '4th intercostal space, left sternal border, directly across from V1.',
  V3: 'Halfway between V2 and V4. Place V4 first, then come back for V3.',
  V4: '5th intercostal space, left midclavicular line (straight down from the middle of the collarbone).',
  V5: 'Left anterior axillary line, level with V4 (straight down from the front fold of the armpit).',
  V6: 'Left midaxillary line, level with V4 and V5 (straight down from the middle of the armpit).',
};

const t = (id, lead, opts = {}) => ({ id, lead, color: AHA[lead] || AHA.C, how: HOW[lead] || '', model: 'body', tol: 0.02, ...opts });

// model: 'body' (arms down) or 'torso' (arm raised, needed for V6, posterior and right-sided leads)
export function standard12() {
  return [
    t('RA', 'RA', { tol: 0.045, view: 'arms' }), t('LA', 'LA', { tol: 0.045, view: 'arms' }),
    t('RL', 'RL', { tol: 0.045, view: 'legs' }), t('LL', 'LL', { tol: 0.045, view: 'legs' }),
    t('V1', 'V1', { view: 'chest' }), t('V2', 'V2', { view: 'chest' }), t('V4', 'V4', { view: 'chest' }), t('V3', 'V3', { view: 'chest' }),
    t('V5', 'V5', { tol: 0.025, view: 'chest' }), t('V6', 'V6', { model: 'torso', tol: 0.025, view: 'side' }),
  ];
}

export const SCENARIOS = [
  {
    id: 'stress', title: 'Treadmill stress test',
    brief: 'A 54-year-old is scheduled for an exercise stress test. Limb electrodes go on the torso so they stay on while the patient walks (Mason-Likar placement). Then place the chest leads as usual.',
    targets: () => [
      t('ML_RA', 'RA', { tol: 0.04, how: 'Right infraclavicular fossa: just below the outer part of the right collarbone, inside the shoulder muscle.', view: 'chest' }),
      t('ML_LA', 'LA', { tol: 0.04, how: 'Left infraclavicular fossa: just below the outer part of the left collarbone.', view: 'chest' }),
      t('ML_RL', 'RL', { tol: 0.045, how: 'Right lower abdomen: between the bottom of the rib cage and the top of the hip bone.', view: 'abdomen' }),
      t('ML_LL', 'LL', { tol: 0.045, how: 'Left lower abdomen, anterior axillary line: between the bottom of the rib cage and the top of the hip bone.', view: 'abdomen' }),
      ...standard12().filter((x) => x.lead.startsWith('V')),
    ],
  },
  {
    id: 'tele3', title: '3-lead telemetry',
    brief: 'Set up a patient on 3-lead cardiac monitoring. "White on right, smoke (black) over fire (red)."',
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
      t('V1', 'C', { label: 'Chest (brown)', how: 'Brown chest lead, usually in the V1 position: 4th intercostal space, right sternal border.', view: 'chest' }),
    ],
  },
  {
    id: 'right', title: 'Right-sided EKG',
    brief: 'The provider suspects a right ventricular infarction and orders a right-sided EKG. The chest leads are mirrored onto the right side of the chest.',
    targets: () => [
      t('V2', 'C', { label: 'V1R', how: 'V1R is the mirror of V1: 4th intercostal space, LEFT sternal border (the usual V2 spot).', model: 'torso', view: 'chest' }),
      t('V1', 'C', { label: 'V2R', how: 'V2R: 4th intercostal space, RIGHT sternal border (the usual V1 spot).', model: 'torso', view: 'chest' }),
      t('V4R', 'C', { label: 'V4R', how: 'V4R: 5th intercostal space, RIGHT midclavicular line.', model: 'torso', view: 'chest' }),
      t('V3R', 'C', { label: 'V3R', how: 'V3R: halfway between V2R and V4R.', model: 'torso', view: 'chest' }),
      t('V5R', 'C', { label: 'V5R', tol: 0.025, how: 'V5R: right anterior axillary line, level with V4R.', model: 'torso', view: 'rside' }),
      t('V6R', 'C', { label: 'V6R', tol: 0.025, how: 'V6R: right midaxillary line, level with V4R.', model: 'torso', view: 'rside' }),
    ],
  },
  {
    id: 'posterior', title: 'Posterior leads (V7-V9)',
    brief: 'To look for a posterior MI, add V7, V8 and V9 on the patient’s back, all at the same level as V6.',
    targets: () => [
      t('V7', 'C', { label: 'V7', tol: 0.025, how: 'V7: left posterior axillary line, level with V6.', model: 'torso', view: 'backside' }),
      t('V8', 'C', { label: 'V8', tol: 0.025, how: 'V8: tip of the left shoulder blade (midscapular line), level with V6.', model: 'torso', view: 'back' }),
      t('V9', 'C', { label: 'V9', tol: 0.025, how: 'V9: left paraspinal area, beside the spine, level with V6.', model: 'torso', view: 'back' }),
    ],
  },
  {
    id: 'amputee', title: 'Below-knee amputation',
    brief: 'This patient has a below-knee amputation of the left leg. Place LL on the remaining limb, then move RL to the same level so the limb leads stay symmetrical.',
    targets: () => [
      t('RA', 'RA', { tol: 0.045, view: 'arms' }), t('LA', 'LA', { tol: 0.045, view: 'arms' }),
      t('AMP_LL', 'LL', { tol: 0.05, how: 'Left thigh, on the remaining part of the limb just above the stump.', view: 'thighs' }),
      t('AMP_RL', 'RL', { tol: 0.05, how: 'Right thigh, at the same level as LL.', view: 'thighs' }),
    ],
  },
  {
    id: 'cast', title: 'Cast on the left forearm',
    brief: 'The patient’s left forearm is in a cast. Place LA on the upper arm, then move RA to the same level on the right arm.',
    targets: () => [
      t('AMP_LA', 'LA', { tol: 0.05, how: 'Left upper arm, above the cast, on soft tissue.', view: 'arms' }),
      t('AMP_RA', 'RA', { tol: 0.05, how: 'Right upper arm, at the same level as LA.', view: 'arms' }),
      t('RL', 'RL', { tol: 0.045, view: 'legs' }), t('LL', 'LL', { tol: 0.045, view: 'legs' }),
    ],
  },
  {
    id: 'dextro', title: 'Dextrocardia',
    brief: 'This patient’s heart is on the right side of the chest. Reverse the arm electrodes, then record the chest leads as a right-sided set.',
    targets: () => [
      t('LA', 'RA', { label: 'RA (on left arm)', tol: 0.045, how: 'Arm leads are reversed for dextrocardia: the RA (white) electrode goes on the LEFT forearm.', view: 'arms' }),
      t('RA', 'LA', { label: 'LA (on right arm)', tol: 0.045, how: 'The LA (black) electrode goes on the RIGHT forearm.', view: 'arms' }),
      t('V2', 'C', { label: 'V1R', how: 'V1R: 4th intercostal space, left sternal border.', model: 'torso', view: 'chest' }),
      t('V1', 'C', { label: 'V2R', how: 'V2R: 4th intercostal space, right sternal border.', model: 'torso', view: 'chest' }),
      t('V4R', 'C', { label: 'V4R', how: 'V4R: 5th intercostal space, right midclavicular line.', model: 'torso', view: 'chest' }),
    ],
  },
];

// Camera framing per body region (position, look-at), in meters.
export const VIEWS = {
  full: [[0.0, 0.95, 3.6], [0, 0.88, 0.05]],
  chest: [[0.0, 1.24, 0.95], [0.0, 1.20, 0.08]],
  abdomen: [[0.0, 1.08, 1.05], [0.0, 1.05, 0.08]],
  side: [[0.9, 1.18, 0.38], [0.1, 1.18, 0.08]],
  rside: [[-0.9, 1.18, 0.38], [-0.1, 1.18, 0.08]],
  back: [[0.1, 1.22, -0.95], [0.05, 1.18, 0.0]],
  backside: [[0.75, 1.2, -0.6], [0.1, 1.18, 0.02]],
  arms: [[0.0, 1.0, 2.1], [0.0, 1.0, 0.05]],
  legs: [[0.0, 0.25, 1.4], [0.0, 0.2, 0.05]],
  thighs: [[0.0, 0.55, 1.3], [0.0, 0.52, 0.06]],
};

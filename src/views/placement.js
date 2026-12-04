import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { h } from '../lib/ui.js';
import { content, asset, saveScore } from '../lib/data.js';
import { beep, buzz, fanfare, isMuted, setMuted } from '../lib/sound.js';
import { standard12, SCENARIOS, views, AHA, HOW } from './placement-data.js';
import place2d from './placement2d.js';

const MODES = [['practice', 'Practice'], ['challenge', 'Challenge'], ['scenarios', 'Scenarios'], ['flat', '2D']];
const TONES = [['caucasian', '#e2b293', 'Light skin'], ['asian', '#c99472', 'Medium skin'], ['african', '#6e432c', 'Dark skin']];
const LAYERS = [['skin', 'Skin'], ['muscle', 'Muscle'], ['ribs', 'Ribs'], ['heart', 'Heart']];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export default async function (root) {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  let mode = q.get('mode') || 'practice';
  const page = h('div', { class: 'page' });
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Mode' });
  const head = h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Electrode placement'),
    h('p', {}, 'Drag each electrode onto the patient. Every target is measured from real ribs, sternum and collarbones fitted inside the body.')), seg);
  const body = h('div', {});
  page.append(head, body); root.append(page);

  let stage = null; let flat = null;
  function setMode(m) {
    mode = m; history.replaceState(null, '', `#/placement?mode=${m}`);
    seg.replaceChildren(...MODES.map(([k, l]) => h('button', { 'aria-pressed': String(k === m), onclick: () => setMode(k) }, l)));
    if (flat) { flat(); flat = null; }
    if (m === 'flat') { if (stage) stage.hide(); body.replaceChildren(); flat = place2d(body); return; }
    if (!stage) stage = new Stage(body); else stage.show(body);
    if (m === 'scenarios') stage.scenarioMenu(); else stage.intro(m);
  }
  setMode(mode);
  return () => { if (flat) flat(); if (stage) stage.dispose(); };
}

class Stage {
  constructor(parent) {
    this.wrap = h('div', { class: 'game' });
    this.stageEl = h('div', { class: 'stage', tabindex: '0', 'aria-label': '3D patient. Drag an electrode from the tray, or tap where it goes. Drag the patient to rotate, scroll or pinch to zoom.' });
    this.side = h('div', { class: 'side' });
    this.wrap.append(this.stageEl, this.side); parent.append(this.wrap);
    this.status = h('div', { class: 'note' }, 'Loading the 3D patient…'); this.side.append(this.status);
    this.placed = []; this.labels = []; this.layer = 'skin'; this.sex = 'male'; this.tone = 0; this.patients = {};
    this.liftW = { L: 0, R: 0 }; this.liftGoal = { L: 0, R: 0 };
    this.ready = this.init();
  }
  show(parent) { parent.replaceChildren(this.wrap); this.resize(); }
  hide() { this.wrap.remove(); }

  async init() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setClearColor(0x000000, 0);
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
    r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.stageEl.append(r.domElement);
    this.tools = h('div', { class: 'stage-tools' }); this.tray = h('div', { class: 'tray', 'aria-label': 'Electrodes' });
    this.tip = h('div', { class: 'anat-tip', hidden: true }); this.dragChip = h('div', { class: 'drag-chip', hidden: true });
    this.stageEl.append(this.tools, this.tray, this.tip, this.dragChip);
    const s = this.scene = new THREE.Scene();
    s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.45;
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.02, 20);
    this.controls = new OrbitControls(this.camera, r.domElement); this.controls.enableDamping = true; this.controls.minDistance = 0.3; this.controls.maxDistance = 5;
    s.add(new THREE.HemisphereLight(0xfff4ee, 0x6b5a55, 0.55));
    const key = new THREE.DirectionalLight(0xfff1e6, 2.2); key.position.set(1.6, 3.2, 2.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -1, right: 1, top: 2, bottom: -0.2, near: 0.5, far: 8 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    key.target.position.set(0, 0.9, 0); s.add(key, key.target);
    const fill = new THREE.DirectionalLight(0xe6eeff, 0.7); fill.position.set(-2.5, 1.6, 1.5); s.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 1.1); rim.position.set(-0.8, 2.4, -2.5); s.add(rim);
    const back = new THREE.DirectionalLight(0xffffff, 0.6); back.position.set(0.8, 1.5, -2); s.add(back);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.4, 64), new THREE.ShadowMaterial({ opacity: 0.16 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.014, 0.019, 48), new THREE.MeshBasicMaterial({ color: '#2459b0', transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));
    this.ring.renderOrder = 10; this.ring.visible = false; s.add(this.ring);
    this.loader = new GLTFLoader(); this.loader.setMeshoptDecoder(MeshoptDecoder);
    await this.usePatient('male');
    this.frame('full', true);

    const el = r.domElement; let down = null;
    el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && !this.dragging) { const hit = this.pick(e); if (hit) this.tryPlace(hit); } down = null; });
    el.addEventListener('pointermove', (e) => { if (!this.dragging && !down) this.hover(e); });
    el.addEventListener('pointerleave', () => { this.tip.hidden = true; });
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.stageEl);
    const loop = () => {
      this.raf = requestAnimationFrame(loop); this.controls.update(); this.stepLift();
      if (this.ring.visible) this.ring.scale.setScalar(1 + 0.15 * Math.sin(performance.now() / 180));
      r.render(s, this.camera); this.updateLabels();
    };
    this.resize(); loop(); this.status.remove();
    window.__ekgStage = this;
  }

  // ---------- patient, skin tone, layers ----------
  async usePatient(sex) {
    if (!this.patients[sex]) {
      const [g, L] = await Promise.all([
        new Promise((res, rej) => this.loader.load(asset(`models/patient_${sex}.glb`), (x) => res(x.scene), undefined, rej)),
        content(`data/landmarks_${sex}.json`),
      ]);
      const skin = makeSkin();
      let skinMesh = null;
      g.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        if (o.name === 'skin') { o.material = skin; skinMesh = o; }
        else if (/^eye/.test(o.name)) o.material = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
        else if (o.name === 'shorts') o.material = new THREE.MeshPhysicalMaterial({ color: '#283b63', roughness: 0.85, sheen: 1, sheenRoughness: 0.8, sheenColor: new THREE.Color('#5d7ea8') });
      });
      this.patients[sex] = { group: g, skin, skinMesh, L, V: views(L), anatomy: null };
    }
    if (this.p) this.scene.remove(this.p.group);
    this.sex = sex; this.p = this.patients[sex]; this.scene.add(this.p.group);
    this.liftW = { L: 0, R: 0 }; this.liftGoal = { L: 0, R: 0 }; this.applyLift();
    await this.setTone(this.tone);
    await this.setLayer(this.layer);
  }

  async setTone(i) {
    this.tone = i; const p = this.p; const key = `${TONES[i][0]}_${this.sex}`;
    p.tex = p.tex || {};
    if (!p.tex[key]) {
      p.tex[key] = await new THREE.TextureLoader().loadAsync(asset(`img/skin/skin_young_${key}.jpg`));
      Object.assign(p.tex[key], { flipY: false, colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
    }
    p.skin.map = p.tex[key]; p.skin.needsUpdate = true;
  }

  async setLayer(layer) {
    this.layer = layer; const p = this.p;
    if (layer !== 'skin' && !p.anatomy) {
      const prev = this.feedback ? [this.feedback.className, this.feedback.textContent] : null;
      this.say('Loading the anatomy layer…', 'note');
      p.anatomy = await new Promise((res, rej) => this.loader.load(asset(`models/anatomy_${this.sex}.glb`), (x) => res(x.scene), undefined, rej));
      p.anatomy.traverse((o) => { if (o.isMesh) { const n = partName(o); o.userData.kind = n.split('__')[0]; o.userData.label = pretty(n); o.material = o.material.clone(); o.material.side = THREE.DoubleSide; } });
      p.group.add(p.anatomy);
      if (prev && this.feedback) { this.feedback.className = prev[0]; this.feedback.textContent = prev[1]; }
    }
    const see = layer !== 'skin';
    p.skin.transparent = see; p.skin.opacity = see ? 0.2 : 1; p.skin.depthWrite = !see; p.skin.needsUpdate = true;
    p.skinMesh.castShadow = !see; p.skinMesh.renderOrder = see ? 2 : 0;
    if (p.anatomy) {
      p.anatomy.visible = see;
      p.anatomy.traverse((o) => {
        if (!o.isMesh) return; const k = o.userData.kind;
        o.visible = k === 'heart' || k === 'bone' || (k === 'muscle' && layer === 'muscle');
        const ghost = layer === 'heart' && k === 'bone';
        o.material.transparent = ghost; o.material.opacity = ghost ? 0.25 : 1; o.material.depthWrite = !ghost;
      });
    }
    this.tools?.querySelectorAll('[data-layer]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.layer === layer)));
  }

  // breast lift for V3-V6 on a female patient (left), V3R-V6R (right)
  setLift(side, on) { this.liftGoal[side] = on ? 1 : 0; this.renderTools(); }
  stepLift() {
    let moved = false;
    for (const s of ['L', 'R']) {
      const d = this.liftGoal[s] - this.liftW[s];
      if (Math.abs(d) > 1e-3) { this.liftW[s] += reduced() ? d : d * 0.14; moved = true; }
    }
    if (moved) this.applyLift();
  }
  applyLift() {
    const m = this.p?.skinMesh; if (!m?.morphTargetInfluences) return;
    const dict = m.morphTargetDictionary || {};
    m.morphTargetInfluences[dict.liftL ?? 0] = this.liftW.L; m.morphTargetInfluences[dict.liftR ?? 1] = this.liftW.R;
  }

  resize() { const w = this.stageEl.clientWidth, hh = this.stageEl.clientHeight; if (!w || !this.renderer) return; this.renderer.setSize(w, hh, false); this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%'; this.camera.aspect = w / hh; this.camera.fov = Math.min(58, Math.max(30, 30 * 0.8 / Math.min(1, w / hh))); this.camera.updateProjectionMatrix(); }

  frame(view, instant) {
    const v = this.p.V[view] || this.p.V.full; const from = this.camera.position.clone(), to = new THREE.Vector3(...v[0]);
    const tf = this.controls.target.clone(), tt = new THREE.Vector3(...v[1]); const t0 = performance.now(); const dur = instant || reduced() ? 1 : 650;
    const step = () => { const k = Math.min(1, (performance.now() - t0) / dur); const e = 1 - Math.pow(1 - k, 3); this.camera.position.lerpVectors(from, to, e); this.controls.target.lerpVectors(tf, tt, e); if (k < 1) requestAnimationFrame(step); };
    step();
  }

  // ---------- intro sheet, rounds ----------
  async intro(mode) {
    await this.ready;
    this.mode = mode; this.targets = null; this.clearPlaced(); this.ring.visible = false; this.tray.replaceChildren();
    if (mode === 'challenge' && this.layer !== 'skin') await this.setLayer('skin');
    this.renderTools();
    const rows = standard12().map((x) => h('li', {}, h('span', { class: 'swatch', style: `background:${x.color}` }), h('strong', {}, x.lead), ' ', HOW[x.lead]));
    this.side.replaceChildren(h('div', { class: 'panel sheet-mini' },
      h('h2', {}, mode === 'challenge' ? 'Challenge: standard 12-lead' : 'Before you start'),
      h('p', { class: 'muted' }, mode === 'challenge' ? 'Timed. No hints and no anatomy layers. 40 points for a first-try placement, plus a speed bonus.' : 'Look over where each electrode goes. Then drag them onto the patient one at a time.'),
      h('ol', { class: 'quick-list' }, rows),
      h('div', { class: 'row-actions' },
        h('button', { class: 'btn', onclick: () => this.start(mode, standard12(), mode === 'challenge' ? 'Standard 12-lead (timed)' : 'Standard 12-lead') }, mode === 'challenge' ? 'Start the clock' : 'Start practice'),
        h('a', { class: 'btn quiet', href: '#/guide' }, 'Full placement guide'))));
  }

  async start(mode, targets, title, scenario = null) {
    await this.ready;
    this.mode = mode; this.title = title; this.scenario = scenario;
    if (scenario?.patient && scenario.patient !== this.sex) await this.usePatient(scenario.patient);
    if (mode === 'challenge' && this.layer !== 'skin') await this.setLayer('skin');
    this.targets = targets; this.i = 0; this.misses = 0; this.score = 0; this.firstTry = 0; this.t0 = performance.now();
    this.clearPlaced(); this.ring.visible = false; this.liftGoal = { L: 0, R: 0 };
    this.renderSide(); this.renderTools(); this.nextTarget();
  }

  scenarioMenu() {
    this.ready.then(() => {
      this.mode = 'scenario'; this.targets = null; this.clearPlaced(); this.ring.visible = false; this.tray.replaceChildren(); this.frame('full');
      this.side.replaceChildren(h('div', { class: 'panel' }, h('h2', {}, 'Scenarios'), h('p', { class: 'muted' }, 'Placement changes with the patient and the test. Pick one.'),
        h('div', { style: 'display:grid;gap:8px' }, SCENARIOS.map((sc) => h('button', { class: 'choice', onclick: () => this.start('scenario', sc.targets(), sc.title, sc) }, sc.title))),
        h('p', { class: 'muted', style: 'margin-top:12px' }, 'Children and older adults are covered in the ', h('a', { href: '#/guide' }, 'placement guide'), '.')));
      this.renderTools();
    });
  }

  renderSide() {
    const t = this.targets;
    this.targetCard = h('div', { class: 'target-card', 'aria-live': 'polite' });
    this.feedback = h('div', { class: 'feedback', role: 'status' });
    this.whyCard = h('div', { class: 'why-card', hidden: true });
    this.pills = h('div', { class: 'lead-list' }, t.map((x, k) => h('div', { class: 'lead-pill', 'data-k': k }, x.label || x.lead)));
    this.scoreEl = h('div', { class: 'scoreline' });
    const brief = this.scenario ? h('div', { class: 'panel tight' }, h('h3', {}, this.scenario.title), h('p', { style: 'margin:0', class: 'muted' }, this.scenario.brief)) : null;
    const restart = () => this.start(this.mode, this.scenario ? this.scenario.targets() : standard12(), this.title, this.scenario);
    const actions = h('div', { class: 'row-actions' },
      this.mode !== 'challenge' ? h('button', { class: 'btn secondary', onclick: () => this.showHint() }, 'Show me') : null,
      h('button', { class: 'btn quiet', onclick: restart }, 'Restart'),
      this.mode === 'scenario' ? h('button', { class: 'btn quiet', onclick: () => this.scenarioMenu() }, 'All scenarios') : null);
    this.side.replaceChildren(...[brief, this.targetCard, this.feedback, this.whyCard, this.scoreEl, this.pills, actions].filter(Boolean));
  }

  renderTools() {
    const chip = (label, pressed, fn, extra = {}) => h('button', { class: 'chip', 'aria-pressed': String(pressed), onclick: fn, ...extra }, label);
    const group = (label, ...kids) => h('div', { class: 'tool-group', role: 'group', 'aria-label': label }, ...kids);
    const busy = !!this.targets && this.mode !== 'practice';
    const needsLift = this.sex === 'female' && this.targets?.some((x) => this.p.L[x.id]?.lift);
    this.tools.replaceChildren(...[
      group('Patient', ...[['male', 'Male'], ['female', 'Female']].map(([k, l]) => chip(l, this.sex === k, async () => {
        if (this.sex === k) return; if (this.scenario?.patient && this.targets) return this.say('This scenario uses a set patient.', 'note');
        await this.usePatient(k); if (this.targets) this.start(this.mode, this.scenario ? this.scenario.targets() : standard12(), this.title, this.scenario); else { this.renderTools(); this.frame('full'); }
      }, { disabled: busy && this.mode === 'challenge' && this.i > 0 })),
      ...TONES.map(([k, c, l], i) => h('button', { class: 'tone', style: `--tone:${c}`, 'aria-label': l, title: l, 'aria-pressed': String(this.tone === i), onclick: () => { this.setTone(i); this.renderTools(); } }))),
      this.mode !== 'challenge' ? group('Layers', ...LAYERS.map(([k, l]) => chip(l, this.layer === k, () => this.setLayer(k), { 'data-layer': k }))) : null,
      group('View', chip('Whole body', false, () => this.frame('full')), chip('Chest', false, () => this.frame('chest')),
        this.sex === 'female' ? chip(this.liftGoal.L ? 'Lower breast' : 'Lift breast', !!this.liftGoal.L, () => {
          const on = !this.liftGoal.L; this.setLift('L', on); if (this.targets?.some((x) => x.id.endsWith('R') && x.id.startsWith('V'))) this.setLift('R', on);
          if (on) this.say('Breast lifted. In real life, explain first and lift with the back of your hand.', 'note');
        }, { class: 'chip' + (needsLift && !this.liftGoal.L ? ' pulse' : '') }) : null,
        chip(isMuted() ? 'Sound off' : 'Sound on', !isMuted(), (e) => { setMuted(!isMuted()); e.currentTarget.textContent = isMuted() ? 'Sound off' : 'Sound on'; e.currentTarget.setAttribute('aria-pressed', String(!isMuted())); })),
    ].filter(Boolean));
  }

  renderTray() {
    const x = this.targets?.[this.i];
    if (!x) { this.tray.replaceChildren(); return; }
    const rest = this.targets.slice(this.i + 1, this.i + 5);
    const cur = h('button', { class: 'electrode-chip now', style: `--c:${x.color}`, 'aria-label': `Drag ${x.label || x.lead} onto the patient` }, h('span', { class: 'dot' }), x.label || x.lead);
    cur.addEventListener('pointerdown', (e) => this.beginDrag(e, x));
    this.tray.replaceChildren(h('span', { class: 'tray-label' }, 'Drag onto the patient'), cur,
      ...rest.map((y) => h('span', { class: 'electrode-chip', style: `--c:${y.color}` }, h('span', { class: 'dot' }), y.label || y.lead)));
  }

  nextTarget() {
    const x = this.targets[this.i];
    [...this.pills.children].forEach((p, k) => { p.className = 'lead-pill' + (k < this.i ? ' done' : k === this.i ? ' now' : ''); });
    this.scoreEl.replaceChildren(h('span', {}, `${this.i} of ${this.targets.length} placed`), this.mode === 'practice' ? h('span', {}, `${this.firstTry} first try`) : h('span', {}, `${this.score} points`));
    this.renderTray();
    if (!x) return this.finish();
    this.misses = 0; this.ring.visible = false;
    this.frame(x.view || 'chest');
    const lm = this.p.L[x.id];
    const liftNote = lm?.lift ? h('p', { class: 'lift-note' }, 'On this patient it goes under the breast tissue, on the chest wall. Lift the breast first.') : null;
    this.targetCard.replaceChildren(h('div', { class: 'lead' }, h('span', { class: 'swatch', style: `background:${x.color}` }), x.label || x.lead),
      ...[h('p', {}, this.mode === 'challenge' ? 'Drag it to where it goes.' : x.how), this.mode !== 'challenge' ? liftNote : null].filter(Boolean));
    this.renderTools();
  }

  target() { const x = this.targets[this.i]; return new THREE.Vector3(...this.p.L[x.id].p); }

  // ---------- drag and drop ----------
  beginDrag(e, x) {
    e.preventDefault(); this.dragging = true; this.controls.enabled = false;
    const ghost = this.ghost = makeElectrode(x.color); ghost.visible = false; ghost.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.85; } });
    this.scene.add(ghost);
    this.dragChip.hidden = false; this.dragChip.textContent = x.label || x.lead; this.dragChip.style.setProperty('--c', x.color);
    const move = (ev) => {
      const r = this.stageEl.getBoundingClientRect();
      this.dragChip.style.transform = `translate(${ev.clientX - r.left}px, ${ev.clientY - r.top}px)`;
      const hit = this.pick(ev);
      if (hit) { ghost.visible = true; this.dragChip.classList.add('over'); orient(ghost, hit.point, hit.normal, 0.004); this.lastHit = hit; }
      else { ghost.visible = false; this.dragChip.classList.remove('over'); this.lastHit = null; }
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      this.dragChip.hidden = true; this.scene.remove(ghost); this.ghost = null; this.controls.enabled = true;
      const hit = ev.type === 'pointerup' ? this.pick(ev) : null;
      setTimeout(() => { this.dragging = false; }, 0);
      if (hit) this.tryPlace(hit);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    move(e);
  }

  pick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return null;
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.camera);
    const hit = rc.intersectObject(this.p.skinMesh, false)[0]; if (!hit) return null;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    return { point: hit.point, normal: n };
  }

  hover(e) {
    if (this.layer === 'skin' || !this.p?.anatomy) { this.tip.hidden = true; return; }
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.camera);
    const vis = []; this.p.anatomy.traverse((o) => { if (o.isMesh && o.visible && !(o.material.transparent && o.material.opacity < 0.5)) vis.push(o); });
    const hit = rc.intersectObjects(vis, false)[0];
    if (!hit) { this.tip.hidden = true; return; }
    this.tip.hidden = false; this.tip.textContent = hit.object.userData.label;
    this.tip.style.transform = `translate(${e.clientX - rect.left + 14}px, ${e.clientY - rect.top + 10}px)`;
  }

  tryPlace(hit) {
    const x = this.targets?.[this.i]; if (!x) return;
    const lm = this.p.L[x.id]; const T = this.target(); const d = hit.point.distanceTo(T);
    const side = lm.lift; const lifted = side && this.liftW[side] > 0.9;
    if (side && !lifted) {
      const near = Math.hypot(hit.point.x - T.x, hit.point.y - T.y) < 0.07;
      buzz(); this.misses++; this.shake(); this.flashMiss(hit.point);
      this.say(near ? 'That’s on top of the breast. On women, V4–V6 go on the chest wall underneath. Use “Lift breast”, then place it.' : 'Not there. On this patient the spot is under the breast: lift the breast first.', 'bad');
      this.renderTools();
      return;
    }
    if (d <= x.tol) {
      beep(); const first = this.misses === 0; if (first) this.firstTry++;
      const pts = this.mode === 'challenge' ? [40, 20, 10, 0][Math.min(this.misses, 3)] : this.mode === 'scenario' ? [30, 15, 5, 0][Math.min(this.misses, 3)] : first ? 5 : 0;
      this.score += pts;
      this.placeElectrode(x, T, new THREE.Vector3(...lm.n));
      this.say(first ? `Correct. ${x.label || x.lead} is on.` : `Got it on try ${this.misses + 1}.`, 'good');
      this.showWhy(x);
      this.i++; setTimeout(() => this.nextTarget(), 420);
    } else {
      buzz(); this.misses++; this.shake(); this.flashMiss(hit.point);
      const dir = direction(hit.point, T, x);
      this.say(dir, 'bad');
      if (this.mode !== 'challenge' && x.pitfall && (this.misses >= 2 || commonError(hit.point, T, x))) this.showWhy(x, true);
      if (this.mode === 'practice' && this.misses >= 2) this.showHint();
      if (this.mode !== 'practice' && this.misses >= 4) {
        this.say(`Here’s where ${x.label || x.lead} goes. ${x.how}`, 'bad'); this.placeElectrode(x, T, new THREE.Vector3(...lm.n), true); this.i++; setTimeout(() => this.nextTarget(), 1800);
      }
    }
  }

  showWhy(x, pit) {
    if (this.mode === 'challenge' || !this.whyCard) return;
    this.whyCard.hidden = false;
    this.whyCard.replaceChildren(...[
      h('h3', {}, pit ? `Watch out: ${x.label || x.lead}` : `Why ${x.label || x.lead} goes there`),
      pit ? h('p', {}, x.pitfall) : h('p', {}, x.why || x.how),
      !pit && x.pitfall ? h('details', {}, h('summary', {}, 'If it’s misplaced'), h('p', {}, x.pitfall)) : null].filter(Boolean));
  }

  shake() { this.stageEl.classList.remove('buzz'); void this.stageEl.offsetWidth; this.stageEl.classList.add('buzz'); clearTimeout(this.buzzT); this.buzzT = setTimeout(() => this.stageEl.classList.remove('buzz'), 450); }

  showHint() {
    const x = this.targets?.[this.i]; if (!x) return; const lm = this.p.L[x.id];
    if (lm.lift && this.liftW[lm.lift] < 0.9) this.setLift(lm.lift, true);
    const T = this.target(); this.ring.position.copy(T).addScaledVector(new THREE.Vector3(...lm.n), 0.002);
    this.ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...lm.n)); this.ring.visible = true; this.say(x.how, 'note');
  }

  say(msg, kind) { if (!this.feedback) return; this.feedback.className = 'feedback ' + (kind === 'good' ? 'msg-good' : kind === 'bad' ? 'msg-error' : 'note'); this.feedback.textContent = msg; }

  placeElectrode(x, T, n, missed) {
    const g = makeElectrode(x.color, missed);
    orient(g, T, n, 0.0008);
    // drop-in: falls the last 2 cm along the surface normal and settles
    const end = g.position.clone(); const t0 = performance.now(); const dur = reduced() ? 1 : 260;
    const step = () => { const k = Math.min(1, (performance.now() - t0) / dur); const e = 1 - Math.pow(1 - k, 3); g.position.copy(end).addScaledVector(n, 0.02 * (1 - e)); g.scale.set(1, k < 1 ? 1 : 1, 1); if (k < 1) requestAnimationFrame(step); };
    step();
    const wire = makeWire(T, n, x.color, this.p.L);
    this.scene.add(g, wire); this.ring.visible = false;
    this.placed.push({ obj: g, wire, label: x.label || x.lead, pos: T.clone(), sex: this.sex });
  }

  flashMiss(p) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.006, 16, 12), new THREE.MeshBasicMaterial({ color: '#c4262e', transparent: true, opacity: 0.9, depthTest: false }));
    m.position.copy(p); m.renderOrder = 9; this.scene.add(m);
    const t0 = performance.now(); const fade = () => { const k = (performance.now() - t0) / 900; m.material.opacity = 0.9 * (1 - k); if (k < 1) requestAnimationFrame(fade); else { this.scene.remove(m); m.geometry.dispose(); } }; fade();
  }

  updateLabels() {
    if (!this.placed.length) { if (this.labels.length) { this.labels.forEach((l) => l.remove()); this.labels = []; } return; }
    while (this.labels.length < this.placed.length) { const l = h('div', { class: 'label3d' }); this.stageEl.append(l); this.labels.push(l); }
    const w = this.stageEl.clientWidth, hh = this.stageEl.clientHeight;
    this.placed.forEach((p, k) => {
      const l = this.labels[k]; const v = p.pos.clone().project(this.camera); l.style.display = v.z < 1 ? '' : 'none'; l.textContent = p.label;
      l.style.left = ((v.x + 1) / 2) * w + 'px'; l.style.top = ((1 - v.y) / 2) * hh + 'px';
    });
  }

  clearPlaced() { for (const p of this.placed) { this.scene.remove(p.obj, p.wire); p.wire.geometry.dispose(); } this.placed = []; this.labels.forEach((l) => l.remove()); this.labels = []; this.whyCard && (this.whyCard.hidden = true); }

  async finish() {
    const secs = Math.round((performance.now() - this.t0) / 1000); const n = this.targets.length;
    let pts = this.score;
    if (this.mode === 'challenge') pts += Math.max(0, 100 - Math.max(0, secs - 30));
    pts = Math.min(this.mode === 'challenge' ? 500 : this.mode === 'scenario' ? 300 : 50, pts);
    if (this.firstTry === n) fanfare();
    this.scoreEl.replaceChildren(h('span', {}, `${n} of ${n} placed`), h('span', {}, `${pts} points`));
    const msg = h('div', { role: 'status' }); const again = h('button', { class: 'btn', onclick: () => this.start(this.mode, this.scenario ? this.scenario.targets() : standard12(), this.title, this.scenario) }, 'Play again');
    this.targetCard.replaceChildren(h('div', { class: 'lead' }, 'Done'), h('p', {}, `${this.firstTry} of ${n} on the first try · ${secs} s · ${pts} points`));
    this.feedback.replaceChildren(msg); this.feedback.className = 'feedback';
    this.side.append(again); this.frame('chest');
    try {
      await saveScore({ activity: this.mode === 'scenario' ? 'scenario' : 'placement3d', points: pts, correct: this.firstTry, total: n, detail: { mode: this.mode, title: this.title, seconds: secs, patient: this.sex } });
      msg.className = 'msg-good'; msg.textContent = `${pts} points added to your total.`;
    } catch (err) { msg.className = 'msg-error'; msg.textContent = `Your score didn’t save: ${err.message}`; }
  }

  dispose() { cancelAnimationFrame(this.raf); this.ro?.disconnect(); this.renderer?.dispose(); this.labels.forEach((l) => l.remove()); }
}

// ---------- materials and parts ----------
function makeSkin() {
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.6, sheen: 0.35, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ff9a8a'), clearcoat: 0.06, clearcoatRoughness: 0.5, specularIntensity: 0.45 });
  skin.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', 'varying vec3 vWP;\n#include <common>').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `varying vec3 vWP;
      #include <common>
      float h3(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float skinH(vec3 p){return vn(p*900.)*0.6+vn(p*2600.)*0.4;}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float e=0.0004; vec3 P=vWP; float h0=skinH(P); vec3 g=vec3(skinH(P+vec3(e,0,0))-h0, skinH(P+vec3(0,e,0))-h0, skinH(P+vec3(0,0,e))-h0)/e;
        vec3 gv=(viewMatrix*vec4(g,0.0)).xyz; gv-=dot(gv,normal)*normal; normal=normalize(normal-gv*0.00010); }`)
      .replace('#include <opaque_fragment>', `float wrap = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0); outgoingLight += vec3(0.50,0.16,0.10) * wrap * 0.08 * diffuseColor.rgb;
      #include <opaque_fragment>`);
  };
  return skin;
}

// Tab electrode: foam pad, gel disc, metal snap, colored lead clip
function makeElectrode(color, missed) {
  const g = new THREE.Group();
  const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.0175, 0.0014, 48), new THREE.MeshPhysicalMaterial({ color: missed ? '#f1caca' : '#f6f5f1', roughness: 0.95, sheen: 0.6, sheenColor: new THREE.Color('#ffffff') }));
  const gel = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0016, 32), new THREE.MeshStandardMaterial({ color: '#cfd3d6', roughness: 0.4 })); gel.position.y = 0.0004;
  const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0034, 0.004, 24), new THREE.MeshStandardMaterial({ color: '#c9ccd1', metalness: 1, roughness: 0.25 })); stud.position.y = 0.0028;
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.0045, 0.016), new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.6 })); clip.position.set(0, 0.006, -0.004);
  g.add(foam, gel, stud, clip); g.traverse((o) => { o.castShadow = true; });
  return g;
}

function orient(obj, p, n, lift) {
  obj.position.copy(p).addScaledVector(n, lift);
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.clone().normalize());
}

// Lead wire from the electrode clip to the cable junction resting on the patient's thighs
function makeWire(p, n, color, L) {
  const hipY = (L.ML_RL.p[1] + 0.0) - 0.12;
  const trunk = new THREE.Vector3(0, hipY, Math.max(L.ML_RL.p[2], L.ML_LL.p[2]) + 0.1);
  const a = p.clone().addScaledVector(n, 0.008);
  const b = p.clone().addScaledVector(n, 0.06).add(new THREE.Vector3(0, -0.03, 0));
  const c = a.clone().lerp(trunk, 0.6).add(new THREE.Vector3(0, -0.05, 0.06));
  const curve = new THREE.CatmullRomCurve3([a, b, c, trunk], false, 'catmullrom', 0.4);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.0019, 8, false), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).lerp(new THREE.Color('#3b3f46'), 0.35), roughness: 0.45, clearcoat: 0.4 }));
  mesh.castShadow = true; return mesh;
}

const ORD = { first: '1st', second: '2nd', third: '3rd', fourth: '4th', fifth: '5th', sixth: '6th', seventh: '7th', eighth: '8th', ninth: '9th', tenth: '10th', eleventh: '11th', twelfth: '12th' };
function partName(o) { let n = o.name; let q = o; while (q && !/__/.test(n)) { q = q.parent; n = q?.name || ''; } return n || o.name; }
function pretty(n) {
  let s = (n.split('__')[1] || n).replace(/_/g, ' ');
  s = s.replace(/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)\b/g, (m) => ORD[m]);
  s = s.charAt(0).toUpperCase() + s.slice(1);
  const rib = s.match(/(\d+)\w\w rib$/);
  if (rib && +rib[1] <= 10) s += ` · the ${ORD[Object.keys(ORD)[+rib[1] - 1]]} intercostal space is just below it`;
  return s;
}

// A miss that matches a known common error (V1/V2 high, V4-V6 low, limb on torso)
function commonError(p, T, x) {
  const dy = p.y - T.y;
  if (['V1', 'V2'].includes(x.lead) && dy > 0.015) return true;
  if (['V4', 'V5', 'V6'].includes(x.lead) && dy < -0.015) return true;
  if (['RA', 'LA', 'LL', 'RL'].includes(x.lead) && x.id.length === 2 && Math.abs(p.x) < 0.17 && p.y > 0.9) return true;
  return false;
}

// "2 cm too low and 1 cm toward the patient's right"
function direction(p, T) {
  const d = p.clone().sub(T); const cm = (v) => Math.round(Math.abs(v) * 100);
  const parts = [];
  if (cm(d.y) >= 1) parts.push(`${cm(d.y)} cm too ${d.y > 0 ? 'high' : 'low'}`);
  if (cm(d.x) >= 1) parts.push(`${cm(d.x)} cm toward the patient’s ${d.x > 0 ? 'left' : 'right'}`);
  if (!parts.length && cm(d.z) >= 1) parts.push(`${cm(d.z)} cm too far ${d.z > 0 ? 'forward' : 'back'}`);
  const k = Math.round(Math.abs(d.y) / 0.022);
  const ics = Math.abs(d.y) > 0.012 && Math.abs(d.y) < 0.07 ? ` That’s about ${Math.max(1, k)} intercostal space${k > 1 ? 's' : ''} off.` : '';
  return parts.length ? `Not there: ${parts.join(' and ')}.${ics}` : 'Close, but not quite. Try again.';
}

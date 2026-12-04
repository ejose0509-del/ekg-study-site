import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { h } from '../lib/ui.js';
import { content, asset, saveScore } from '../lib/data.js';
import { beep, buzz, fanfare, isMuted, setMuted } from '../lib/sound.js';
import { standard12, SCENARIOS, VIEWS, AHA } from './placement-data.js';
import place2d from './placement2d.js';

const MODES = [['practice', 'Practice'], ['challenge', 'Challenge'], ['scenarios', 'Scenarios'], ['flat', '2D']];

export default async function (root) {
  let mode = new URLSearchParams(location.hash.split('?')[1] || '').get('mode') || 'practice';
  const page = h('div', { class: 'page' });
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Mode' });
  const head = h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Electrode placement'), h('p', {}, 'Place each electrode where it belongs. Every spot is measured from real anatomy: ribs, sternum, clavicles and armpit folds.')), seg);
  const body = h('div', {});
  page.append(head, body); root.append(page);

  let stage = null; let flat = null;
  function setMode(m) {
    mode = m; history.replaceState(null, '', `#/placement?mode=${m}`);
    seg.replaceChildren(...MODES.map(([k, l]) => h('button', { 'aria-pressed': String(k === m), onclick: () => setMode(k) }, l)));
    if (flat) { flat(); flat = null; }
    if (m === 'flat') { if (stage) stage.hide(); body.replaceChildren(); flat = place2d(body); return; }
    if (!stage) stage = new Stage(body); else stage.show(body);
    if (m === 'scenarios') stage.scenarioMenu(); else stage.start(m, standard12(), m === 'challenge' ? 'Standard 12-lead (timed)' : 'Standard 12-lead');
  }
  setMode(mode);
  return () => { if (flat) flat(); if (stage) stage.dispose(); };
}

class Stage {
  constructor(parent) {
    this.wrap = h('div', { class: 'game' });
    this.stageEl = h('div', { class: 'stage', tabindex: '0', 'aria-label': '3D patient. Click or tap where the electrode goes. Drag to rotate, scroll or pinch to zoom.' });
    this.side = h('div', { class: 'side' });
    this.wrap.append(this.stageEl, this.side); parent.append(this.wrap);
    this.status = h('div', { class: 'note' }, 'Loading the 3D patient…'); this.side.append(this.status);
    this.placed = []; this.labels = []; this.xray = false;
    this.ready = this.init();
  }
  show(parent) { parent.replaceChildren(this.wrap); this.resize(); }
  hide() { this.wrap.remove(); }

  async init() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setClearColor(0x000000, 0);
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.stageEl.append(r.domElement);
    this.tools = h('div', { class: 'stage-tools' }); this.stageEl.append(this.tools);
    const s = this.scene = new THREE.Scene();
    s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.55;
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.02, 20);
    this.controls = new OrbitControls(this.camera, r.domElement); this.controls.enableDamping = true; this.controls.minDistance = 0.35; this.controls.maxDistance = 4.5;
    const key = new THREE.DirectionalLight(0xfff1e6, 2.3); key.position.set(-1, 2.4, 1.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01;
    Object.assign(key.shadow.camera, { left: -1.1, right: 1.1, top: 1.3, bottom: -1.3, near: 0.1, far: 7 }); key.target.position.set(0, 0.9, 0); s.add(key, key.target);
    const fill = new THREE.DirectionalLight(0xd6e6ff, 0.7); fill.position.set(1.4, 1.4, 1.0); s.add(fill);
    const rim = new THREE.DirectionalLight(0xbfd8ff, 1.2); rim.position.set(0.6, 1.8, -1.6); s.add(rim);
    const back = new THREE.DirectionalLight(0xffffff, 0.8); back.position.set(0, 1.4, -2); s.add(back);

    this.skin = makeSkin();
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const load = (f) => new Promise((res, rej) => loader.load(asset('models/' + f), (g) => res(g.scene), undefined, rej));
    const [body, shorts, torso, L1, L2, L3] = await Promise.all([
      load('fullbody.glb'), load('shorts.glb'), load('torso_vox.glb'),
      content('data/landmarks_full.json'), content('data/landmarks_torso.json'), content('data/landmarks_scenarios.json'),
    ]);
    const prep = (g, mat) => { g.traverse((o) => { if (o.isMesh) { let geo = o.geometry; if (!geo.attributes.normal || mat === this.skin) { geo.deleteAttribute?.('normal'); geo = mergeVertices(geo, 1e-5); geo.computeVertexNormals(); o.geometry = geo; } o.material = mat; o.castShadow = o.receiveShadow = true; } }); return g; };
    const cloth = new THREE.MeshPhysicalMaterial({ color: '#1f3a5f', roughness: 0.85, sheen: 1, sheenRoughness: 0.8, sheenColor: new THREE.Color('#5d7ea8') });
    this.models = { body: new THREE.Group().add(prep(body, this.skin), prep(shorts, cloth)), torso: new THREE.Group().add(prep(torso, this.skin)) };
    this.hitMeshes = { body: [], torso: [] };
    this.models.body.traverse((o) => { if (o.isMesh && o.material === this.skin) this.hitMeshes.body.push(o); });
    this.models.torso.traverse((o) => { if (o.isMesh) this.hitMeshes.torso.push(o); });
    this.L = { body: { ...L1, ...L3 }, torso: { ...L2, V7: L3.V7, V8: L3.V8, V9: L3.V9 } };
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.4, 64), new THREE.ShadowMaterial({ opacity: 0.18 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.005; floor.receiveShadow = true; s.add(floor); this.floor = floor;
    this.modelKey = null; this.useModel('body');
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.014, 0.019, 48), new THREE.MeshBasicMaterial({ color: '#2459b0', transparent: true, opacity: 0.85, depthTest: false, side: THREE.DoubleSide })); this.ring.renderOrder = 10; this.ring.visible = false; s.add(this.ring);

    // pointer: click vs drag
    let down = null;
    r.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    r.domElement.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) this.onClick(e); down = null; });
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.stageEl);
    const loop = () => { this.raf = requestAnimationFrame(loop); this.controls.update(); if (this.ring.visible) { const k = 1 + 0.15 * Math.sin(performance.now() / 180); this.ring.scale.setScalar(k); } r.render(s, this.camera); this.updateLabels(); };
    this.resize(); loop();
    this.status.remove();
    window.__ekgStage = this;
  }

  useModel(key, quiet) {
    if (this.modelKey === key) return;
    if (this.modelKey) this.scene.remove(this.models[this.modelKey]);
    this.scene.add(this.models[key]); this.modelKey = key;
    this.floor.visible = key === 'body';
    for (const p of this.placed) p.obj.visible = p.model === key;
    if (!quiet && key === 'torso') this.say('The patient’s arm is raised so you can reach the side of the chest.', 'note');
    if (this.bones) this.bones.visible = this.xray;
  }

  resize() { const w = this.stageEl.clientWidth, hh = this.stageEl.clientHeight; if (!w || !this.renderer) return; this.renderer.setSize(w, hh, false); this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%'; this.camera.aspect = w / hh; this.camera.updateProjectionMatrix(); }

  frame(view) {
    const v = VIEWS[view] || VIEWS.full; const from = this.camera.position.clone(), to = new THREE.Vector3(...v[0]);
    const tf = this.controls.target.clone(), tt = new THREE.Vector3(...v[1]); const t0 = performance.now(); const dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 650;
    const step = () => { const k = Math.min(1, (performance.now() - t0) / dur); const e = 1 - Math.pow(1 - k, 3); this.camera.position.lerpVectors(from, to, e); this.controls.target.lerpVectors(tf, tt, e); if (k < 1) requestAnimationFrame(step); };
    step();
  }

  // ---------- rounds ----------
  async start(mode, targets, title, scenario = null) {
    await this.ready;
    this.mode = mode; this.title = title; this.scenario = scenario;
    this.targets = targets; this.i = 0; this.misses = 0; this.score = 0; this.firstTry = 0; this.t0 = performance.now();
    this.clearPlaced(); this.ring.visible = false; this.setXray(false);
    this.renderSide(); this.nextTarget();
  }

  scenarioMenu() {
    this.ready.then(() => {
      this.clearPlaced(); this.ring.visible = false; this.useModel('body', true); this.frame('full');
      this.side.replaceChildren(h('div', { class: 'panel' }, h('h2', {}, 'Scenarios'), h('p', { style: 'color:var(--ink-soft)' }, 'Placements change with the situation. Pick one.'),
        h('div', { style: 'display:grid;gap:8px' }, SCENARIOS.map((sc) => h('button', { class: 'choice', onclick: () => this.start('scenario', sc.targets(), sc.title, sc) }, sc.title)))));
      this.tools.replaceChildren();
    });
  }

  renderSide() {
    const t = this.targets;
    this.targetCard = h('div', { class: 'target-card', 'aria-live': 'polite' });
    this.feedback = h('div', { class: 'feedback', role: 'status' });
    this.pills = h('div', { class: 'lead-list' }, t.map((x, k) => h('div', { class: 'lead-pill', 'data-k': k }, x.label || x.lead)));
    this.scoreEl = h('div', { class: 'scoreline' });
    const brief = this.scenario ? h('div', { class: 'panel tight' }, h('h3', {}, this.scenario.title), h('p', { style: 'margin:0;color:var(--ink-soft)' }, this.scenario.brief)) : null;
    const actions = h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
      this.mode === 'practice' ? h('button', { class: 'btn secondary', onclick: () => this.showHint() }, 'Show me') : null,
      h('button', { class: 'btn quiet', onclick: () => this.start(this.mode, this.scenario ? this.scenario.targets() : standard12(), this.title, this.scenario) }, 'Restart'),
      this.mode === 'scenario' ? h('button', { class: 'btn quiet', onclick: () => this.scenarioMenu() }, 'All scenarios') : null);
    this.side.replaceChildren(...[brief, this.targetCard, this.feedback, this.scoreEl, this.pills, actions].filter(Boolean));
    // stage tools
    const chip = (label, pressed, fn) => h('button', { class: 'chip', 'aria-pressed': String(pressed), onclick: fn }, label);
    this.tools.replaceChildren(...[
      chip('Whole body', false, () => { this.useModel('body', true); this.frame('full'); }),
      chip('Chest', false, () => this.frame('chest')),
      this.mode === 'practice' ? chip('X-ray', this.xray, (e) => { this.setXray(!this.xray); e.currentTarget.setAttribute('aria-pressed', String(this.xray)); }) : null,
      chip(isMuted() ? 'Sound off' : 'Sound on', !isMuted(), (e) => { setMuted(!isMuted()); e.currentTarget.textContent = isMuted() ? 'Sound off' : 'Sound on'; e.currentTarget.setAttribute('aria-pressed', String(!isMuted())); })].filter(Boolean));
  }

  nextTarget() {
    const x = this.targets[this.i];
    [...this.pills.children].forEach((p, k) => { p.className = 'lead-pill' + (k < this.i ? ' done' : k === this.i ? ' now' : ''); });
    this.scoreEl.replaceChildren(h('span', {}, `${this.i} of ${this.targets.length} placed`), this.mode === 'practice' ? h('span', {}, `${this.firstTry} first try`) : h('span', {}, `${this.score} points`));
    if (!x) return this.finish();
    this.misses = 0; this.ring.visible = false;
    this.useModel(x.model);
    this.frame(x.view || 'chest');
    this.targetCard.replaceChildren(h('div', { class: 'lead' }, h('span', { class: 'swatch', style: `background:${x.color}` }), x.label || x.lead),
      h('p', {}, this.mode === 'practice' || this.mode === 'scenario' ? x.how : 'Tap where it goes.'));
  }

  target() { const x = this.targets[this.i]; return new THREE.Vector3(...this.L[x.model][x.id]); }

  onClick(e) {
    const x = this.targets?.[this.i]; if (!x) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.camera);
    const hit = rc.intersectObjects(this.hitMeshes[this.modelKey], false)[0]; if (!hit) return;
    const T = this.target(); const d = hit.point.distanceTo(T);
    if (d <= x.tol) {
      beep(); const first = this.misses === 0;
      if (first) this.firstTry++;
      const pts = this.mode === 'challenge' ? [40, 20, 10, 0][Math.min(this.misses, 3)] : this.mode === 'scenario' ? [30, 15, 5, 0][Math.min(this.misses, 3)] : first ? 5 : 0;
      this.score += pts;
      this.placeElectrode(x, T, hit);
      this.say(first ? `Correct. ${x.label || x.lead} is on.` : `Got it on try ${this.misses + 1}.`, 'good');
      this.i++; setTimeout(() => this.nextTarget(), 380);
    } else {
      buzz(); this.misses++;
      this.stageEl.classList.remove('buzz'); void this.stageEl.offsetWidth; this.stageEl.classList.add('buzz'); clearTimeout(this.buzzT); this.buzzT = setTimeout(() => this.stageEl.classList.remove('buzz'), 450);
      this.flashMiss(hit.point);
      this.say(direction(hit.point, T), 'bad');
      if (this.mode === 'practice' && this.misses >= 2) this.showHint();
      if (this.mode !== 'practice' && this.misses >= 4) { this.say(`Here’s where ${x.label || x.lead} goes. ${x.how}`, 'bad'); this.placeElectrode(x, T, null, true); this.i++; setTimeout(() => this.nextTarget(), 1600); }
    }
  }

  showHint() { const x = this.targets?.[this.i]; if (!x) return; const T = this.target(); this.ring.position.copy(T).add(new THREE.Vector3(0, 0, 0.002)); this.ring.lookAt(this.camera.position); this.ring.visible = true; this.say(x.how, 'note'); }

  say(msg, kind) { this.feedback.className = 'feedback ' + (kind === 'good' ? 'msg-good' : kind === 'bad' ? 'msg-error' : 'note'); this.feedback.textContent = msg; }

  placeElectrode(x, T, hit, missed) {
    const n = hit ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : nearestNormal(this.hitMeshes[this.modelKey], T);
    const g = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.0016, 40), new THREE.MeshStandardMaterial({ color: missed ? '#f3d0d0' : '#f4f3ef', roughness: 0.9 }));
    const gel = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.002, 32), new THREE.MeshStandardMaterial({ color: '#d9d6cf', roughness: 0.7 })); gel.position.y = 0.0006;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 24, 16), new THREE.MeshStandardMaterial({ color: x.color, roughness: 0.35, metalness: x.color === AHA.C ? 0 : 0.05 })); cap.scale.y = 0.6; cap.position.y = 0.004;
    g.add(pad, gel, cap); g.traverse((o) => { o.castShadow = true; });
    g.position.copy(T).addScaledVector(n, 0.0008); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    this.scene.add(g); this.ring.visible = false;
    this.placed.push({ obj: g, model: x.model, label: x.label || x.lead, pos: T.clone() });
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
      const l = this.labels[k]; if (p.model !== this.modelKey) { l.style.display = 'none'; return; }
      const v = p.pos.clone().project(this.camera); l.style.display = v.z < 1 ? '' : 'none'; l.textContent = p.label;
      l.style.left = ((v.x + 1) / 2) * w + 'px'; l.style.top = ((1 - v.y) / 2) * hh + 'px';
    });
  }

  clearPlaced() { for (const p of this.placed) this.scene.remove(p.obj); this.placed = []; this.labels.forEach((l) => l.remove()); this.labels = []; }

  async setXray(on) {
    this.xray = on;
    if (on && !this.bones) {
      const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
      const g = await new Promise((res) => loader.load(asset('models/thorax_bones.glb'), (x) => res(x.scene)));
      const bone = new THREE.MeshStandardMaterial({ color: '#f3ead8', roughness: 0.55, emissive: '#1a1712', side: THREE.DoubleSide });
      const cart = new THREE.MeshStandardMaterial({ color: '#9fc3e8', roughness: 0.45, emissive: '#0e1620', side: THREE.DoubleSide });
      g.traverse((o) => { if (o.isMesh) { o.geometry = mergeVertices(o.geometry, 1e-6); o.geometry.computeVertexNormals(); o.material = /cart_/.test(o.name) ? cart : bone; o.renderOrder = -1; } });
      this.bones = g; this.scene.add(g);
    }
    if (this.bones) this.bones.visible = on;
    this.skin.transparent = on; this.skin.opacity = on ? 0.25 : 1; this.skin.depthWrite = !on; this.skin.needsUpdate = true;
    for (const k of ['body', 'torso']) this.models[k]?.traverse((o) => { if (o.isMesh && o.material === this.skin) o.castShadow = !on; });
  }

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
    this.side.append(again);
    try {
      await saveScore({ activity: this.mode === 'scenario' ? 'scenario' : 'placement3d', points: pts, correct: this.firstTry, total: n, detail: { mode: this.mode, title: this.title, seconds: secs } });
      msg.className = 'msg-good'; msg.textContent = `${pts} points added to your total.`;
    } catch (err) { msg.className = 'msg-error'; msg.textContent = `Your score didn’t save: ${err.message}`; }
  }

  dispose() { cancelAnimationFrame(this.raf); this.ro?.disconnect(); this.renderer?.dispose(); this.labels.forEach((l) => l.remove()); }
}

function makeSkin() {
  const skin = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#c99178'), roughness: 0.52, sheen: 0.55, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffcdb8'), clearcoat: 0.08, clearcoatRoughness: 0.6, specularIntensity: 0.45, specularColor: new THREE.Color('#ffe6dc') });
  skin.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', 'varying vec3 vWP;\n#include <common>').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `varying vec3 vWP;
      #include <common>
      float h3(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float skinH(vec3 p){return vn(p*900.)*0.6+vn(p*2600.)*0.4;}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float e=0.0004; vec3 P=vWP; float h0=skinH(P); vec3 g=vec3(skinH(P+vec3(e,0,0))-h0, skinH(P+vec3(0,e,0))-h0, skinH(P+vec3(0,0,e))-h0)/e;
        vec3 gv=(viewMatrix*vec4(g,0.0)).xyz; gv-=dot(gv,normal)*normal; normal=normalize(normal-gv*0.00012); }`)
      .replace('#include <opaque_fragment>', `float wrap = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0); outgoingLight += vec3(0.55,0.18,0.12) * wrap * 0.10;
      #include <opaque_fragment>`);
  };
  return skin;
}

function nearestNormal(meshes, p) {
  for (const dir of [[0, 0, -1], [-1, 0, 0], [1, 0, 0], [0, 0, 1]]) {
    const d = new THREE.Vector3(...dir); const rc = new THREE.Raycaster(p.clone().addScaledVector(d, -0.05), d, 0, 0.1);
    const hit = rc.intersectObjects(meshes, false)[0]; if (hit) return hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  }
  return new THREE.Vector3(0, 0, 1);
}

// "2 cm too low and 1 cm toward the patient's right"
function direction(p, T) {
  const d = p.clone().sub(T); const cm = (v) => Math.round(Math.abs(v) * 100);
  const parts = [];
  if (cm(d.y) >= 1) parts.push(`${cm(d.y)} cm too ${d.y > 0 ? 'high' : 'low'}`);
  if (cm(d.x) >= 1) parts.push(`${cm(d.x)} cm toward the patient’s ${d.x > 0 ? 'left' : 'right'}`);
  if (!parts.length && cm(d.z) >= 1) parts.push(`${cm(d.z)} cm too far ${d.z > 0 ? 'forward' : 'back'}`);
  const ics = Math.abs(d.y) > 0.012 && Math.abs(d.y) < 0.06 ? ` That’s about ${Math.max(1, Math.round(Math.abs(d.y) / 0.022))} intercostal space${Math.round(Math.abs(d.y) / 0.022) > 1 ? 's' : ''} off.` : '';
  return parts.length ? `Not there: ${parts.join(' and ')}.${ics}` : 'Close, but not quite. Try again.';
}

/* ============================================================
   STEEL VANGUARD — browser FPS (three.js r128, zero external assets)
   ============================================================ */
'use strict';

/* ---------- helpers ---------- */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const UP = new THREE.Vector3(0, 1, 0);
function lerpAngle(a, b, t) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}

/* test hooks */
window.__errors = [];
window.__frames = 0;
window.addEventListener('error', e => { window.__errors.push(String(e.message || e.error)); });

/* ---------- config ---------- */
const CFG = {
  arenaHalf: 60,          // wall position
  walkSpeed: 6.2, sprintSpeed: 9.4, adsSpeed: 3.9,
  accel: 11, gravity: 24, jumpVel: 8.4, eyeHeight: 1.62,
  fireInterval: 0.108, magSize: 30, reloadTime: 1.7,
  dmgBody: 24, dmgHead: 2.2,
  hipSpread: 1.15, adsSpread: 0.22, moveSpread: 0.055,
  sens: 0.0022,
  fovHip: 72, fovAds: 50, fovSprint: 78,
};

/* ---------- settings persistence ---------- */
const SETTINGS_KEY = 'steelvanguard.settings';
function loadSettings() {
  const s = { sens: 1, vol: 0.8 };
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      if (isFinite(raw.sens)) s.sens = clamp(raw.sens, 0.3, 2.5);
      if (isFinite(raw.vol)) s.vol = clamp(raw.vol, 0, 1);
    }
  } catch (e) { /* defaults */ }
  return s;
}
function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* private mode */ }
}
const settings = loadSettings();

/* ---------- best score persistence ---------- */
const BEST_KEY = 'steelvanguard.best';
function loadBest() {
  try { return parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* private mode */ }
}

/* ---------- DOM ---------- */
const $ = id => document.getElementById(id);
const DOM = {
  app: $('app'), hud: $('hud'), menu: $('menu'), startBtn: $('startBtn'),
  pauseScr: $('pauseScr'), overScr: $('overScr'), restartBtn: $('restartBtn'),
  crosshair: $('crosshair'), hitmarker: $('hitmarker'), vignette: $('vignette'), dmgflash: $('dmgflash'),
  waveNum: $('waveNum'), scoreNum: $('scoreNum'), killsNum: $('killsNum'), accNum: $('accNum'),
  healthFill: $('healthFill'), healthNum: $('healthNum'),
  ammoMag: $('ammoMag'), minimap: $('minimap'),
  inter: $('inter'), interTitle: $('interTitle'), interSub: $('interSub'),
  popups: $('popups'), finalStats: $('finalStats'),
  ebars: $('ebars'), dmgnums: $('dmgnums'), killfeed: $('killfeed'), dmgdirs: $('dmgdirs'),
  menuBest: $('menuBest'), fpsNum: $('fpsNum'),
  settingsBtn: $('settingsBtn'), settingsScr: $('settingsScr'), setBack: $('setBack'),
  sensRange: $('sensRange'), sensVal: $('sensVal'), volRange: $('volRange'), volVal: $('volVal'),
};
const mmCtx = DOM.minimap.getContext('2d');

/* ============================================================
   AUDIO — fully synthesized WebAudio
   ============================================================ */
const AudioSys = {
  ctx: null, master: null, noiseBuf: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.42 * settings.vol;
      this.master.connect(this.ctx.destination);
      // noise buffer
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.ambient();
    } catch (e) { /* audio unavailable */ }
  },
  _out(g, pan) {
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      g.connect(p);
      return p;
    }
    return g;
  },
  _noise(dur, filterType, f0, f1, gain, when = 0, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true;
    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType; flt.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt); flt.connect(g); this._out(g, pan).connect(this.master);
    src.start(t); src.stop(t + dur + 0.05);
  },
  _tone(type, f0, f1, dur, gain, when = 0, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); this._out(g, pan).connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  },
  shot() { // player rifle: crack + thump
    this._noise(0.14, 'lowpass', 3200, 500, 0.5);
    this._noise(0.05, 'highpass', 2000, 2000, 0.3);
    this._tone('square', 150, 45, 0.09, 0.25);
  },
  eshot(vol, dist, pan = 0) {
    const v = vol * clamp(1 - dist / 70, 0.08, 1);
    this._noise(0.16, 'lowpass', 1400, 300, 0.4 * v, 0, pan);
    this._tone('sawtooth', 110, 40, 0.12, 0.18 * v, 0, pan);
  },
  hit(head) {
    this._tone('sine', head ? 1500 : 1150, head ? 900 : 700, 0.06, 0.3);
    if (head) this._tone('sine', 2100, 1400, 0.07, 0.2, 0.03);
  },
  dry() { this._noise(0.04, 'highpass', 2500, 2500, 0.15); },
  reloadStart() { this._noise(0.05, 'bandpass', 2200, 1800, 0.25); },
  reloadMid() { this._noise(0.05, 'bandpass', 1600, 1200, 0.3); this._tone('square', 300, 180, 0.05, 0.12, 0.02); },
  explode(pan = 0) {
    this._noise(0.7, 'lowpass', 3400, 120, 0.9, 0, pan);
    this._tone('sine', 130, 32, 0.55, 0.6, 0, pan);
    this._tone('triangle', 70, 24, 0.7, 0.35, 0.03, pan);
  },
  hurt() { this._tone('sine', 120, 55, 0.16, 0.4); this._noise(0.1, 'lowpass', 800, 300, 0.25); },
  pickup() { this._tone('sine', 660, 660, 0.07, 0.2); this._tone('sine', 990, 990, 0.09, 0.2, 0.07); },
  step() {
    const j = rand(0.88, 1.12);
    this._noise(0.08, 'lowpass', 680 * j, 170 * j, 0.14);
    this._tone('sine', 95 * j, 52 * j, 0.05, 0.05);
  },
  waveHorn() { this._tone('sawtooth', 85, 82, 0.7, 0.16); this._tone('sawtooth', 128, 124, 0.7, 0.1, 0.05); },
  ambient() {
    if (!this.ctx) return;
    // low city drone
    const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 46;
    const flt = this.ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 130;
    const g = this.ctx.createGain(); g.gain.value = 0.05;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.06;
    const lfoG = this.ctx.createGain(); lfoG.gain.value = 40;
    lfo.connect(lfoG); lfoG.connect(flt.frequency);
    o.connect(flt); flt.connect(g); g.connect(this.master);
    o.start(); lfo.start();
    // wind
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const bf = this.ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 320; bf.Q.value = 0.6;
    const wg = this.ctx.createGain(); wg.gain.value = 0.016;
    src.connect(bf); bf.connect(wg); wg.connect(this.master); src.start();
  },
};

/* ============================================================
   THREE basics
   ============================================================ */
/* world->ear panning helper (needs camera; used by audio calls) */
function audioPan(srcPos) {
  const dx = srcPos.x - camera.position.x, dz = srcPos.z - camera.position.z;
  const d = Math.hypot(dx, dz) || 1;
  const yaw = camera.rotation.y;
  const rx = Math.cos(yaw), rz = -Math.sin(yaw); // camera right vector in xz
  return clamp((dx * rx + dz * rz) / d, -1, 1) * 0.85;
}

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x141824, 0.0075);

const camera = new THREE.PerspectiveCamera(CFG.fovHip, innerWidth / innerHeight, 0.08, 600);
camera.rotation.order = 'YXZ';

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  document.body.innerHTML = '<div style="color:#fff;padding:40px;font-family:sans-serif">WebGL not available: ' + e.message + '</div>';
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.24;
DOM.app.appendChild(renderer.domElement);

/* ============================================================
   POST-PROCESSING: bright-pass -> gaussian bloom -> grade/CA/vignette
   ============================================================ */
const POST = { on: true, strength: 0.62, threshold: 0.62, knee: 0.35, ca: 0.0016, vig: 0.30 };
const FS_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const brightMat = new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, uThreshold: { value: POST.threshold }, uKnee: { value: POST.knee } },
  vertexShader: FS_VERT,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uThreshold, uKnee; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      float w = smoothstep(uThreshold, uThreshold + uKnee, l);
      gl_FragColor = vec4(c * w, 1.0);
    }`,
});
const blurMat = new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(1, 0) } },
  vertexShader: FS_VERT,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uDir; varying vec2 vUv;
    void main(){
      vec4 sum = texture2D(tDiffuse, vUv) * 0.227027;
      vec2 o1 = uDir * 1.3846153846, o2 = uDir * 3.2307692308;
      sum += (texture2D(tDiffuse, vUv + o1) + texture2D(tDiffuse, vUv - o1)) * 0.3162162162;
      sum += (texture2D(tDiffuse, vUv + o2) + texture2D(tDiffuse, vUv - o2)) * 0.0702702703;
      gl_FragColor = sum;
    }`,
});
const compositeMat = new THREE.ShaderMaterial({
  uniforms: {
    tScene: { value: null }, tBloom: { value: null },
    uStrength: { value: POST.strength }, uCA: { value: POST.ca }, uVig: { value: POST.vig },
  },
  vertexShader: FS_VERT,
  fragmentShader: `
    uniform sampler2D tScene, tBloom; uniform float uStrength, uCA, uVig; varying vec2 vUv;
    vec3 lin2srgb(vec3 c){
      return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
    }
    void main(){
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
      vec3 sc;
      sc.r = texture2D(tScene, vUv + d * r2 * uCA).r;
      sc.g = texture2D(tScene, vUv).g;
      sc.b = texture2D(tScene, vUv - d * r2 * uCA).b;
      vec3 bl = texture2D(tBloom, vUv).rgb;
      vec3 col = sc + bl * uStrength;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, 1.07);
      col *= 1.0 - uVig * smoothstep(0.35, 0.95, length(d) * 1.25);
      gl_FragColor = vec4(lin2srgb(col), 1.0);
    }`,
});
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsScene = new THREE.Scene();
const fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), brightMat);
fsQuad.frustumCulled = false;
fsScene.add(fsQuad);
let rtScene = null, rtA = null, rtB = null;
const _texel = new THREE.Vector2();
const _dbs = new THREE.Vector2();
function allocRTs() {
  renderer.getDrawingBufferSize(_dbs);
  const w = Math.max(4, Math.floor(_dbs.x)), h = Math.max(4, Math.floor(_dbs.y));
  const optScene = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false };
  const optAux = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false };
  if (rtScene) {
    rtScene.setSize(w, h); rtA.setSize(w >> 1, h >> 1); rtB.setSize(w >> 1, h >> 1);
  } else {
    rtScene = new THREE.WebGLRenderTarget(w, h, optScene);
    rtA = new THREE.WebGLRenderTarget(w >> 1, h >> 1, optAux);
    rtB = new THREE.WebGLRenderTarget(w >> 1, h >> 1, optAux);
  }
  _texel.set(1 / rtA.width, 1 / rtA.height);
}
allocRTs();
function postBlit(mat, target) {
  fsQuad.material = mat;
  renderer.setRenderTarget(target);
  renderer.render(fsScene, fsCam);
}
function renderFrame() {
  if (!POST.on) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  renderer.setRenderTarget(rtScene);
  renderer.render(scene, camera);
  brightMat.uniforms.tDiffuse.value = rtScene.texture;
  postBlit(brightMat, rtA);
  const iters = Q_LEVELS[QUAL.level].iters;
  for (let i = 0; i < iters; i++) {
    const sp = i === 0 ? 1 : 2.2;
    blurMat.uniforms.tDiffuse.value = rtA.texture; blurMat.uniforms.uDir.value.set(_texel.x * sp, 0); postBlit(blurMat, rtB);
    blurMat.uniforms.tDiffuse.value = rtB.texture; blurMat.uniforms.uDir.value.set(0, _texel.y * sp); postBlit(blurMat, rtA);
  }
  compositeMat.uniforms.tScene.value = rtScene.texture;
  compositeMat.uniforms.tBloom.value = rtA.texture;
  postBlit(compositeMat, null);
}

/* ---------- adaptive quality (fps-driven, hysteresis) ---------- */
const Q_LEVELS = [
  { pr: 1.0, iters: 0 },
  { pr: 1.25, iters: 1 },
  { pr: 1.75, iters: 2 },
];
const QUAL = { level: 2, fps: 60, lowT: 0, highT: 0, frozen: false };
function applyQuality(l) {
  QUAL.level = clamp(l, 0, 2);
  const q = Q_LEVELS[QUAL.level];
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr));
  renderer.setSize(innerWidth, innerHeight);
  allocRTs();
  compositeMat.uniforms.uStrength.value = q.iters > 0 ? POST.strength : 0;
  window.__qlDirty = true;
}
function updateQuality(rawDt) {
  QUAL.fps = lerp(QUAL.fps, 1 / Math.max(rawDt, 1e-4), 0.08);
  if (QUAL.fps < 45) { QUAL.lowT += rawDt; QUAL.highT = 0; }
  else if (QUAL.fps > 58) { QUAL.highT += rawDt; QUAL.lowT = 0; }
  else { QUAL.lowT = 0; QUAL.highT = 0; }
  if (QUAL.lowT > 2.5 && QUAL.level > 0) { applyQuality(QUAL.level - 1); QUAL.lowT = 0; }
  else if (QUAL.highT > 6 && QUAL.level < 2) { applyQuality(QUAL.level + 1); QUAL.highT = 0; }
}

/* ---------- lights ---------- */
const hemi = new THREE.HemisphereLight(0x3d4f73, 0x2a2019, 0.78);
scene.add(hemi);

const SUN_DIR = new THREE.Vector3(0.55, 0.32, -0.75).normalize();
const sun = new THREE.DirectionalLight(0xffa868, 2.4);
sun.position.copy(SUN_DIR).multiplyScalar(120);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 10; sun.shadow.camera.far = 320;
sun.shadow.camera.left = -78; sun.shadow.camera.right = 78;
sun.shadow.camera.top = 78; sun.shadow.camera.bottom = -78;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.035;
scene.add(sun);
scene.add(sun.target);

const fill = new THREE.DirectionalLight(0x4a6fa8, 0.52); // cool bounce, no shadow
fill.position.set(-60, 40, 70);
scene.add(fill);

/* ---------- sky dome ---------- */
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: {
    uTop: { value: new THREE.Color(0x0d1526) },
    uHorizon: { value: new THREE.Color(0xd8703a) },
    uGround: { value: new THREE.Color(0x14161d) },
    uSunDir: { value: SUN_DIR.clone() },
    uSunCol: { value: new THREE.Color(0xffc27a) },
  },
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    varying vec3 vDir;
    uniform vec3 uTop, uHorizon, uGround, uSunDir, uSunCol;
    void main(){
      vec3 d = normalize(vDir);
      vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, 0.55, d.y));
      col = mix(col, uGround, smoothstep(-0.02, -0.35, d.y));
      float s = max(dot(d, uSunDir), 0.0);
      col += uSunCol * (pow(s, 60.0) * 1.6 + pow(s, 6.0) * 0.28);
      gl_FragColor = vec4(col, 1.0);
    }`,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(340, 24, 16), skyMat));

/* sun sprite */
function radialTex(size, stops) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}
const glowTex = radialTex(128, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']]);
const sparkTex = radialTex(64, [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]);
const smokeTex = radialTex(64, [[0, 'rgba(255,255,255,.55)'], [0.5, 'rgba(255,255,255,.28)'], [1, 'rgba(255,255,255,0)']]);
const sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffcf9a, transparent: true, opacity: 0.95, fog: false, depthWrite: false }));
sunSpr.position.copy(SUN_DIR).multiplyScalar(320);
sunSpr.scale.setScalar(90);
scene.add(sunSpr);

/* stars */
{
  const n = 420, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = rand(0, TAU), p = rand(0.08, 1.35);
    pos[i * 3] = Math.cos(t) * Math.sin(p) * 310;
    pos[i * 3 + 1] = Math.cos(p) * 310;
    pos[i * 3 + 2] = Math.sin(t) * Math.sin(p) * 310;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0xbdd4ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.65, fog: false });
  scene.add(new THREE.Points(g, m));
}

/* ============================================================
   TEXTURE FACTORY (procedural canvas maps)
   ============================================================ */
function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) t.encoding = THREE.sRGBEncoding;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts.repeat[0], opts.repeat[1]); }
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

const groundTex = canvasTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#2c2d32'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) { // grain
    const v = randi(-16, 16);
    ctx.fillStyle = `rgba(${38 + v},${39 + v},${43 + v},${rand(0.25, 0.7)})`;
    ctx.fillRect(randi(0, w - 1), randi(0, h - 1), randi(1, 3), randi(1, 3));
  }
  for (let i = 0; i < 9; i++) { // stains
    const x = randi(0, w), y = randi(0, h), r = randi(24, 90);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(12,13,16,.4)'); g.addColorStop(1, 'rgba(12,13,16,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(15,16,19,.85)'; // cracks
  for (let i = 0; i < 14; i++) {
    ctx.lineWidth = rand(0.6, 1.8);
    ctx.beginPath();
    let x = randi(0, w), y = randi(0, h);
    ctx.moveTo(x, y);
    for (let s = 0; s < randi(4, 9); s++) { x += randi(-46, 46); y += randi(-46, 46); ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(90,92,98,.16)'; // faint slab seams
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * 128, 0); ctx.lineTo(i * 128, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * 128); ctx.lineTo(w, i * 128); ctx.stroke();
  }
}, { repeat: [26, 26] });

function facadeTextures(litRatio, warm) {
  const lit = [];
  const map = canvasTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#23262d'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const v = randi(-10, 10);
      ctx.fillStyle = `rgba(${35 + v},${38 + v},${45 + v},.5)`;
      ctx.fillRect(randi(0, w), randi(0, h), 2, 2);
    }
    const cols = 8, rows = 14, cw = w / cols, ch = h / rows;
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
      const x = cx * cw + cw * 0.22, y = cy * ch + ch * 0.2, ww = cw * 0.56, hh = ch * 0.52;
      const isLit = Math.random() < litRatio;
      lit.push(isLit ? 1 : 0);
      if (isLit) {
        const col = warm && Math.random() < 0.75 ? '#ffb45e' : '#7fd4ff';
        ctx.fillStyle = col; ctx.globalAlpha = rand(0.55, 1);
        ctx.fillRect(x, y, ww, hh); ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#0d1015'; ctx.fillRect(x, y, ww, hh);
        ctx.fillStyle = 'rgba(120,150,190,.10)'; ctx.fillRect(x, y, ww, hh * 0.3); // sky reflection
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; // floor separators
    for (let cy = 1; cy < rows; cy++) ctx.fillRect(0, cy * ch - 2, w, 2);
  });
  const emap = canvasTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    const cols = 8, rows = 14, cw = w / cols, ch = h / rows;
    let i = 0;
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++, i++) {
      if (!lit[i]) continue;
      ctx.fillStyle = warm && Math.random() < 0.75 ? '#ff9a3c' : '#5fc9ff';
      ctx.fillRect(cx * cw + cw * 0.22, cy * ch + ch * 0.2, cw * 0.56, ch * 0.52);
    }
  });
  return { map, emap };
}

const woodTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#6d4f2c'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#755631' : '#66482a';
    ctx.fillRect(0, i * 51, w, 51);
    ctx.fillStyle = 'rgba(30,20,10,.55)'; ctx.fillRect(0, i * 51, w, 3);
  }
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = `rgba(40,26,12,${rand(0.1, 0.4)})`;
    ctx.fillRect(randi(0, w), randi(0, h), randi(2, 14), 1);
  }
  ctx.fillStyle = '#2b2b2e'; // corner brackets
  ctx.fillRect(0, 0, 14, 14); ctx.fillRect(w - 14, 0, 14, 14); ctx.fillRect(0, h - 14, 14, 14); ctx.fillRect(w - 14, h - 14, 14, 14);
});

const metalTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#454c55'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 1800; i++) {
    const v = randi(-12, 12);
    ctx.fillStyle = `rgba(${69 + v},${76 + v},${85 + v},.5)`;
    ctx.fillRect(randi(0, w), randi(0, h), 2, 2);
  }
  ctx.strokeStyle = 'rgba(20,22,26,.8)'; ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.fillStyle = '#202329';
  for (const [x, y] of [[18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18]]) {
    ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill();
  }
});

const enemyTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#9a9a9a'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { // wear grain
    const v = randi(-26, 26);
    ctx.fillStyle = `rgba(${150 + v},${150 + v},${150 + v},.5)`;
    ctx.fillRect(randi(0, w), randi(0, h), 2, 2);
  }
  ctx.strokeStyle = 'rgba(40,40,42,.85)'; ctx.lineWidth = 2; // panel seams
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * 64); ctx.lineTo(w, i * 64); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(50,50,54,.9)'; // rivets
  for (let y = 16; y < h; y += 64) for (let x = 16; x < w; x += 64) {
    ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(70,70,74,.6)'; ctx.lineWidth = 1; // scratches
  for (let i = 0; i < 26; i++) {
    ctx.beginPath();
    const x = randi(0, w), y = randi(0, h);
    ctx.moveTo(x, y); ctx.lineTo(x + randi(-24, 24), y + randi(-6, 6)); ctx.stroke();
  }
});

const decalTex = radialTex(64, [[0, 'rgba(8,8,10,.95)'], [0.55, 'rgba(10,10,12,.75)'], [0.8, 'rgba(12,12,14,.28)'], [1, 'rgba(0,0,0,0)']]);

/* ============================================================
   WORLD
   ============================================================ */
const colliders = []; // {x1,z1,x2,z2,h}
const occluders = []; // static meshes that block line-of-sight for enemy bars
function addCollider(x, z, w, d, h) {
  const c = { x1: x - w / 2, z1: z - d / 2, x2: x + w / 2, z2: z + d / 2, h };
  colliders.push(c);
  return c;
}

const envGroup = new THREE.Group(); // decal targets
scene.add(envGroup);

/* ground */
{
  const g = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 420),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.94, metalness: 0.04 })
  );
  g.rotation.x = -Math.PI / 2;
  g.receiveShadow = true;
  envGroup.add(g);
}

/* arena walls */
{
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x2b2e34, roughness: 0.9, metalness: 0.05 });
  const H = CFG.arenaHalf;
  const defs = [
    [0, -H - 1, 2 * H + 8, 2], [0, H + 1, 2 * H + 8, 2],
    [-H - 1, 0, 2, 2 * H + 8], [H + 1, 0, 2, 2 * H + 8],
  ];
  for (const [x, z, w, d] of defs) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 5.4, d), wallMat);
    m.position.set(x, 2.7, z);
    m.receiveShadow = true; m.castShadow = true;
    envGroup.add(m);
    occluders.push(m);
    addCollider(x, z, w, d, 5.4);
    // hazard stripe top
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.24, d + 0.06),
      new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff8830, emissiveIntensity: 0.55, roughness: 0.6 }));
    stripe.position.set(x, 5.28, z);
    envGroup.add(stripe);
  }
}

/* buildings (skyline, outside walls) */
{
  const variants = [facadeTextures(0.28, true), facadeTextures(0.18, false), facadeTextures(0.4, true), facadeTextures(0.1, false)];
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1c1e24, roughness: 0.95 });
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * TAU + rand(-0.06, 0.06);
    const dist = rand(78, 118);
    const w = rand(11, 22), d = rand(11, 22), hgt = rand(13, 46);
    const v = variants[i % variants.length];
    const side = new THREE.MeshStandardMaterial({ map: v.map, emissiveMap: v.emap, emissive: 0xffffff, emissiveIntensity: 1.35, roughness: 0.85, metalness: 0.1 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), [side, side, roofMat, roofMat, side, side]);
    b.position.set(Math.cos(ang) * dist, hgt / 2, Math.sin(ang) * dist);
    b.rotation.y = rand(-0.25, 0.25);
    scene.add(b);
    // rooftop beacon on tall ones
    if (hgt > 34 && Math.random() < 0.7) {
      const bm = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3344 }));
      bm.position.set(b.position.x, hgt + 0.6, b.position.z);
      scene.add(bm);
    }
  }
}

/* street lights */
const streetLights = [];
{
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x22252b, roughness: 0.6, metalness: 0.7 });
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * TAU + 0.5;
    const x = Math.cos(ang) * 36, z = Math.sin(ang) * 36;
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 6.4, 8), poleMat);
    pole.position.y = 3.2; pole.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.5), poleMat);
    arm.position.set(0, 6.3, 0.7);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffd9a0, emissiveIntensity: 2.4 }));
    head.position.set(0, 6.22, 1.35);
    g.add(pole, arm, head);
    g.position.set(x, 0, z);
    g.lookAt(0, 0, 0);
    envGroup.add(g);
    const pl = new THREE.PointLight(0xffc37a, 1.25, 26, 1.6);
    pl.position.set(x, 6.1, z);
    scene.add(pl);
    streetLights.push(pl);
    addCollider(x, z, 0.4, 0.4, 6.4);
  }
}

/* neon signs on inner wall faces */
{
  const defs = [
    [-30, 4.2, -58.8, 0xff2d78, 7, 1.6], [34, 5, -58.8, 0x2dffd0, 5, 2.2],
    [58.8, 4.6, 18, 0x2d8fff, 8, 1.8, Math.PI / 2], [-58.8, 5.2, -14, 0xffa02d, 6, 2, Math.PI / 2],
  ];
  for (const [x, y, z, col, w, h, ry = 0] of defs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = ry;
    scene.add(m);
    const glow = new THREE.PointLight(col, 1.1, 22, 1.8);
    glow.position.set(x * 0.94, y, z * 0.94);
    scene.add(glow);
  }
}

/* crates + barriers + debris */
const crateGeo = new THREE.BoxGeometry(2.1, 2.1, 2.1);
const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85, metalness: 0.05 });
const metalMatCrate = new THREE.MeshStandardMaterial({ map: metalTex, roughness: 0.55, metalness: 0.75 });
{
  const placed = [];
  const tryPlace = (x, z, s) => {
    for (const p of placed) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 9) return false;
    placed.push({ x, z }); return true;
  };
  for (let i = 0; i < 22; i++) {
    const ang = rand(0, TAU), r = rand(8, 48);
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
    if (!tryPlace(x, z)) continue;
    if (Math.abs(x) < 4 && Math.abs(z - 28) < 6) continue; // keep spawn clear
    const s = rand(0.8, 1.25);
    const mat = Math.random() < 0.5 ? woodMat : metalMatCrate;
    const m = new THREE.Mesh(crateGeo, mat);
    m.position.set(x, 1.05 * s, z);
    m.scale.setScalar(s);
    m.rotation.y = rand(0, TAU);
    m.castShadow = m.receiveShadow = true;
    envGroup.add(m);
    occluders.push(m);
    addCollider(x, z, 2.1 * s, 2.1 * s, 2.1 * s);
    if (Math.random() < 0.4) { // stack
      const m2 = new THREE.Mesh(crateGeo, mat);
      m2.position.set(x + rand(-0.2, 0.2), 1.05 * s + 1.05 * s * 0.82, z + rand(-0.2, 0.2));
      m2.scale.setScalar(s * 0.8);
      m2.rotation.y = rand(0, TAU);
      m2.castShadow = m2.receiveShadow = true;
      envGroup.add(m2);
      occluders.push(m2);
    }
  }
  // concrete barriers
  const barMat = new THREE.MeshStandardMaterial({ color: 0x4a4d52, roughness: 0.92 });
  for (let i = 0; i < 10; i++) {
    const ang = rand(0, TAU), r = rand(14, 44);
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
    if (!tryPlace(x, z)) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 0.7), barMat);
    m.position.set(x, 0.55, z);
    m.rotation.y = rand(0, TAU);
    m.castShadow = m.receiveShadow = true;
    envGroup.add(m);
    occluders.push(m);
    addCollider(x, z, 3.4, 1.2, 1.1);
  }
  // rubble rocks
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.95 });
  for (let i = 0; i < 26; i++) {
    const ang = rand(0, TAU), r = rand(5, 55);
    const s = rand(0.14, 0.5);
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    m.position.set(Math.cos(ang) * r, s * 0.6, Math.sin(ang) * r);
    m.rotation.set(rand(0, TAU), rand(0, TAU), 0);
    m.castShadow = m.receiveShadow = true;
    envGroup.add(m);
  }
}

/* explosive barrels */
const barrels = []; // {mesh, hp, pos:Vector3, collider, exploded}
{
  const bodyGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.15, 14);
  const ringGeo = new THREE.CylinderGeometry(0.565, 0.565, 0.16, 14);
  const mat = new THREE.MeshStandardMaterial({ color: 0x7a1f1f, roughness: 0.5, metalness: 0.55 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x54ff7a, emissiveIntensity: 0.9, roughness: 0.5 });
  for (let i = 0; i < 9; i++) {
    const ang = rand(0, TAU), r = rand(10, 46);
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
    const g = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, mat);
    body.position.y = 0.575; body.castShadow = body.receiveShadow = true;
    const r1 = new THREE.Mesh(ringGeo, ringMat); r1.position.y = 0.3;
    const r2 = new THREE.Mesh(ringGeo, ringMat); r2.position.y = 0.85;
    g.add(body, r1, r2);
    g.position.set(x, 0, z);
    envGroup.add(g);
    const col = addCollider(x, z, 1.1, 1.1, 1.15);
    const b = { mesh: g, hp: 22, pos: new THREE.Vector3(x, 0.6, z), collider: col, exploded: false };
    g.traverse(o => { o.userData.barrel = b; });
    barrels.push(b);
  }
}

/* ============================================================
   COLLISION
   ============================================================ */
function collideAxis(pos, axis, delta, radius) {
  pos[axis] += delta;
  let hit = false;
  for (const c of colliders) {
    if (pos.y >= c.h) continue;
    if (pos.x + radius > c.x1 && pos.x - radius < c.x2 && pos.z + radius > c.z1 && pos.z - radius < c.z2) {
      if (axis === 'x') pos.x = delta > 0 ? c.x1 - radius : c.x2 + radius;
      else pos.z = delta > 0 ? c.z1 - radius : c.z2 + radius;
      hit = true;
    }
  }
  return hit;
}
function moveActor(pos, dx, dz, radius) {
  const rx = collideAxis(pos, 'x', dx, radius);
  const rz = collideAxis(pos, 'z', dz, radius);
  return { x: rx, z: rz };
}
function pointBlocked(x, z, r) {
  if (Math.abs(x) > CFG.arenaHalf - 1.5 || Math.abs(z) > CFG.arenaHalf - 1.5) return true;
  for (const c of colliders) {
    if (x + r > c.x1 && x - r < c.x2 && z + r > c.z1 && z - r < c.z2) return true;
  }
  return false;
}

/* ============================================================
   PLAYER
   ============================================================ */
const player = {
  pos: new THREE.Vector3(0, 0, 28),
  vel: new THREE.Vector3(),
  yaw: 0, pitch: 0,
  hp: 100, grounded: true,
  kickPitch: 0, rollLean: 0,
  bobT: 0, lastHitT: 99,
};
let state = 'menu'; // menu | playing | paused | over
const DEMO = new URLSearchParams(location.search).has('demo');

/* ---------- input ---------- */
const keys = {};
let mouseDown = false, adsHeld = false, swayX = 0, swayY = 0;

addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (e.code === 'KeyR' && state === 'playing') startReload();
  if ((e.code === 'KeyP') && state === 'playing') pauseGame();
  else if (e.code === 'KeyP' && state === 'paused') resumeGame();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('mousemove', e => {
  if (state !== 'playing' || DEMO) return;
  const adsMul = adsT > 0.5 ? 0.62 : 1;
  player.yaw -= (e.movementX || 0) * CFG.sens * settings.sens * adsMul;
  player.pitch -= (e.movementY || 0) * CFG.sens * settings.sens * adsMul;
  player.pitch = clamp(player.pitch, -1.45, 1.45);
  swayX = clamp(swayX - (e.movementX || 0) * 0.0004, -0.03, 0.03);
  swayY = clamp(swayY - (e.movementY || 0) * 0.0004, -0.03, 0.03);
});
addEventListener('mousedown', e => {
  if (state !== 'playing') return;
  if (e.button === 0) mouseDown = true;
  if (e.button === 2) adsHeld = true;
});
addEventListener('mouseup', e => {
  if (e.button === 0) mouseDown = false;
  if (e.button === 2) adsHeld = false;
});
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { if (state === 'playing') pauseGame(); });
document.addEventListener('pointerlockchange', () => {
  if (!DEMO && state === 'playing' && !document.pointerLockElement) pauseGame();
});

function requestLock() {
  try {
    const p = renderer.domElement.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch (e) { /* ignore */ }
}

/* ============================================================
   VIEWMODEL — VX-9 rail rifle
   ============================================================ */
const gunGroup = new THREE.Group();
camera.add(gunGroup);
scene.add(camera);
const GUN_HIP = new THREE.Vector3(0.34, -0.335, -0.58);
const GUN_ADS = new THREE.Vector3(0, -0.12, -0.32);
gunGroup.position.copy(GUN_HIP);

const muzzleTip = new THREE.Object3D();
const ejectPort = new THREE.Object3D();
let adsT = 0, recoil = 0, cooldown = 0, mag = CFG.magSize, reloading = false, reloadT = 0;
let shotsFired = 0, shotsHit = 0;

{
  const gunmetal = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.34, metalness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.5, metalness: 0.7 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x140b02, emissive: 0xff6a00, emissiveIntensity: 1.9, roughness: 0.4 });

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.42), gunmetal);
  receiver.position.set(0, 0, -0.05);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 10), dark);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.012, -0.38);
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 0.3), gunmetal);
  shroud.position.set(0, 0.005, -0.3);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.02, 0.34), dark);
  rail.position.set(0, 0.058, -0.18);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.24), dark);
  stock.position.set(0, -0.015, 0.22);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.13, 0.06), dark);
  grip.position.set(0, -0.105, 0.09); grip.rotation.x = 0.35;
  const magEl = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.17, 0.09), gunmetal);
  magEl.position.set(0, -0.13, -0.07); magEl.rotation.x = -0.12;
  // holo sight
  const sightBase = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.05, 0.07), dark);
  sightBase.position.set(0, 0.085, -0.1);
  const sightL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.09, 0.02), dark);
  sightL.position.set(-0.02, 0.145, -0.1);
  const sightR = sightL.clone(); sightR.position.x = 0.02;
  const sightTop = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.008, 0.02), dark);
  sightTop.position.set(0, 0.188, -0.1);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3344 }));
  dot.position.set(0, 0.12, -0.1);
  // glow strips
  const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.014, 0.26), accent);
  stripL.position.set(-0.032, 0.005, -0.3);
  const stripR = stripL.clone(); stripR.position.x = 0.032;

  // ---- hands & sleeves (gloved, gripping) ----
  const glove = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.9, metalness: 0.05 });
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x3f4436, roughness: 0.95, metalness: 0.02 });
  const palmR = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.1, 0.1), glove);
  palmR.position.set(-0.015, -0.125, 0.1); palmR.rotation.x = 0.35;
  const thumbR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.07), glove);
  thumbR.position.set(-0.035, -0.085, 0.12); thumbR.rotation.x = 0.5;
  const fingerR1 = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.028, 0.05), glove);
  fingerR1.position.set(-0.02, -0.155, 0.055); fingerR1.rotation.x = -0.2;
  const fingerR2 = fingerR1.clone(); fingerR2.position.y = -0.185; fingerR2.position.z = 0.06;
  const wristR = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.09), sleeve);
  wristR.position.set(-0.01, -0.17, 0.16); wristR.rotation.x = 0.6;
  const foreR = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.42), sleeve);
  foreR.position.set(0.05, -0.3, 0.36); foreR.rotation.set(0.6, -0.2, 0.08);
  const palmL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.11), glove);
  palmL.position.set(0.0, -0.055, -0.28); palmL.rotation.z = 0.15;
  const thumbL = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.05, 0.03), glove);
  thumbL.position.set(0.04, -0.03, -0.28); thumbL.rotation.z = -0.4;
  const fingerL1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.028, 0.09), glove);
  fingerL1.position.set(-0.015, -0.03, -0.3); fingerL1.rotation.x = 0.15;
  const wristL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.09), sleeve);
  wristL.position.set(-0.04, -0.11, -0.21); wristL.rotation.set(-0.5, 0.5, 0);
  const foreL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.45), sleeve);
  foreL.position.set(-0.13, -0.27, 0.0); foreL.rotation.set(-0.7, 0.6, 0.1);
  // ---- weapon detail ----
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.6, metalness: 0.6 });
  const details = [];
  for (let i = 0; i < 4; i++) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.014, 0.018), ventMat);
    v.position.set(0, 0.005, -0.22 - i * 0.06);
    details.push(v);
  }
  for (let i = 0; i < 5; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.016), ventMat);
    t.position.set(0, 0.066, -0.08 - i * 0.05);
    details.push(t);
  }
  const charge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.06), ventMat);
  charge.position.set(0, 0.03, 0.14);
  const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.1), ventMat);
  magPlate.position.set(0, -0.215, -0.075);
  gunGroup.add(receiver, barrel, shroud, rail, stock, grip, magEl, sightBase, sightL, sightR, sightTop, dot, stripL, stripR,
    palmR, thumbR, fingerR1, fingerR2, wristR, foreR,
    palmL, thumbL, fingerL1, wristL, foreL,
    charge, magPlate, ...details);
  muzzleTip.position.set(0, 0.012, -0.57);
  ejectPort.position.set(0.05, 0.02, -0.06);
  gunGroup.add(muzzleTip, ejectPort);
}

/* muzzle flash + light */
const flashSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
flashSpr.scale.setScalar(0.5);
scene.add(flashSpr);
const flashLight = new THREE.PointLight(0xffa542, 0, 14, 1.8);
scene.add(flashLight);
let flashT = 0;

/* explosion light pool */
const expLights = [];
for (let i = 0; i < 3; i++) {
  const l = new THREE.PointLight(0xff7722, 0, 20, 1.7);
  scene.add(l);
  expLights.push({ light: l, t: 0 });
}
function boomLight(p) {
  const e = expLights.reduce((a, b) => (a.t < b.t ? a : b));
  e.light.position.copy(p); e.light.position.y += 0.5;
  e.light.intensity = 7; e.t = 0.4;
}

/* ============================================================
   POOLS: particles / tracers / casings / decals / enemy bullets
   ============================================================ */
function makeSpritePool(n, tex, blending) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, blending, depthWrite: false });
    const spr = new THREE.Sprite(mat);
    spr.visible = false;
    scene.add(spr);
    arr.push({ spr, vel: new THREE.Vector3(), life: 0, maxLife: 1, grav: 0, s0: 1, s1: 0, drag: 0 });
  }
  return arr;
}
const sparkPool = makeSpritePool(150, sparkTex, THREE.AdditiveBlending);
const smokePool = makeSpritePool(70, smokeTex, THREE.NormalBlending);
let sparkIdx = 0, smokeIdx = 0;

function spawnSpark(p, opt = {}) {
  const s = sparkPool[sparkIdx = (sparkIdx + 1) % sparkPool.length];
  s.spr.visible = true;
  s.spr.position.copy(p);
  s.spr.material.color.set(opt.color || 0xffa040);
  s.spr.material.opacity = 1;
  s.vel.set(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(opt.spMin || 3, opt.spMax || 11));
  if (opt.dir) s.vel.addScaledVector(opt.dir, rand(2, 7));
  s.maxLife = s.life = rand(0.18, 0.45);
  s.grav = opt.grav !== undefined ? opt.grav : 12;
  s.s0 = rand(0.1, 0.24); s.s1 = 0.02;
  s.spr.scale.setScalar(s.s0);
}
function burstSparks(p, n, opt) { for (let i = 0; i < n; i++) spawnSpark(p, opt); }

function spawnSmoke(p, n, spread = 1, scale = 1) {
  for (let i = 0; i < n; i++) {
    const s = smokePool[smokeIdx = (smokeIdx + 1) % smokePool.length];
    s.spr.visible = true;
    s.spr.position.copy(p).add(new THREE.Vector3(rand(-spread, spread) * 0.3, rand(0, 0.3), rand(-spread, spread) * 0.3));
    s.spr.material.opacity = rand(0.25, 0.5);
    s.vel.set(rand(-0.7, 0.7), rand(0.6, 1.8), rand(-0.7, 0.7));
    s.maxLife = s.life = rand(0.7, 1.5);
    s.grav = -0.4;
    s.s0 = rand(0.3, 0.6) * scale; s.s1 = rand(1.2, 2.2) * scale;
    s.spr.scale.setScalar(s.s0);
  }
}

function updatePool(pool, dt) {
  for (const s of pool) {
    if (s.life <= 0) continue;
    s.life -= dt;
    if (s.life <= 0) { s.spr.visible = false; continue; }
    s.vel.y -= s.grav * dt;
    s.spr.position.addScaledVector(s.vel, dt);
    if (s.spr.position.y < 0.02 && s.grav > 0) { s.spr.position.y = 0.02; s.vel.y *= -0.3; s.vel.x *= 0.7; s.vel.z *= 0.7; }
    const t = 1 - s.life / s.maxLife;
    s.spr.scale.setScalar(lerp(s.s0, s.s1, t));
    s.spr.material.opacity = 1 - t;
  }
}

/* tracers */
const tracerGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 6);
tracerGeo.rotateX(Math.PI / 2);
tracerGeo.translate(0, 0, 0.5);
const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
const tracerPool = [];
for (let i = 0; i < 20; i++) {
  const m = new THREE.Mesh(tracerGeo, tracerMat.clone());
  m.visible = false;
  scene.add(m);
  tracerPool.push({ mesh: m, life: 0 });
}
let tracerIdx = 0;
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
function spawnTracer(from, to) {
  const t = tracerPool[tracerIdx = (tracerIdx + 1) % tracerPool.length];
  t.mesh.visible = true;
  t.mesh.position.copy(from);
  _v1.copy(to).sub(from);
  const len = _v1.length();
  if (len < 0.1) { t.mesh.visible = false; return; }
  t.mesh.lookAt(to);
  t.mesh.scale.set(1, 1, len);
  t.life = 0.06;
}

/* shell casings */
const casingGeo = new THREE.BoxGeometry(0.028, 0.028, 0.07);
const casingMat = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.3, metalness: 0.95 });
const casingPool = [];
for (let i = 0; i < 22; i++) {
  const m = new THREE.Mesh(casingGeo, casingMat);
  m.visible = false;
  scene.add(m);
  casingPool.push({ mesh: m, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0 });
}
let casingIdx = 0;
function ejectCasing() {
  const c = casingPool[casingIdx = (casingIdx + 1) % casingPool.length];
  ejectPort.getWorldPosition(_v1);
  c.mesh.visible = true;
  c.mesh.position.copy(_v1);
  c.mesh.rotation.set(rand(0, TAU), rand(0, TAU), 0);
  camera.getWorldDirection(_v2);
  _v3.set(_v2.z, 0, -_v2.x).normalize(); // right vector
  c.vel.copy(_v3).multiplyScalar(rand(1.6, 2.6));
  c.vel.y = rand(1.6, 2.6);
  c.vel.addScaledVector(_v2, rand(0.2, 0.7));
  c.spin.set(rand(-14, 14), rand(-14, 14), rand(-14, 14));
  c.life = 1.6;
}

/* decals */
const decalGeo = new THREE.PlaneGeometry(0.19, 0.19);
const decalMat = new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
const decalPool = [];
for (let i = 0; i < 42; i++) {
  const m = new THREE.Mesh(decalGeo, decalMat);
  m.visible = false;
  scene.add(m);
  decalPool.push(m);
}
let decalIdx = 0;
function spawnDecal(p, normal) {
  const m = decalPool[decalIdx = (decalIdx + 1) % decalPool.length];
  m.visible = true;
  _v1.copy(p).addScaledVector(normal, 0.02);
  m.position.copy(_v1);
  _v2.copy(_v1).add(normal);
  m.lookAt(_v2);
  m.rotateZ(rand(0, TAU));
  m.scale.setScalar(rand(0.75, 1.3));
}

/* enemy bullets */
const bulletGeo = new THREE.SphereGeometry(0.07, 8, 8);
const bulletMat = new THREE.MeshBasicMaterial({ color: 0xffb060 });
const bulletPool = [];
for (let i = 0; i < 46; i++) {
  const m = new THREE.Mesh(bulletGeo, bulletMat);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff8830, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(0.55);
  m.add(glow);
  m.visible = false;
  scene.add(m);
  bulletPool.push({ mesh: m, vel: new THREE.Vector3(), life: 0, dmg: 0 });
}
let bulletIdx = 0;
function spawnBullet(from, dir, speed, dmg, src) {
  const b = bulletPool[bulletIdx = (bulletIdx + 1) % bulletPool.length];
  b.mesh.visible = true;
  b.mesh.position.copy(from);
  b.vel.copy(dir).multiplyScalar(speed);
  b.life = 3.2;
  b.dmg = dmg;
  b.src = src || null;
}

/* ============================================================
   ENEMIES
   ============================================================ */
const ETYPES = {
  sentry: { hp: 60, speed: [3.2, 4.6], range: [11, 20], fireCd: [1.0, 1.6], dmg: 8, burst: 1, pts: 100, scale: 1, visor: 0x35e0ff, body: 0x3c4450 },
  bulwark: { hp: 250, speed: [1.9, 2.4], range: [8, 13], fireCd: [2.0, 2.6], dmg: 13, burst: 3, pts: 350, scale: 1.35, visor: 0xffa030, body: 0x4a4038 },
  stalker: { hp: 45, speed: [6.2, 7.4], range: [5, 9], fireCd: [0.45, 0.7], dmg: 5, burst: 1, pts: 150, scale: 0.92, visor: 0xff4050, body: 0x30363c },
};

const E_GEO = {
  leg: new THREE.BoxGeometry(0.18, 0.6, 0.22).translate(0, -0.3, 0),
  pelvis: new THREE.BoxGeometry(0.44, 0.22, 0.28),
  torso: new THREE.BoxGeometry(0.54, 0.62, 0.32),
  chest: new THREE.BoxGeometry(0.6, 0.26, 0.36),
  shoulder: new THREE.BoxGeometry(0.22, 0.2, 0.28),
  arm: new THREE.BoxGeometry(0.15, 0.56, 0.17).translate(0, -0.24, 0),
  head: new THREE.BoxGeometry(0.3, 0.3, 0.34),
  visor: new THREE.BoxGeometry(0.24, 0.07, 0.02),
  pack: new THREE.BoxGeometry(0.34, 0.42, 0.16),
  gun: new THREE.BoxGeometry(0.08, 0.11, 0.52),
  gunTip: new THREE.BoxGeometry(0.03, 0.03, 0.1),
};

const enemies = [];
const enemyHitMeshes = [];
let kills = 0, score = 0;

class Enemy {
  constructor(type, pos) {
    const T = ETYPES[type];
    this.type = type; this.T = T;
    this.hp = T.hp * (1 + (wave - 1) * 0.06);
    this.maxHp = this.hp;
    this.speed = rand(T.speed[0], T.speed[1]) * (1 + Math.min(0.3, (wave - 1) * 0.02));
    this.range = rand(T.range[0], T.range[1]);
    this.fireCdBase = rand(T.fireCd[0], T.fireCd[1]);
    this.cd = rand(0.6, 1.6);
    this.burstLeft = 0; this.burstT = 0;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1; this.strafeT = rand(1, 2.5);
    this.dead = false; this.deadT = 0;
    this.phase = rand(0, TAU);
    this.pop = 0;
    this.flashT = 0;

    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: T.body, map: enemyTex, roughness: 0.5, metalness: 0.6 });
    this.bodyMat = bodyMat;
    this.baseEmissive = new THREE.Color(0x000000);

    const legL = new THREE.Mesh(E_GEO.leg, bodyMat); legL.position.set(-0.14, 0.62, 0);
    const legR = new THREE.Mesh(E_GEO.leg, bodyMat); legR.position.set(0.14, 0.62, 0);
    const pelvis = new THREE.Mesh(E_GEO.pelvis, bodyMat); pelvis.position.y = 0.74;
    const torso = new THREE.Mesh(E_GEO.torso, bodyMat); torso.position.y = 1.16;
    const chest = new THREE.Mesh(E_GEO.chest, bodyMat); chest.position.y = 1.3;
    const shL = new THREE.Mesh(E_GEO.shoulder, bodyMat); shL.position.set(-0.4, 1.46, 0);
    const shR = new THREE.Mesh(E_GEO.shoulder, bodyMat); shR.position.set(0.4, 1.46, 0);
    const armL = new THREE.Mesh(E_GEO.arm, bodyMat); armL.position.set(-0.42, 1.42, 0);
    const armR = new THREE.Mesh(E_GEO.arm, bodyMat); armR.position.set(0.42, 1.42, 0);
    const head = new THREE.Mesh(E_GEO.head, bodyMat); head.position.y = 1.76;
    const visor = new THREE.Mesh(E_GEO.visor, new THREE.MeshBasicMaterial({ color: T.visor }));
    visor.position.set(0, 1.78, 0.18);
    const pack = new THREE.Mesh(E_GEO.pack, bodyMat); pack.position.set(0, 1.22, -0.24);
    // type accents
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.34), new THREE.MeshBasicMaterial({ color: T.visor }));
    trim.position.set(0, 1.0, 0);
    const extras = [trim];
    if (type === 'bulwark') {
      const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.36, 0.42), bodyMat);
      chestPlate.position.set(0, 1.3, 0);
      const kneeL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.26), bodyMat);
      kneeL.position.set(-0.14, 0.34, 0.02);
      const kneeR = kneeL.clone(); kneeR.position.x = 0.14;
      extras.push(chestPlate, kneeL, kneeR);
    } else if (type === 'stalker') {
      for (const s of [-1, 1]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.16), bodyMat);
        fin.position.set(0.16 * s, 1.35, -0.26); fin.rotation.x = 0.55; fin.rotation.z = -0.2 * s;
        extras.push(fin);
      }
    }
    const gun = new THREE.Mesh(E_GEO.gun, new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.4, metalness: 0.8 }));
    gun.position.set(0, -0.48, 0.2);
    const tip = new THREE.Mesh(E_GEO.gunTip, new THREE.MeshBasicMaterial({ color: 0xffa040 }));
    tip.position.set(0, -0.48, 0.48);

    armR.add(gun, tip);
    armR.rotation.x = -1.25;
    g.add(legL, legR, pelvis, torso, chest, shL, shR, armL, armR, head, visor, pack, ...extras);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });

    this.group = g;
    this.legL = legL; this.legR = legR; this.armL = armL; this.armR = armR;
    this.muzzle = tip;

    // hit registration
    const register = (m, isHead) => { m.userData.enemy = this; m.userData.head = isHead; enemyHitMeshes.push(m); };
    register(torso, false); register(chest, false); register(head, true);
    register(legL, false); register(legR, false); register(armL, false); register(armR, false);
    this.hitMeshes = [torso, chest, head, legL, legR, armL, armR];

    g.position.copy(pos);
    g.scale.setScalar(0.01);
    scene.add(g);
    enemies.push(this);
  }

  hit(dmg, point, isHead) {
    if (this.dead) return;
    this.hp -= dmg;
    this.flashT = 0.07;
    showDamageNumber(String(Math.round(dmg)), point, isHead);
    burstSparks(point, isHead ? 10 : 6, { color: isHead ? 0xff6040 : 0xffc060, spMin: 2, spMax: 8 });
    if (this.hp <= 0) this.die(isHead);
  }

  die(isHead) {
    this.dead = true; this.deadT = 0;
    kills++;
    const pts = Math.round(this.T.pts * (1 + 0.05 * (wave - 1)) + (isHead ? 50 : 0));
    score += pts;
    showPopup('+' + pts + (isHead ? ' HEADSHOT' : ''), this.group.position);
    addKillFeed(this.type.toUpperCase() + ' ELIMINATED  +' + pts);
    // removal from hit targets
    for (const m of this.hitMeshes) {
      const i = enemyHitMeshes.indexOf(m);
      if (i >= 0) enemyHitMeshes.splice(i, 1);
    }
    const core = _v1.copy(this.group.position); core.y += 1.1;
    const corePan = audioPan(core);
    burstSparks(core, 26, { color: 0xffa040, spMin: 3, spMax: 13 });
    spawnSmoke(core, 6, 1.2);
    boomLight(core);
    AudioSys.explode(corePan);
    addShake(0.3);
    if (Math.random() < 0.28) spawnPickup(this.group.position);
  }

  update(dt) {
    const g = this.group;
    if (this.dead) {
      this.deadT += dt;
      if (this.deadT < 0.4) g.rotation.x = lerp(g.rotation.x, -Math.PI / 2, damp(9, dt));
      else if (this.deadT > 1.1) g.position.y -= dt * 0.8;
      if (this.deadT > 2.1) {
        scene.remove(g);
        const i = enemies.indexOf(this);
        if (i >= 0) enemies.splice(i, 1);
      }
      return;
    }
    // spawn pop-in
    if (this.pop < 1) {
      this.pop = Math.min(1, this.pop + dt * 3.4);
      g.scale.setScalar(this.T.scale * (0.2 + 0.8 * this.pop));
    }
    // hit flash
    if (this.flashT > 0) {
      this.flashT -= dt;
      this.bodyMat.emissive.setHex(0xffffff);
      this.bodyMat.emissiveIntensity = 0.45;
    } else {
      this.bodyMat.emissive.setHex(0x000000);
    }

    const toP = _v1.set(player.pos.x - g.position.x, 0, player.pos.z - g.position.z);
    const dist = toP.length();
    if (dist > 0.001) toP.divideScalar(dist);

    // steering
    const move = _v2.set(0, 0, 0);
    if (dist > this.range + 2.5) move.copy(toP);
    else if (dist < this.range - 2.5) move.copy(toP).multiplyScalar(-1);
    else {
      this.strafeT -= dt;
      if (this.strafeT <= 0) { this.strafeT = rand(1.2, 2.6); this.strafeDir *= -1; }
      move.set(-toP.z, 0, toP.x).multiplyScalar(this.strafeDir * 0.75);
    }
    // obstacle probe
    if (move.lengthSq() > 0.001) {
      const px = g.position.x + move.x * 1.4, pz = g.position.z + move.z * 1.4;
      if (pointBlocked(px, pz, 0.55)) {
        const a1 = move.clone().applyAxisAngle(UP, 1.15);
        const a2 = move.clone().applyAxisAngle(UP, -1.15);
        if (!pointBlocked(g.position.x + a1.x * 1.4, g.position.z + a1.z * 1.4, 0.55)) move.copy(a1);
        else if (!pointBlocked(g.position.x + a2.x * 1.4, g.position.z + a2.z * 1.4, 0.55)) move.copy(a2);
        else move.multiplyScalar(-0.4);
      }
    }
    // separation
    for (const o of enemies) {
      if (o === this || o.dead) continue;
      const dx = g.position.x - o.group.position.x, dz = g.position.z - o.group.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 2.1 && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        move.x += (dx / d) * 0.6; move.z += (dz / d) * 0.6;
      }
    }
    if (move.lengthSq() > 1) move.normalize();
    const res = moveActor(g.position, move.x * this.speed * dt, move.z * this.speed * dt, 0.5);
    const moving = res.x || res.z ? false : move.lengthSq() > 0.001;

    // facing
    const targetYaw = Math.atan2(toP.x, toP.z);
    g.rotation.y = lerpAngle(g.rotation.y, targetYaw, damp(7, dt));

    // walk anim
    this.phase += dt * this.speed * 2.1 * (moving ? 1 : 0.15);
    const sw = Math.sin(this.phase) * (moving ? 0.55 : 0.06);
    this.legL.rotation.x = sw;
    this.legR.rotation.x = -sw;
    this.armL.rotation.x = -sw * 0.7;

    // shooting
    this.cd -= dt;
    if (this.burstLeft > 0) {
      this.burstT -= dt;
      if (this.burstT <= 0) { this.fireOnce(g); this.burstLeft--; this.burstT = 0.13; }
    } else if (this.cd <= 0 && dist < 36 && !DEMO_INVINCIBLE_CHECK()) {
      this.fireOnce(g);
      this.cd = this.fireCdBase * rand(0.85, 1.15);
      if (this.T.burst > 1) { this.burstLeft = this.T.burst - 1; this.burstT = 0.15; }
    }
    // aim arm recoil
    const aim = -1.25 + Math.sin(this.phase * 0.5) * 0.02;
    this.armR.rotation.x = lerp(this.armR.rotation.x, aim, damp(6, dt));
  }

  fireOnce(g) {
    this.muzzle.getWorldPosition(_v1);
    _v2.set(player.pos.x, player.pos.y + 1.25, player.pos.z).sub(_v1);
    const dist = _v2.length();
    _v2.normalize();
    // spread
    _v2.x += rand(-0.03, 0.03); _v2.y += rand(-0.02, 0.02); _v2.z += rand(-0.03, 0.03);
    _v2.normalize();
    spawnBullet(_v1, _v2, 26, this.T.dmg, this.group.position.clone());
    AudioSys.eshot(0.5, dist, audioPan(this.group.position));
    burstSparks(_v1, 2, { color: 0xffa040, spMin: 1, spMax: 4 });
    // enemy muzzle glow
    const s = sparkPool[sparkIdx = (sparkIdx + 1) % sparkPool.length];
    s.spr.visible = true; s.spr.position.copy(_v1);
    s.spr.material.color.setHex(0xffb060); s.spr.material.opacity = 1;
    s.vel.set(0, 0, 0); s.maxLife = s.life = 0.05; s.grav = 0; s.s0 = 0.3; s.s1 = 0.1;
    s.spr.scale.setScalar(0.3);
  }
}
function DEMO_INVINCIBLE_CHECK() { return DEMO; }

/* ---------- pickups ---------- */
const pickups = [];
function spawnPickup(pos) {
  const type = Math.random() < 0.5 ? 'health' : 'ammo';
  const color = type === 'health' ? 0x37e08e : 0xffc24a;
  const geo = type === 'health' ? new THREE.IcosahedronGeometry(0.32, 0) : new THREE.BoxGeometry(0.42, 0.3, 0.42);
  const mat = new THREE.MeshStandardMaterial({ color: 0x111418, emissive: color, emissiveIntensity: 1.6, roughness: 0.4, metalness: 0.3 });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos.x, 0.8, pos.z);
  m.castShadow = true;
  scene.add(m);
  pickups.push({ mesh: m, type, t: 22 });
}
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.t -= dt;
    p.mesh.rotation.y += dt * 2.2;
    p.mesh.position.y = 0.8 + Math.sin(p.t * 3) * 0.12;
    if (p.t < 4) p.mesh.visible = Math.sin(p.t * 14) > -0.3;
    const dx = p.mesh.position.x - player.pos.x, dz = p.mesh.position.z - player.pos.z;
    if (dx * dx + dz * dz < 1.4 && Math.abs(p.mesh.position.y - (player.pos.y + 1)) < 1.6) {
      if (p.type === 'health') player.hp = Math.min(100, player.hp + 30);
      AudioSys.pickup();
      showPopup(p.type === 'health' ? '+30 HP' : 'AMMO', p.mesh.position);
      scene.remove(p.mesh);
      pickups.splice(i, 1);
      continue;
    }
    if (p.t <= 0) { scene.remove(p.mesh); pickups.splice(i, 1); }
  }
}

/* ============================================================
   WAVES
   ============================================================ */
let wave = 0, spawnQueue = [], spawnT = 0, interT = 0, phase = 'inter';
let waveStartTime = 0, gameStartTime = 0;

function buildWaveQueue(n) {
  const q = [];
  const total = Math.min(24, 4 + n * 2);
  const heavies = n >= 2 ? Math.min(5, Math.floor(n / 2)) : 0;
  const stalkers = n >= 3 ? Math.min(6, n - 2) : 0;
  for (let i = 0; i < total - heavies - stalkers; i++) q.push('sentry');
  for (let i = 0; i < heavies; i++) q.push('bulwark');
  for (let i = 0; i < stalkers; i++) q.push('stalker');
  // shuffle
  for (let i = q.length - 1; i > 0; i--) {
    const j = randi(0, i);
    [q[i], q[j]] = [q[j], q[i]];
  }
  return q;
}

function spawnEdgePos() {
  for (let tries = 0; tries < 12; tries++) {
    const ang = rand(0, TAU), r = rand(47, 55);
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
    const dx = x - player.pos.x, dz = z - player.pos.z;
    if (dx * dx + dz * dz > 24 * 24 && !pointBlocked(x, z, 0.8)) return new THREE.Vector3(x, 0, z);
  }
  return new THREE.Vector3(rand(-50, 50), 0, rand(-50, 50));
}

function startIntermission(n) {
  wave = n;
  phase = 'inter';
  interT = n === 1 ? 2.6 : 4.2;
  spawnQueue = buildWaveQueue(n);
  DOM.interTitle.textContent = 'WAVE ' + n;
  DOM.interSub.textContent = n === 1 ? 'HOSTILES INBOUND' : 'NEXT ASSAULT IN ' + Math.ceil(interT);
  DOM.inter.classList.remove('hidden');
  AudioSys.waveHorn();
}

function updateWaves(dt) {
  if (phase === 'inter') {
    interT -= dt;
    DOM.interSub.textContent = 'NEXT ASSAULT IN ' + Math.max(1, Math.ceil(interT));
    if (interT <= 0) {
      phase = 'active';
      spawnT = 0.4;
      DOM.inter.classList.add('hidden');
    }
  } else {
    if (spawnQueue.length > 0) {
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = rand(0.5, 1.1);
        const type = spawnQueue.shift();
        new Enemy(type, spawnEdgePos());
      }
    } else if (enemies.filter(e => !e.dead).length === 0) {
      score += wave * 50;
      startIntermission(wave + 1);
    }
  }
}

/* ============================================================
   COMBAT
   ============================================================ */
const raycaster = new THREE.Raycaster();
raycaster.far = 170;
const CENTER = new THREE.Vector2(0, 0);
let shake = 0;
function addShake(a) { shake = Math.min(1.2, shake + a); }

function currentSpreadDeg() {
  const speed = Math.hypot(player.vel.x, player.vel.z);
  let s = lerp(CFG.hipSpread, CFG.adsSpread, adsT);
  s += speed * CFG.moveSpread;
  if (!player.grounded) s += 0.9;
  return s;
}

function startReload() {
  if (reloading || mag === CFG.magSize || state !== 'playing') return;
  reloading = true; reloadT = CFG.reloadTime;
  AudioSys.reloadStart();
  setTimeout(() => { if (reloading) AudioSys.reloadMid(); }, 850);
}

function fire() {
  if (reloading) return;
  if (mag <= 0) { AudioSys.dry(); startReload(); return; }
  mag--; shotsFired++;
  cooldown = CFG.fireInterval;

  scene.updateMatrixWorld(); // ensure fresh matrices (also during headless warmup)
  const origin = _v1.setFromMatrixPosition(camera.matrixWorld).clone();
  // spread direction
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const spreadRad = currentSpreadDeg() * Math.PI / 180 * (adsT > 0.5 ? 1 : 1);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const a = rand(0, TAU), r = Math.sqrt(Math.random()) * spreadRad;
  dir.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();

  raycaster.set(origin, dir);

  // muzzle fx
  muzzleTip.getWorldPosition(_v2);
  flashSpr.position.copy(_v2);
  flashSpr.material.rotation = rand(0, TAU);
  flashSpr.scale.setScalar(rand(0.4, 0.62));
  flashSpr.material.opacity = 1;
  flashLight.position.copy(_v2);
  flashLight.intensity = 5;
  flashT = 0.05;
  spawnSmoke(_v2, 1, 0.25, 0.32); // muzzle puff
  ejectCasing();
  AudioSys.shot();

  // recoil + shake
  recoil = Math.min(1.6, recoil + 0.55);
  player.kickPitch += 0.0048;
  addShake(0.06);

  // 1) enemies
  let didHit = false;
  const hitsE = raycaster.intersectObjects(enemyHitMeshes, false);
  if (hitsE.length > 0) {
    const h = hitsE[0];
    const enemy = h.object.userData.enemy;
    if (enemy && !enemy.dead) {
      const dmg = CFG.dmgBody * (h.object.userData.head ? CFG.dmgHead : 1);
      enemy.hit(dmg, h.point, !!h.object.userData.head);
      AudioSys.hit(!!h.object.userData.head);
      showHitmarker(!!h.object.userData.head);
      shotsHit++; didHit = true;
      spawnTracer(_v2, h.point);
    } else {
      spawnTracer(_v2, h.point);
    }
  }
  // 2) barrels
  if (!didHit) {
    const barrelMeshes = [];
    for (const b of barrels) if (!b.exploded) b.mesh.traverse(o => { if (o.isMesh) barrelMeshes.push(o); });
    const hitsB = raycaster.intersectObjects(barrelMeshes, false);
    if (hitsB.length > 0) {
      const h = hitsB[0];
      const b = h.object.userData.barrel;
      burstSparks(h.point, 8, { color: 0x9fffb0 });
      spawnTracer(_v2, h.point);
      b.hp -= CFG.dmgBody;
      didHit = true; shotsHit++;
      if (b.hp <= 0) explodeBarrel(b);
    }
  }
  // 3) world
  if (!didHit) {
    const hitsW = raycaster.intersectObjects(envGroup.children, true);
    if (hitsW.length > 0) {
      const h = hitsW[0];
      spawnTracer(_v2, h.point);
      if (h.face) {
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
        spawnDecal(h.point, n);
        burstSparks(h.point, 5, { color: 0xcfd6e0, spMin: 1.5, spMax: 6 });
      }
    } else {
      spawnTracer(_v2, _v3.copy(origin).addScaledVector(dir, 140));
    }
  }
}

function explodeBarrel(b) {
  if (b.exploded) return;
  b.exploded = true;
  const i = colliders.indexOf(b.collider);
  if (i >= 0) colliders.splice(i, 1);
  scene.remove(b.mesh);
  const p = b.pos.clone(); p.y = 0.8;
  burstSparks(p, 34, { color: 0xffa040, spMin: 4, spMax: 16 });
  burstSparks(p, 14, { color: 0x54ff7a, spMin: 2, spMax: 10 });
  spawnSmoke(p, 9, 1.6);
  boomLight(p);
  AudioSys.explode(audioPan(p));
  const pd = p.distanceTo(player.pos);
  addShake(clamp(1.4 - pd / 14, 0.15, 1.1));
  // damage enemies
  for (const e of enemies) {
    if (e.dead) continue;
    const d = e.group.position.distanceTo(p);
    if (d < 6) e.hit(85 * (1 - d / 6.5), p, false);
  }
  // damage player
  if (pd < 5 && !DEMO) damagePlayer(38 * (1 - pd / 5.5));
  // chain
  for (const o of barrels) {
    if (!o.exploded && o.pos.distanceTo(p) < 4.5) {
      const delay = rand(0.05, 0.18);
      setTimeout(() => explodeBarrel(o), delay * 1000);
    }
  }
}

let dmgFlashV = 0;
function damagePlayer(d, srcPos) {
  if (DEMO || state !== 'playing') return;
  player.hp -= d;
  player.lastHitT = 0;
  dmgFlashV = 0.55;
  addShake(0.3);
  AudioSys.hurt();
  showDmgDir(srcPos);
  if (player.hp <= 0) { player.hp = 0; gameOver(); }
}

/* ============================================================
   HUD
   ============================================================ */
let hitmarkerTimer = 0;
function showHitmarker(head) {
  DOM.hitmarker.classList.remove('show', 'head');
  void DOM.hitmarker.offsetWidth; // restart animation
  DOM.hitmarker.classList.add('show');
  if (head) DOM.hitmarker.classList.add('head');
  clearTimeout(hitmarkerTimer);
  hitmarkerTimer = setTimeout(() => DOM.hitmarker.classList.remove('show'), 110);
}

const popupPool = [];
function showPopup(text, worldPos) {
  let el = popupPool.find(p => !p.busy);
  if (!el) {
    if (popupPool.length > 8) return;
    el = { el: document.createElement('div'), busy: false };
    el.el.className = 'popup';
    DOM.popups.appendChild(el.el);
    popupPool.push(el);
  }
  // project world pos to screen
  _v1.copy(worldPos); _v1.y += 1.4;
  _v1.project(camera);
  const x = (_v1.x * 0.5 + 0.5) * innerWidth;
  const y = (-_v1.y * 0.5 + 0.5) * innerHeight;
  el.el.style.left = x + 'px';
  el.el.style.top = y + 'px';
  el.el.textContent = text;
  el.el.style.animation = 'none';
  void el.el.offsetWidth;
  el.el.style.animation = '';
  el.busy = true;
  setTimeout(() => { el.busy = false; }, 900);
}

/* ---------- combat feedback: enemy bars / dmg numbers / kill feed / dmg dirs ---------- */
const ebarPool = [];
for (let i = 0; i < 16; i++) {
  const el = document.createElement('div');
  el.className = 'ebar';
  el.innerHTML = '<i></i>';
  el.style.display = 'none';
  DOM.ebars.appendChild(el);
  ebarPool.push({ el, fill: el.firstChild });
}
const _fwd = new THREE.Vector3();
const occRay = new THREE.Raycaster();
function lineOfSight(from, to) {
  _v2.copy(to).sub(from);
  const dist = _v2.length();
  if (dist < 0.001) return true;
  occRay.set(from, _v2.divideScalar(dist));
  occRay.far = dist - 0.25;
  return occRay.intersectObjects(occluders, false).length === 0;
}
function updateEnemyBars() {
  camera.getWorldDirection(_fwd);
  let used = 0;
  for (const e of enemies) {
    if (e.dead) continue;
    const gp = e.group.position;
    if (gp.distanceTo(camera.position) > 55) continue;
    _v2.copy(gp).sub(camera.position);
    if (_v2.dot(_fwd) < 0.2) continue;
    _v3.copy(gp); _v3.y += 2.2 * e.T.scale;
    if (!lineOfSight(camera.position, _v3)) continue;
    _v1.copy(gp); _v1.y += 2.2 * e.T.scale;
    _v1.project(camera);
    if (Math.abs(_v1.x) > 1.05 || Math.abs(_v1.y) > 1.05) continue;
    const b = ebarPool[used++ % ebarPool.length];
    b.el.style.display = 'block';
    b.el.style.left = ((_v1.x * 0.5 + 0.5) * innerWidth) + 'px';
    b.el.style.top = ((-_v1.y * 0.5 + 0.5) * innerHeight) + 'px';
    b.fill.style.width = clamp(e.hp / e.maxHp, 0, 1) * 100 + '%';
  }
  for (let i = used; i < ebarPool.length; i++) ebarPool[i].el.style.display = 'none';
}

const dmgPool = [];
for (let i = 0; i < 12; i++) {
  const el = document.createElement('div');
  el.className = 'dmgnum';
  el.style.display = 'none';
  DOM.dmgnums.appendChild(el);
  dmgPool.push(el);
}
let dmgIdx = 0;
function showDamageNumber(text, worldPos, crit) {
  _v1.copy(worldPos); _v1.project(camera);
  if (_v1.z > 1) return;
  const el = dmgPool[dmgIdx = (dmgIdx + 1) % dmgPool.length];
  el.style.display = 'block';
  el.style.left = ((_v1.x * 0.5 + 0.5) * innerWidth) + 'px';
  el.style.top = ((-_v1.y * 0.5 + 0.5) * innerHeight) + 'px';
  el.textContent = text;
  el.className = 'dmgnum' + (crit ? ' crit' : '');
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
}

function addKillFeed(text) {
  const el = document.createElement('div');
  el.className = 'kf';
  el.textContent = text;
  DOM.killfeed.appendChild(el);
  setTimeout(() => el.remove(), 3000);
  while (DOM.killfeed.children.length > 4) DOM.killfeed.firstChild.remove();
}

const dirPool = [];
for (let i = 0; i < 4; i++) {
  const el = document.createElement('div');
  el.className = 'dmgdir';
  DOM.dmgdirs.appendChild(el);
  dirPool.push(el);
}
let dirIdx = 0;
function showDmgDir(srcPos) {
  if (!srcPos) return;
  const a = Math.atan2(srcPos.x - player.pos.x, srcPos.z - player.pos.z);
  const rel = (player.yaw + Math.PI) - a;
  const el = dirPool[dirIdx = (dirIdx + 1) % dirPool.length];
  el.style.transform = 'rotate(' + rel + 'rad)';
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

function drawMinimap() {
  const c = mmCtx, S = 168, R = S / 2 - 6;
  c.clearRect(0, 0, S, S);
  const scale = R / CFG.arenaHalf;
  c.save();
  c.translate(S / 2, S / 2);
  // bounds
  c.strokeStyle = 'rgba(87,199,255,.4)';
  c.lineWidth = 1;
  c.strokeRect(-CFG.arenaHalf * scale, -CFG.arenaHalf * scale, CFG.arenaHalf * 2 * scale, CFG.arenaHalf * 2 * scale);
  // grid dots
  c.fillStyle = 'rgba(87,199,255,.12)';
  for (let gx = -40; gx <= 40; gx += 20) for (let gz = -40; gz <= 40; gz += 20) c.fillRect(gx * scale - 1, gz * scale - 1, 2, 2);
  // pickups
  c.fillStyle = '#37e08e';
  for (const p of pickups) c.fillRect(p.mesh.position.x * scale - 2, p.mesh.position.z * scale - 2, 4, 4);
  // enemies
  for (const e of enemies) {
    if (e.dead) continue;
    c.fillStyle = e.type === 'bulwark' ? '#ff9a30' : e.type === 'stalker' ? '#ff4050' : '#ff5a5a';
    c.beginPath();
    c.arc(e.group.position.x * scale, e.group.position.z * scale, e.type === 'bulwark' ? 3.4 : 2.4, 0, TAU);
    c.fill();
  }
  // player (centered, rotated)
  c.save();
  c.rotate(-player.yaw);
  c.fillStyle = '#eaf6ff';
  c.beginPath();
  c.moveTo(0, -6); c.lineTo(4.4, 5); c.lineTo(0, 2.6); c.lineTo(-4.4, 5);
  c.closePath(); c.fill();
  c.restore();
  // view cone
  c.fillStyle = 'rgba(234,246,255,.07)';
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, 34, -Math.PI / 2 - 0.5 - player.yaw, -Math.PI / 2 + 0.5 - player.yaw);
  c.closePath(); c.fill();
  c.restore();
}

function updateHUD() {
  DOM.waveNum.textContent = wave;
  DOM.scoreNum.textContent = score;
  DOM.killsNum.textContent = kills;
  DOM.accNum.textContent = shotsFired ? Math.round(100 * shotsHit / shotsFired) : 0;
  DOM.fpsNum.textContent = Math.round(QUAL.fps);
  const hpPct = clamp(player.hp, 0, 100);
  DOM.healthFill.style.width = hpPct + '%';
  DOM.healthFill.style.background = hpPct > 55 ? 'linear-gradient(90deg,#37e08e,#7ef2b0)' : hpPct > 25 ? 'linear-gradient(90deg,#e0b237,#f2d97e)' : 'linear-gradient(90deg,#e04537,#f28e7e)';
  DOM.healthNum.textContent = Math.ceil(hpPct);
  DOM.ammoMag.textContent = mag;
  DOM.ammoMag.classList.toggle('low', mag <= 8);
  document.body.classList.toggle('lowhp', hpPct < 35 && state === 'playing');
  DOM.crosshair.style.setProperty('--gap', (8 + currentSpreadDeg() * 22) + 'px');
  DOM.dmgflash.style.opacity = dmgFlashV;
}

/* ============================================================
   GAME FLOW
   ============================================================ */
function resetGame() {
  for (const e of enemies) scene.remove(e.group);
  enemies.length = 0;
  enemyHitMeshes.length = 0;
  for (const b of bulletPool) { b.mesh.visible = false; b.life = 0; }
  for (const p of pickups) scene.remove(p.mesh);
  pickups.length = 0;
  player.pos.set(0, 0, 28);
  player.vel.set(0, 0, 0);
  player.yaw = 0; player.pitch = 0;
  player.hp = 100; player.kickPitch = 0; player.lastHitT = 99;
  mag = CFG.magSize; reloading = false; recoil = 0; cooldown = 0;
  shotsFired = 0; shotsHit = 0; kills = 0; score = 0;
  shake = 0; dmgFlashV = 0;
  gameStartTime = performance.now();
}

function startGame() {
  AudioSys.init();
  DOM.menu.classList.add('hidden');
  DOM.overScr.classList.add('hidden');
  DOM.hud.classList.remove('hidden');
  resetGame();
  // rebuild barrels that exploded? reload page instead — barrels persist across restart only via reload; simple: full reset via location.reload for REDEPLOY button. Here just start wave 1.
  startIntermission(1);
  state = 'playing';
  if (!DEMO) requestLock();
}

function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  DOM.pauseScr.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
}
function resumeGame() {
  if (state !== 'paused') return;
  state = 'playing';
  DOM.pauseScr.classList.add('hidden');
  if (!DEMO) requestLock();
}
function gameOver() {
  state = 'over';
  if (document.pointerLockElement) document.exitPointerLock();
  const t = ((performance.now() - gameStartTime) / 1000);
  const best = Math.max(loadBest(), score);
  saveBest(best);
  DOM.finalStats.innerHTML =
    `<span>SCORE</span><b>${score}</b>` +
    `<span>BEST SCORE</span><b>${best}</b>` +
    `<span>WAVE REACHED</span><b>${wave}</b>` +
    `<span>KILLS</span><b>${kills}</b>` +
    `<span>ACCURACY</span><b>${shotsFired ? Math.round(100 * shotsHit / shotsFired) : 0}%</b>` +
    `<span>TIME SURVIVED</span><b>${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}</b>`;
  DOM.overScr.classList.remove('hidden');
}

DOM.startBtn.addEventListener('click', startGame);
DOM.restartBtn.addEventListener('click', () => location.reload());
DOM.pauseScr.addEventListener('click', resumeGame);
DOM.overScr.addEventListener('click', e => { if (e.target === DOM.overScr) location.reload(); });

/* ============================================================
   MAIN LOOP
   ============================================================ */
function stepPlaying(dt) {
  if (DEMO) {
    // scripted demo: drift + auto-aim + fire, no pointer lock needed
    const t = performance.now() / 1000;
    player.pos.x = Math.sin(t * 0.11) * 6;
    player.pos.z = 20 + Math.cos(t * 0.13) * 6;
    let best = null, bd = 70 * 70;
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.group.position.x - camera.position.x, dz = e.group.position.z - camera.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bd) { bd = d2; best = e; }
    }
    if (best) {
      _v1.set(best.group.position.x, best.group.position.y + 1.3, best.group.position.z);
      const m = new THREE.Matrix4().lookAt(camera.position, _v1, UP);
      const q = new THREE.Quaternion().setFromRotationMatrix(m);
      const eul = new THREE.Euler().setFromQuaternion(q, 'YXZ');
      player.yaw = eul.y; player.pitch = clamp(eul.x, -1.4, 1.4);
    }
    mouseDown = !!(best && cooldown <= 0 && !reloading);
    if (mag <= 0 && !reloading) startReload();
    // periodic feedback re-triggers so headless captures catch mid-animation
    if (window.__warmed && window.__frames % 45 === 0) {
      showDmgDir(new THREE.Vector3(player.pos.x + 8, 1, player.pos.z - 6));
      showDamageNumber('24', new THREE.Vector3(player.pos.x - 2, 1.8, player.pos.z - 8), false);
    }
  }
  updatePlayer(dt);
  for (let i = enemies.length - 1; i >= 0; i--) enemies[i].update(dt);
  updateWaves(dt);
  updatePickups(dt);
  updateWorldFx(dt);
  updateHUD();
  updateEnemyBars();
  drawMinimap();
}

const clock = new THREE.Clock();
let menuT = 0;

function updatePlayer(dt) {
  // ADS
  adsT = lerp(adsT, adsHeld && !reloading ? 1 : 0, damp(12, dt));

  // movement
  const fwd = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0);
  const strafe = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0);
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  const wish = _v1.set(-sin * fwd + cos * strafe, 0, -cos * fwd - sin * strafe);
  if (wish.lengthSq() > 0) wish.normalize();
  const sprinting = (keys['ShiftLeft'] || keys['ShiftRight']) && fwd > 0 && adsT < 0.4;
  const targetSpeed = sprinting ? CFG.sprintSpeed : lerp(CFG.walkSpeed, CFG.adsSpeed, adsT);
  const k = damp(CFG.accel, dt);
  player.vel.x = lerp(player.vel.x, wish.x * targetSpeed, k);
  player.vel.z = lerp(player.vel.z, wish.z * targetSpeed, k);

  // jump / gravity
  if (keys['Space'] && player.grounded) { player.vel.y = CFG.jumpVel; player.grounded = false; }
  player.vel.y -= CFG.gravity * dt;
  player.pos.y += player.vel.y * dt;
  if (player.pos.y <= 0) { player.pos.y = 0; player.vel.y = 0; player.grounded = true; }

  const res = moveActor(player.pos, player.vel.x * dt, player.vel.z * dt, 0.45);
  if (res.x) player.vel.x = 0;
  if (res.z) player.vel.z = 0;

  // head bob
  const hSpeed = Math.hypot(player.vel.x, player.vel.z);
  player.bobT += dt * hSpeed * 1.5;
  if (player.grounded && hSpeed > 1.6) {
    player.stepAcc = (player.stepAcc || 0) + hSpeed * dt;
    if (player.stepAcc > 2.4) { player.stepAcc = 0; window.__steps = (window.__steps || 0) + 1; AudioSys.step(); }
  } else player.stepAcc = 0;
  const bobY = Math.sin(player.bobT * 2) * 0.03 * clamp(hSpeed / CFG.walkSpeed, 0, 1.4) * (1 - adsT * 0.85) * (player.grounded ? 1 : 0.2);
  const bobX = Math.cos(player.bobT) * 0.012 * clamp(hSpeed / CFG.walkSpeed, 0, 1.4) * (1 - adsT * 0.85);

  // regen
  player.lastHitT += dt;
  if (player.lastHitT > 4 && player.hp < 100) player.hp = Math.min(100, player.hp + 11 * dt);

  // camera
  player.kickPitch = lerp(player.kickPitch, 0, damp(10, dt));
  shake *= Math.exp(-6.5 * dt);
  const shX = (Math.random() - 0.5) * shake * 0.05;
  const shY = (Math.random() - 0.5) * shake * 0.05;
  player.rollLean = lerp(player.rollLean, -strafe * 0.014 - swayX * 0.6, damp(8, dt));

  camera.position.set(player.pos.x + bobX, player.pos.y + CFG.eyeHeight + bobY, player.pos.z);
  camera.rotation.set(
    clamp(player.pitch + player.kickPitch + shY, -1.55, 1.55),
    player.yaw + shX,
    player.rollLean
  );

  // FOV
  const targetFov = lerp(lerp(CFG.fovHip, CFG.fovAds, adsT), CFG.fovSprint, sprinting ? clamp((hSpeed - 6) / 3, 0, 1) : 0);
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = lerp(camera.fov, targetFov, damp(9, dt));
    camera.updateProjectionMatrix();
  }

  // gun transform
  recoil = lerp(recoil, 0, damp(13, dt));
  const gx = lerp(GUN_HIP.x, GUN_ADS.x, adsT) + swayX * 0.5 + Math.cos(player.bobT) * 0.008 * (1 - adsT);
  const gy = lerp(GUN_HIP.y, GUN_ADS.y, adsT) + swayY * 0.5 + Math.sin(player.bobT * 2) * 0.011 * (1 - adsT);
  const gz = lerp(GUN_HIP.z, GUN_ADS.z, adsT) + recoil * 0.085;
  gunGroup.position.set(gx, gy, gz);
  gunGroup.rotation.set(recoil * 0.16 + swayY * 0.7, swayX * 1.2 - 0.02 * (1 - adsT), recoil * 0.04);

  // reload
  if (reloading) {
    reloadT -= dt;
    // dip animation
    const t = 1 - reloadT / CFG.reloadTime;
    gunGroup.rotation.x += Math.sin(t * Math.PI) * 0.5;
    gunGroup.position.y -= Math.sin(t * Math.PI) * 0.09;
    if (reloadT <= 0) { reloading = false; mag = CFG.magSize; }
  }

  // firing
  cooldown -= dt;
  if (mouseDown && cooldown <= 0) fire();
}

function updateWorldFx(dt) {
  // tracers
  for (const t of tracerPool) {
    if (t.life <= 0) continue;
    t.life -= dt;
    t.mesh.material.opacity = clamp(t.life / 0.06, 0, 1) * 0.9;
    if (t.life <= 0) t.mesh.visible = false;
  }
  // casings
  for (const c of casingPool) {
    if (c.life <= 0) continue;
    c.life -= dt;
    if (c.life <= 0) { c.mesh.visible = false; continue; }
    c.vel.y -= 16 * dt;
    c.mesh.position.addScaledVector(c.vel, dt);
    c.mesh.rotation.x += c.spin.x * dt;
    c.mesh.rotation.y += c.spin.y * dt;
    c.mesh.rotation.z += c.spin.z * dt;
    if (c.mesh.position.y < 0.02) {
      c.mesh.position.y = 0.02;
      c.vel.y *= -0.35; c.vel.x *= 0.6; c.vel.z *= 0.6;
      c.spin.multiplyScalar(0.5);
    }
  }
  // enemy bullets
  for (const b of bulletPool) {
    if (b.life <= 0) continue;
    b.life -= dt;
    b.mesh.position.addScaledVector(b.vel, dt);
    const p = b.mesh.position;
    if (p.y < 0.03) { burstSparks(p, 4, { color: 0xffc060 }); b.life = 0; b.mesh.visible = false; continue; }
    if (Math.abs(p.x) > 62 || Math.abs(p.z) > 62) { b.life = 0; b.mesh.visible = false; continue; }
    // player hit
    const dx = p.x - player.pos.x, dy = p.y - (player.pos.y + 1.15), dz = p.z - player.pos.z;
    if (dx * dx + dy * dy + dz * dz < 0.55) {
      damagePlayer(b.dmg, b.src);
      burstSparks(p, 6, { color: 0xff6040 });
      b.life = 0; b.mesh.visible = false;
    }
  }
  // pools
  updatePool(sparkPool, dt);
  updatePool(smokePool, dt);
  // muzzle flash decay
  if (flashT > 0) {
    flashT -= dt;
    flashSpr.material.opacity = clamp(flashT / 0.05, 0, 1);
    flashLight.intensity = clamp(flashT / 0.05, 0, 1) * 5;
  } else { flashSpr.material.opacity = 0; flashLight.intensity = 0; }
  // explosion lights
  for (const e of expLights) {
    if (e.t > 0) { e.t -= dt; e.light.intensity = Math.max(0, e.t / 0.4) * 7; }
    else e.light.intensity = 0;
  }
  // dmg flash decay
  dmgFlashV = Math.max(0, dmgFlashV - dt * 1.4);
  // vignette base
  DOM.vignette.style.opacity = 0.10 + (1 - player.hp / 100) * 0.4;
}

function loop() {
  requestAnimationFrame(loop);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  if (!QUAL.frozen) updateQuality(rawDt);
  window.__frames++;

  if (state === 'menu') {
    menuT += dt;
    const r = 30;
    camera.position.set(Math.sin(menuT * 0.1) * r, 9.5, Math.cos(menuT * 0.1) * r);
    camera.lookAt(0, 3, 0);
    sun.position.copy(SUN_DIR).multiplyScalar(120);
  } else if (state === 'playing') {
    stepPlaying(dt);
  } else if (state === 'over') {
    updateWorldFx(dt);
    for (const e of enemies) e.update(dt);
  }
  // paused: freeze

  renderFrame();

  if (DEMO && (window.__qlDirty || window.__frames % 10 === 0)) {
    window.__qlDirty = false;
    document.title = `VF f${window.__frames} e${window.__errors.length} k${kills} h${shotsHit}/${shotsFired} em${enemies.length} ql${QUAL.level} s${state}${window.__qtestSuffix || ''}`;
  }
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  allocRTs();
});

/* ---------- settings wiring ---------- */
function applyVolume() {
  if (AudioSys.master) AudioSys.master.gain.value = 0.42 * settings.vol;
}
function applySettings() {
  DOM.sensRange.value = String(settings.sens);
  DOM.sensVal.textContent = settings.sens.toFixed(2);
  DOM.volRange.value = String(settings.vol);
  DOM.volVal.textContent = Math.round(settings.vol * 100) + '%';
  applyVolume();
}
DOM.settingsBtn.addEventListener('click', () => DOM.settingsScr.classList.remove('hidden'));
DOM.setBack.addEventListener('click', () => DOM.settingsScr.classList.add('hidden'));
DOM.sensRange.addEventListener('input', () => {
  settings.sens = clamp(parseFloat(DOM.sensRange.value), 0.3, 2.5);
  DOM.sensVal.textContent = settings.sens.toFixed(2);
  saveSettings();
});
DOM.volRange.addEventListener('input', () => {
  settings.vol = clamp(parseFloat(DOM.volRange.value), 0, 1);
  DOM.volVal.textContent = Math.round(settings.vol * 100) + '%';
  applyVolume();
  saveSettings();
});

/* boot */
DOM.menuBest.textContent = 'BEST ' + loadBest();
applySettings();
applyQuality(QUAL.level);
const Q = new URLSearchParams(location.search);
if (Q.has('showsettings')) {
  setTimeout(() => DOM.settingsScr.classList.remove('hidden'), 200);
}
if (Q.has('testsens')) {
  setTimeout(() => {
    startGame();
    const y0 = player.yaw;
    dispatchEvent(new MouseEvent('mousemove', { movementX: 200, movementY: 0 }));
    const dyaw = Math.abs(player.yaw - y0);
    const okSens = dyaw > 0 && Math.abs(dyaw - 200 * CFG.sens * settings.sens) < 1e-9;
    settings.sens = 1.55; saveSettings();
    const persisted = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}').sens === 1.55;
    settings.sens = 1; saveSettings();
    settings.vol = 0.5; applyVolume();
    const volOK = !!AudioSys.master && Math.abs(AudioSys.master.gain.value - 0.42 * 0.5) < 1e-6; // AudioParam is float32
    window.__volDbg = { master: !!AudioSys.master, gain: AudioSys.master ? AudioSys.master.gain.value : -1, state: AudioSys.ctx ? AudioSys.ctx.state : 'none' };
    settings.vol = 0.8; applyVolume();
    document.title = `VF sens:${okSens} persist:${persisted} vol:${volOK} g${window.__volDbg.gain} st${window.__volDbg.state}`;
  }, 200);
}
if (DEMO) {
  // auto-start + pre-simulate combat so headless captures catch mid-fight
  setTimeout(() => {
    startGame();
    for (let i = 0; i < 60 * 7; i++) stepPlaying(1 / 60);
    window.__warmed = true;
    // exercise every feedback widget once so headless captures show them
    addKillFeed('SENTRY ELIMINATED  +100');
    showDamageNumber('128', new THREE.Vector3(player.pos.x - 2, 1.8, player.pos.z - 8), true);
    showDmgDir(new THREE.Vector3(player.pos.x + 8, 1, player.pos.z - 6));
    // guarantee an on-screen target so health bars are captured
    const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const hasFront = enemies.some(e => !e.dead && e.group.position.distanceTo(player.pos) < 40 &&
      _v1.copy(e.group.position).sub(player.pos).dot(fwd) > 0);
    if (!hasFront) new Enemy('sentry', player.pos.clone().addScaledVector(fwd, 13));
    // demo-only static damage-direction pin (test scaffold) so captures show orientation
    {
      const src = player.pos.clone().addScaledVector(fwd, 6).add(new THREE.Vector3(Math.cos(player.yaw) * 8, 0, -Math.sin(player.yaw) * 8));
      const a = Math.atan2(src.x - player.pos.x, src.z - player.pos.z);
      const arcEl = dirPool[0];
      arcEl.style.transform = 'rotate(' + ((player.yaw + Math.PI) - a) + 'rad)';
      arcEl.classList.remove('show');
      arcEl.style.animation = 'none';
      arcEl.style.opacity = '0.85';
    }
    let suffix = '';
    if (new URLSearchParams(location.search).has('testbest')) {
      saveBest(123);
      const okBest = loadBest() === 123;
      const rightSrc = player.pos.clone().add(new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw)).multiplyScalar(10));
      const leftSrc = player.pos.clone().add(new THREE.Vector3(-Math.cos(player.yaw), 0, Math.sin(player.yaw)).multiplyScalar(10));
      const okPan = audioPan(rightSrc) > 0.5 && audioPan(leftSrc) < -0.5;
      suffix = ` best:${okBest} pan:${okPan}`;
    }
    if (Q.has('occ')) {
      const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      new Enemy('sentry', player.pos.clone().addScaledVector(fwd, 80));
      const behind = player.pos.clone().addScaledVector(fwd, 80); behind.y = 1.5;
      const openP = camera.position.clone(); openP.y += 5;
      suffix += ` occ:${!lineOfSight(camera.position, behind) && lineOfSight(camera.position, openP)}`;
    }
    if (Q.has('testfoot')) {
      setTimeout(() => {
        keys['KeyW'] = true;
        const s0 = window.__steps || 0;
        for (let i = 0; i < 240; i++) stepPlaying(1 / 60);
        keys['KeyW'] = false;
        const n = (window.__steps || 0) - s0;
        document.title = `VF foot:${n > 0} n${n}`;
      }, 200);
    }
    if (Q.has('qtest')) {
      QUAL.frozen = true;
      applyQuality(0);
      const okLow = QUAL.level === 0 && compositeMat.uniforms.uStrength.value === 0;
      applyQuality(2);
      const okHigh = QUAL.level === 2 && compositeMat.uniforms.uStrength.value === POST.strength;
      QUAL.fps = 20; QUAL.lowT = 0;
      updateQuality(1); updateQuality(1); updateQuality(1);
      const okAuto = QUAL.level === 1;
      QUAL.frozen = false;
      suffix += ` q:${okLow}${okHigh}${okAuto}`;
      window.__qtestSuffix = ` q:${okLow}${okHigh}${okAuto}`;
    }
    document.title = `VF warm k${kills} h${shotsHit}/${shotsFired} em${enemies.length} ql${QUAL.level}${suffix}`;
  }, 200);
}
loop();
import * as THREE from 'three';
import '@fontsource/jersey-10/latin-400.css';
import '@fontsource/bungee/latin-400.css';
import '@fontsource/schibsted-grotesk/latin-400.css';
import '@fontsource/schibsted-grotesk/latin-600.css';
import '@fontsource/schibsted-grotesk/latin-800.css';
import './style.css';
import '../reading.css';
import './plain.css';
import { followMap } from './plain.js';
import photo from '../assets/eyong-shanghai.jpg';
import { places, hello } from './data.ts';
import { subscribe } from '../lib/subscribe.ts';
import { buildTown, person, dog, bendU } from './town.js';
import { postMaterial, PALETTES } from './post.js';
import { createGame, GW, GH } from './game.js';

const $ = (id) => document.getElementById(id);
places.find((p) => p.id === 'house').photo = photo;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// The plain page is written into the HTML by site.ts, so it works before (and without) any of this.
const lookAtMap = followMap($('plain'));
function plain(on) { $('plain').hidden = !on; if (!on) return; $('plain').querySelector('img').loading = 'eager'; lookAtMap(); $('plain').querySelector('button:not([hidden])')?.focus({ preventScroll: true }); }
$('news').addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target, b = f.querySelector('button'), out = f.querySelector('output'); b.disabled = true;
  const ok = await subscribe(f.email.value); b.disabled = false; if (ok) f.reset(); out.textContent = ok ? 'Thanks for subscribing.' : 'That didn\'t go through. Please try again.';
});

// ---------- the look: every setting stacks with every other ----------
const OPTS = {
  camera: ['overhead', 'follow', 'first person', 'model village'],
  light: ['day', 'sunset', 'night'],
  palette: ['full', '16-bit', 'cartridge', 'green', 'print', 'ink'],
  pixels: ['off', 'fine', 'chunky', 'huge'],
};
const SLIDERS = { fisheye: 'Fisheye', bend: 'Curved world', outline: 'Outlines', vhs: 'Tape', dots: 'Dots', wobble: 'Wobble', crt: 'TV lines', glow: 'Glow' };
const base = { camera: 'follow', light: 'day', palette: 'full', pixels: 'off', fisheye: 0, bend: 0, outline: 0, vhs: 0, dots: 0, wobble: 0, crt: 0, glow: 0 };
const PRESETS = {
  'Treehouse dusk': { camera: 'follow', light: 'sunset', pixels: 'fine', glow: 0.7 },
  'Pocket town': { camera: 'overhead', palette: 'cartridge', pixels: 'chunky', outline: 0.7 },
  'Skate tape': { camera: 'first person', fisheye: 1, vhs: 0.7, pixels: 'fine' },
  'Rolling log': { camera: 'follow', bend: 0.75, outline: 0.25 },
  'Old console': { camera: 'follow', light: 'sunset', palette: '16-bit', pixels: 'chunky', wobble: 0.7, fisheye: 0.2 },
  'Print shop': { camera: 'model village', palette: 'print', dots: 0.8, outline: 0.8 },
  'Green screen': { camera: 'overhead', palette: 'green', pixels: 'huge', outline: 0.6, crt: 0.35 },
  'Peephole night': { camera: 'overhead', light: 'night', fisheye: 0.9, glow: 1, pixels: 'fine', bend: 0.3 },
};
const read = () => { const o = { ...base, ...PRESETS['Treehouse dusk'] }; const q = new URLSearchParams(location.hash.slice(1)); if (![...q].length) return o; const r = { ...base }; for (const [k, v] of q) { if (OPTS[k]?.includes(v)) r[k] = v; else if (k in SLIDERS && isFinite(+v)) r[k] = clamp(+v, 0, 1); } return r; };
let look = read();
const isDefault = () => { const d = { ...base, ...PRESETS['Treehouse dusk'] }; return Object.keys(base).every((k) => d[k] === look[k]); };
const hashOf = () => '#' + new URLSearchParams(Object.entries(look).filter(([k, v]) => v !== base[k] || k === 'camera')).toString();
const save = () => game.on || history.replaceState(null, '', isDefault() ? location.pathname + location.search : hashOf());

// ---------- scene ----------
const canvas = $('c');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch (e) { $('back').hidden = true; plain(true); throw e; } // no 3D here, so the plain page is the page
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xa8d8ff, 45, 130);
const hemi = new THREE.HemisphereLight(0xffffff, 0x88a070, 1.6), sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 110 }); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.05;
scene.add(hemi, sun, sun.target);
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'varying vec3 p; uniform vec3 a,b,c; void main(){ float h = normalize(p).y; vec3 k = h < .22 ? mix(c,b,clamp(h/.22,0.,1.)) : mix(b,a,clamp((h-.22)/.5,0.,1.)); gl_FragColor = vec4(k,1.); }' });
const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), skyMat); sky.frustumCulled = false; scene.add(sky);
const LIGHT = {
  day: { sky: ['#3c8ee6', '#8fd0ff', '#e2f6ff'], fog: '#bfe6ff', hemi: ['#ffffff', '#9ab080', 1.75], sun: ['#fff3d6', 2.3, [16, 30, 20]], glow: 1, cloud: '#ffffff' },
  sunset: { sky: ['#2c2a72', '#c95a8a', '#ffb56b'], fog: '#e58a80', hemi: ['#ffc6b0', '#6a4a78', 1.35], sun: ['#ff9a4d', 2.7, [-26, 15, 14]], glow: 1.25, cloud: '#ffb39a' },
  night: { sky: ['#050718', '#101c4a', '#2a3a78'], fog: '#16204e', hemi: ['#7f95e8', '#262c58', 0.95], sun: ['#a8bcff', 0.85, [-14, 28, 18]], glow: 1.5, cloud: '#3a4680' },
};

await Promise.all([document.fonts.load('20px "Jersey 10"')]).catch(() => {});
const town = buildTown(scene, places);
const me = person(scene, { hair: '#7a4a2f', skin: '#eab98c', top: '#ff5d3a', legs: '#3b4a7a', bag: '#ffc93c' });
const eyong = person(scene, { hair: '#17131c', skin: '#f0c49a', top: '#fffdf5', legs: '#2b2333' });
eyong.g.position.set(hello.x, 0, hello.z);
const mikey = dog(scene); mikey.g.position.set(-1, 0, 18);

// ---------- the cartridge hunt ----------
const keep = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const list = keep.get('cartridges', []), found = new Set(places.map((p) => p.id).filter((id) => Array.isArray(list) && list.includes(id)));
if (import.meta.env.DEV && new URLSearchParams(location.search).has('unlock')) places.forEach((p) => found.add(p.id)); // skips the hunt while testing
const all = () => found.size === places.length, curilo = places.find((p) => p.id === 'curilo');
const game = createGame(town.screen.tex, +keep.get('tables-best', 0) || 0);
const P = { x: 0, z: 17, yaw: Math.PI, cam: 0, pitch: 0.02, moving: false, trail: [] };

const persp = new THREE.PerspectiveCamera(50, 1, 0.08, 400), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
let cam = persp, rt = null, W = 0, HH = 0;
const post = postMaterial(), postScene = new THREE.Scene(), postCam = new THREE.Camera();
const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post); tri.frustumCulled = false; postScene.add(tri);

const V = { w: 1, h: 1, con: false, rot: false, turn: false }, touch = matchMedia('(pointer: coarse)');
let forced = false;
const POCKET = 1.957; // width over height of the real Curilo Pocket, measured from the front view in its manual
// The page is a console everywhere, except in a desktop window too narrow to fit one. Phones held upright get asked to turn; if the phone's rotation is
// locked, the shell is drawn sideways instead, so turning the phone by hand still works.
function layout() {
  const w = innerWidth, h = innerHeight, tall = h > w, root = document.documentElement;
  const desk = !touch.matches; V.con = !desk || (w >= 900 && w > h * 1.15); V.rot = V.con && tall && forced; V.turn = V.con && tall && !forced; V.touch = !desk;
  root.classList.toggle('console', V.con); root.classList.toggle('rotated', V.rot); $('turn').hidden = !V.turn;
  let cw = V.rot ? h : w, ch = V.rot ? w : h; const big = V.con && !V.rot && (desk || cw > 1000 || ch > 520); root.classList.toggle('table', big); root.classList.toggle('desk', V.con && desk);
  if (big && desk) { ch = Math.min(h - 56, (w - 48) / POCKET); cw = ch * POCKET; } // the real shape, as big as the window allows
  else if (big) { const k = Math.min(cw / 844, ch / 390, 1.7); cw = Math.round(844 * k); ch = Math.round(390 * k); }
  const cs = getComputedStyle($('safe')), px = (v) => parseFloat(v) || 0, sL = big ? 0 : V.rot ? px(cs.paddingTop) : px(cs.paddingLeft), sR = big ? 0 : V.rot ? px(cs.paddingBottom) : px(cs.paddingRight);
  const side = desk ? ch * 0.43 : Math.min(ch * 0.44, cw * 0.225), u = desk ? ch / 100 : Math.min(ch, side / 0.42) / 100; // --u shrinks with the side panels on squarer screens
  for (const [k, v] of Object.entries({ cw, ch, sl: side + sL * 0.7, sr: side + sR * 0.7, u, safeL: sL * 0.7, safeR: sR * 0.7 })) root.style.setProperty('--' + k, v + 'px');
}
// Pointer position inside an element, whichever way round the shell is drawn.
const local = (e, el) => { const b = el.getBoundingClientRect(); return V.rot ? { x: e.clientY - b.top, y: b.right - e.clientX, w: b.height, h: b.width } : { x: e.clientX - b.left, y: e.clientY - b.top, w: b.width, h: b.height }; };
function resize() {
  layout();
  const w = V.w = $('screen').clientWidth || 1, h = V.h = $('screen').clientHeight || 1, dpr = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  const lines = { off: h * dpr, fine: 400, chunky: 240, huge: 160 }[look.pixels], portrait = h > w ? 1.35 : 1;
  HH = Math.round(Math.min(h * dpr, lines * (look.pixels === 'off' ? 1 : portrait))); W = Math.round(HH * w / h);
  const up = look.fisheye > 0.3 && look.pixels === 'off' ? 1.3 : 1;
  rt?.depthTexture.dispose(); rt?.dispose();
  rt = new THREE.WebGLRenderTarget(Math.round(W * up), Math.round(HH * up), { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(Math.round(W * up), Math.round(HH * up)) });
  const u = post.uniforms; u.tex.value = rt.texture; u.dep.value = rt.depthTexture; u.res.value.set(W, HH); u.outRes.value.set(w * dpr, h * dpr); u.aspect.value = w / h;
}
function applyLook() {
  const L = LIGHT[look.light], u = post.uniforms;
  ['a', 'b', 'c'].forEach((k, i) => skyMat.uniforms[k].value.set(L.sky[i])); scene.fog.color.set(L.fog);
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2]; sun.color.set(L.sun[0]); sun.intensity = L.sun[1];
  town.glowMat.color.setScalar(L.glow); town.clouds.forEach((c) => c.material.color.set(L.cloud));
  bendU.uBend.value = look.bend * 0.011; bendU.uSnap.value = look.wobble ? lerp(260, 60, look.wobble) : 0;
  for (const k of ['fisheye', 'outline', 'vhs', 'dots', 'crt', 'glow']) u[k].value = look[k];
  const pal = PALETTES[look.palette]; u.mode.value = pal.mode; u.night.value = look.light === 'night' ? 1 : 0;
  if (pal.colors) { u.pal.value.forEach((v, i) => v.set(pal.colors[i % pal.colors.length])); u.palN.value = pal.colors.length; }
  cam = look.camera === 'overhead' || look.camera === 'model village' ? ortho : persp; u.persp.value = cam === persp ? 1 : 0;
  me.g.visible = look.camera !== 'first person'; $('cam').classList.toggle('on', look.vhs > 0.3);
  const far = look.camera === 'first person' ? [30, 95] : [45, 130]; scene.fog.near = cam === ortho ? 500 : far[0]; scene.fog.far = cam === ortho ? 900 : far[1];
  resize(); save(); drawLook();
}

// ---------- controls ----------
const keys = new Set(), KEY = { arrowup: 'u', w: 'u', arrowdown: 'd', s: 'd', arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r' };
const pad = { x: 0, y: 0 }, aim = { x: 0, y: 0 }; let goal = null, near = null, open = null;
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !$('plain').hidden) { if (e.key === 'Escape') plain(false); return; }
  const k = e.key.toLowerCase(), t = e.target;
  if (game.on && (k === 'escape' || KEY[k])) { e.preventDefault(); if (k === 'escape') return quitGame(); if (e.repeat) return; const v = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[KEY[k]]; rock(...v); return played(game.pick(...v)); }
  if (k === 'escape') { $('bB').classList.add('down'); if (open) return close(); toggleHelp(false); showMap(false); return toggleLook(false); }
  if (t.matches?.('input')) return;
  if ((k === 'h' || k === '?') && !e.repeat && !game.on) return toggleHelp($('help').hidden);
  if (V.con && menu() && k.startsWith('arrow')) { e.preventDefault(); rock(...{ u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[KEY[k]]); return moveSel(...{ u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[KEY[k]]); }
  if (KEY[k]) { keys.add(k); goal = null; e.preventDefault(); walkOff(); return rockKeys(); }
  const b = k === 'enter' || k === ' ' || k === 'e' ? 'bA' : { x: 'bX', c: 'bY', m: 'bStart', l: 'bSelect' }[k];
  if (!b || e.repeat || (b === 'bA' && t.matches?.('button,a'))) return;
  e.preventDefault(); $(b).classList.add('down'); $(b).click();
});
const letGo = () => { for (const b of document.querySelectorAll('.side .down')) b.classList.remove('down'); rockKeys(); };
const rockKeys = () => rock((has('r') ? 1 : 0) - (has('l') ? 1 : 0), (has('d') ? 1 : 0) - (has('u') ? 1 : 0)); // the d-pad on screen moves with the keyboard
addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); letGo(); }); addEventListener('blur', () => { keys.clear(); letGo(); });
let drag = null;
canvas.addEventListener('pointerdown', (e) => { const q = local(e, canvas); drag = { x: q.x, y: q.y, m: 0 }; canvas.setPointerCapture(e.pointerId); document.activeElement?.blur?.(); });
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return; const q = local(e, canvas), dx = q.x - drag.x, dy = q.y - drag.y; drag.x = q.x; drag.y = q.y; drag.m += Math.abs(dx) + Math.abs(dy);
  if (drag.m > 6 && cam === persp && !game.on) { P.cam -= dx * 0.005; P.held = 1.5; P.pitch = clamp(P.pitch - dy * 0.003, -0.5, 0.7); }
});
canvas.addEventListener('pointerup', (e) => { if (drag && game.on) tapGame(drag.x, drag.y); else if (drag && drag.m <= 6 && look.camera !== 'first person') walkTo(drag.x, drag.y); drag = null; });
function walkTo(cx, cy) { // tap the ground to walk there (ignores lens distortion, which is close enough)
  const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(cx / V.w * 2 - 1, 1 - cy / V.h * 2), cam);
  const v = r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()); if (v) { goal = { x: v.x, z: v.z, t: 0 }; if (open) close(); }
}

// ---------- the console's buttons ----------
const buzz = () => navigator.vibrate?.(8), sticks = { L: { x: 0, y: 0 }, D: { x: 0, y: 0 } };
const blend = () => { pad.x = clamp(sticks.L.x + sticks.D.x, -1, 1); pad.y = clamp(sticks.L.y + sticks.D.y, -1, 1); if (pad.x || pad.y) { goal = null; walkOff(); } };
function hold(el, move, up) { // one finger per control, so both thumbs work at once
  let id = null; const end = (e) => { if (e.pointerId === id) { id = null; up(); } };
  el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; try { el.setPointerCapture(id); } catch {} e.preventDefault(); move(e, true); });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e, false); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, end);
}
function stick(el, set) {
  const cap = el.firstElementChild, put = (x, y, w) => { cap.style.translate = `${x * w * 0.17}px ${y * w * 0.17}px`; const d = Math.hypot(x, y); set(d < 0.18 ? 0 : x, d < 0.18 ? 0 : y); };
  hold(el, (e) => { const q = local(e, el), R = q.w * 0.42; let x = (q.x - q.w / 2) / R, y = (q.y - q.h / 2) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } put(x, y, q.w); }, () => put(0, 0, 0));
}
stick($('stickL'), (x, y) => { sticks.L = { x, y }; blend(); });
stick($('stickR'), (x, y) => { aim.x = x; aim.y = y; });
// Menus are driven with the d-pad and A. The chosen item is a class, because touching A would steal real focus.
const menu = () => [$('map'), $('look')].find((el) => !el.hidden);
let sel = null;
const pick = (el) => { sel?.classList.remove('sel'); sel = el; if (el) { el.classList.add('sel'); el.scrollIntoView({ block: 'nearest' }); } };
function moveSel(dx, dy) { // nearest item in that direction
  const m = menu(), items = [...m.querySelectorAll('button, input')]; if (!m.contains(sel)) return pick(items[0]);
  if (sel.type === 'range' && dx) { sel.value = +sel.value + dx * 0.1; sel.dispatchEvent(new Event('input', { bubbles: true })); return; }
  const at = (el) => { let x = el.offsetWidth / 2, y = el.offsetHeight / 2; for (let n = el; n && n !== m; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return { x, y }; }, c = at(sel); let best = null, bd = 1e9;
  for (const el of items) { const p = at(el), f = (p.x - c.x) * dx + (p.y - c.y) * dy, s = Math.abs((p.x - c.x) * dy) + Math.abs((p.y - c.y) * dx); if (f > 4 && f + s * 2 < bd) { bd = f + s * 2; best = el; } }
  if (best) pick(best);
}
let dir = ''; const rock = (x, y) => { $('dpad').style.setProperty('--tx', x); $('dpad').style.setProperty('--ty', y); };
hold($('dpad'), (e) => {
  const q = local(e, $('dpad')), x = q.x / q.w - 0.5, y = q.y / q.h - 0.5; if (Math.hypot(x, y) < 0.09) return;
  const h = Math.abs(x) > Math.abs(y), dx = h ? Math.sign(x) : 0, dy = h ? 0 : Math.sign(y), k = dx + ',' + dy; if (k === dir) return; dir = k; buzz(); rock(dx, dy);
  if (game.on) return played(game.pick(dx, dy));
  if (menu()) return moveSel(dx, dy); sticks.D = { x: dx, y: dy }; blend();
}, () => { dir = ''; rock(0, 0); sticks.D = { x: 0, y: 0 }; blend(); });
const press = (id, fn) => { const el = $(id); hold(el, (e, first) => { if (first) { el.classList.add('down'); buzz(); } }, () => el.classList.remove('down')); el.addEventListener('click', (e) => { fn(); if (e.detail) el.blur(); }); };
const toggleHelp = (on) => { if (on) { showMap(false); toggleLook(false); close(); } $('help').hidden = !on; $('helpBtn').setAttribute('aria-expanded', on); };
$('helpBtn').onclick = () => toggleHelp($('help').hidden); $('help').querySelector('.x').onclick = () => toggleHelp(false);
const showMap = (on) => { if (on) toggleHelp(false); $('map').hidden = !on; $('mapBtn').setAttribute('aria-expanded', on); };
let hop = 0;
press('bA', () => { if (game.on) return played(game.pick(1, 0)); const m = menu(); if (!m) act(); else if (m.contains(sel)) sel.click(); else moveSel(0, 0); });
press('bB', () => { if (game.on) return played(game.pick(0, 1)); if (menu()) { showMap(false); toggleLook(false); } else if (open) close(); else toggleHelp(false); });
press('bX', () => { if (game.on) return played(game.pick(0, -1)); if (!hop) hop = 1; });
press('bY', () => { if (game.on) return played(game.pick(-1, 0)); look.camera = OPTS.camera[(OPTS.camera.indexOf(look.camera) + 1) % OPTS.camera.length]; snapCam = true; applyLook(); });
press('bStart', () => { if (game.on) return quitGame(); const on = $('map').hidden; toggleLook(false); if (open) close(); showMap(on); if (on) pick($('map').querySelector('button')); });
press('bSelect', () => { if (game.on) return; const on = $('look').hidden; showMap(false); if (open) close(); toggleLook(on); if (on) pick($('look').querySelector('button')); });
// Phone browsers keep their bars unless a tap asks for full screen. Android allows it. iPhones mostly don't,
// so there the button explains the home screen way, which opens without any bars.
const root = document.documentElement, isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const enterFull = async () => { await (root.requestFullscreen || root.webkitRequestFullscreen).call(root); await screen.orientation.lock('landscape'); };
const exitFull = () => (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
$('fullBtn').onclick = async () => {
  if (isFull()) return exitFull();
  if (document.fullscreenEnabled || document.webkitFullscreenEnabled) { try { await enterFull(); } catch {} if (isFull()) return; }
  show({ id: 'full', name: 'Full screen', when: '', text: 'This browser won\'t hide its bars for a website. Tap Share, choose "Add to Home Screen", then open the town from there and it fills the whole screen.', facts: [] });
};
for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, () => { root.classList.toggle('full', isFull()); $('fullBtn').textContent = isFull() ? 'Exit full screen' : 'Full screen'; resize(); });
$('force').onclick = async () => { // Android can turn itself in full screen; iPhones can't, so the shell is drawn sideways
  try { await enterFull(); } catch { if (isFull()) exitFull(); }
  forced = true; snapCam = true; resize();
};
$('turnPlain').onclick = () => plain(true);
addEventListener('contextmenu', (e) => { if (V.touch) e.preventDefault(); });
const act = () => { if (!$('help').hidden) toggleHelp(false); else if (open && all() && (open.play || open === curilo)) startGame(); else if (open) close(); else if (near) show(near); };
$('prompt').onclick = act;

// Walking away closes a message, except in the moment after the last cartridge, when you're still running.
let stay = 0; const walkOff = () => { if (!$('help').hidden) toggleHelp(false); if (open && T > stay) close(); };
const cart = (on) => `<i class="cart${on ? ' on' : ''}" aria-hidden="true"></i>`;
function drawCount() {
  $('count').innerHTML = all() ? `${cart(true)}Play` : `${cart(true)}${found.size}/${places.length}`; $('count').setAttribute('aria-label', all() ? 'Play the times tables game' : `${found.size} of ${places.length} cartridges found. Open the list of places`);
  $('map').innerHTML = [hello, ...places].map((p, i) => `<button data-i="${i}"${p !== hello ? ` aria-label="${esc(p.name)}, cartridge ${found.has(p.id) ? 'found' : 'not found yet'}"` : ''}>${p !== hello ? cart(found.has(p.id)) : ''}${esc(p.name)}</button>`).join('');
  for (const c of town.carts) if (found.has(c.id) && !c.pop) c.g.visible = false; town.screen.ready = all();
}
let toastT; const toast = (s) => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); };
function collect(c) {
  found.add(c.id); c.pop = 0.001; keep.set('cartridges', [...found]); drawCount(); navigator.vibrate?.(30); if (!hop) hop = 1; const n = places.length - found.size;
  if (n) return toast(`Cartridge ${found.size} of ${places.length}: ${places.find((p) => p.id === c.id).name}`);
  stay = T + 2; goal = null; showMap(false); toggleLook(false); show({ id: 'all', name: 'You found all 12 cartridges', when: '', text: 'They fit the big Curilo Pocket up the path. It has a times tables game on it now, and you have 30 seconds.', facts: [], play: true });
}
let mine = null; // the visitor's own look, put back after the game
function startGame() {
  if (open !== curilo) goTo(curilo); close(); showMap(false); toggleLook(false); toggleHelp(false); keys.clear(); goal = null;
  game.open(); mine = look; look = { ...base, light: mine.light, pixels: 'fine' }; town.screen.busy = true; document.body.classList.add('playing'); $('quit').hidden = false; applyLook(); snapCam = mine.camera !== 'follow';
}
function quitGame() { if (!game.on) return; game.stop(); town.screen.busy = false; look = mine; document.body.classList.remove('playing'); $('quit').hidden = true; snapCam = true; applyLook(); near = curilo; }
const played = (r) => { if (r === 'leave') quitGame(); else if (r === 'done') keep.set('tables-best', game.best); };
function tapGame(x, y) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x / V.w * 2 - 1, 1 - y / V.h * 2), persp); const h = r.intersectObject(town.screen.mesh)[0]; if (h) played(game.tap(h.uv.x * GW, (1 - h.uv.y) * GH)); }
$('quit').onclick = quitGame; $('count').onclick = () => all() ? startGame() : showMap($('map').hidden);

function show(p) {
  toggleHelp(false); open = p; $('prompt').hidden = true; document.body.classList.add('talking');
  $('talk').innerHTML = `${p.photo ? `<img src="${p.photo}" alt="E-Yong sitting on the Bund in Shanghai at night">` : ''}<div class="body"><h1>${esc(p.name)}${p.when ? `<small>${esc(p.when)}</small>` : ''}</h1><p>${esc(p.text)}</p>${p.facts.length ? `<dl>${p.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}${p.link ? `<a class="go" href="${p.link[1]}" ${p.link[1].startsWith("/") ? "" : 'target="_blank" rel="noopener"'}>${esc(p.link[0])}</a>` : ''}${all() && (p.play || p === curilo) ? '<button class="go play">Play the times tables game</button>' : ''}${p.cart && !all() ? `<p class="hunt">${cart(found.has(p.id))}${found.has(p.id) ? 'Cartridge found' : 'There\'s a cartridge hidden nearby'}</p>` : ''}</div><button class="x" aria-label="Close">X</button>`;
  $('talk').hidden = false; $('talk').querySelector('.x').onclick = close; $('talk').querySelector('.play')?.addEventListener('click', startGame);
}
function close() { open = null; $('talk').hidden = true; document.body.classList.remove('talking'); }
function goTo(p) { const d = p.door || { x: p.x - 1.6, z: p.z }; P.x = d.x; P.z = d.z; P.yaw = p.door ? Math.PI : Math.PI / 2; P.cam = p.door ? 0 : -Math.PI / 2; P.pitch = look.camera === 'first person' && p.h > 6 ? 0.25 : 0.02; if (look.camera === 'first person' && p.door) { P.z += Math.min(5, p.h * 0.6); if (!town.free(P.x, P.z)) P.z = d.z; } mikey.g.position.set(P.x + 1, 0, P.z + 0.8); P.trail = []; goal = null; snapCam = true; near = p; show(p); }

// ---------- panels ----------
drawCount();
$('map').onclick = (e) => { const b = e.target.closest('button'); if (b) { $('map').hidden = true; $('mapBtn').setAttribute('aria-expanded', false); goTo([hello, ...places][b.dataset.i]); } };
$('mapBtn').onclick = () => showMap($('map').hidden);
const toggleLook = (on) => { if (on) toggleHelp(false); $('look').hidden = !on; document.body.classList.toggle('looking', on); $('lookBtn').setAttribute('aria-expanded', on); };
$('lookBtn').onclick = () => toggleLook($('look').hidden);
$('look').innerHTML = `<h2>Start from</h2><div id="presets">${Object.keys(PRESETS).map((k) => `<button data-preset="${k}">${k}</button>`).join('')}</div><h2>Then stack</h2>
${Object.entries({ camera: 'Camera', light: 'Light', palette: 'Colours', pixels: 'Pixels' }).map(([k, n]) => `<div class="row"><span>${n}</span><div class="opts">${OPTS[k].map((o) => `<button data-k="${k}" data-v="${o}">${o}</button>`).join('')}</div></div>`).join('')}
${Object.entries(SLIDERS).map(([k, n]) => `<label class="row"><span>${n}</span><input type="range" min="0" max="1" step="0.05" data-s="${k}"></label>`).join('')}
<div class="foot"><button id="copy">Copy a link to this</button><button id="dice">Surprise me</button></div>`;
function drawLook() {
  for (const b of $('look').querySelectorAll('[data-k]')) b.setAttribute('aria-pressed', look[b.dataset.k] === b.dataset.v);
  for (const i of $('look').querySelectorAll('[data-s]')) i.value = look[i.dataset.s];
  for (const b of $('look').querySelectorAll('[data-preset]')) { const p = { ...base, ...PRESETS[b.dataset.preset] }; b.setAttribute('aria-pressed', Object.keys(base).every((k) => p[k] === look[k])); }
}
$('look').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.preset) { look = { ...base, ...PRESETS[b.dataset.preset] }; snapCam = true; applyLook(); }
  else if (b.dataset.k) { look[b.dataset.k] = b.dataset.v; snapCam = true; applyLook(); }
  else if (b.id === 'copy') { const s = location.origin + '/' + hashOf(); (navigator.clipboard?.writeText(s) || Promise.reject()).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy a link to this'; }, 1200); }).catch(() => prompt('Copy this:', s)); }
  else if (b.id === 'dice') { const any = (a) => a[Math.floor(Math.random() * a.length)]; for (const k in OPTS) look[k] = any(OPTS[k]); for (const k in SLIDERS) look[k] = Math.random() < 0.6 ? 0 : Math.round(Math.random() * 20) / 20; snapCam = true; applyLook(); }
});
$('look').addEventListener('input', (e) => { const k = e.target.dataset.s; if (k) { look[k] = +e.target.value; applyLook(); } });

$('plainBtn').onclick = () => plain(true); $('back').onclick = () => plain(false);
if (new URLSearchParams(location.search).has('plain')) plain(true);

// ---------- loop ----------
let last = performance.now(), T = 0, snapCam = true, walkT = 0; const camPos = new THREE.Vector3(), camAim = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const has = (d) => [...keys].some((k) => KEY[k] === d);

function playStep(dt) { // the camera flies up to the big screen and stays there
  played(game.step(dt)); for (const f of town.anim) f(T);
  const k = snapCam ? 1 : 1 - Math.exp(-dt * 5), asp = V.w / V.h, y = town.screen.mesh.position.y; snapCam = false;
  camPos.lerp(t1.set(0, y, town.screen.mesh.position.z + Math.max(3.15, 4.4 / asp) / Math.tan(26 * Math.PI / 180)), k); camAim.lerp(t1.set(0, y, town.screen.mesh.position.z), k);
  persp.position.copy(camPos); persp.lookAt(camAim); Object.assign(persp, { fov: 52, aspect: asp, near: 1.6 }); persp.clearViewOffset(); persp.updateProjectionMatrix(); persp.updateMatrixWorld();
  const u = post.uniforms; u.hv.value = 26 * Math.PI / 180; u.time.value = T; u.near.value = persp.near; u.far.value = persp.far; sky.position.copy(persp.position);
}
function step(dt) {
  T += dt; if (game.on) return playStep(dt); let ix = (has('r') ? 1 : 0) - (has('l') ? 1 : 0) + pad.x, iz = (has('d') ? 1 : 0) - (has('u') ? 1 : 0) + pad.y, vx = 0, vz = 0; const first = look.camera === 'first person';
  if (first && (keys.has('arrowleft') || keys.has('arrowright') || Math.abs(pad.x) > 0.2)) { P.cam -= ((keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0) + pad.x) * dt * 2.3; ix = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0); }
  if (aim.x || aim.y) { P.cam -= aim.x * Math.abs(aim.x) * dt * 2.8; P.pitch = clamp(P.pitch - aim.y * dt * 0.9, -0.5, 0.7); P.held = 1.5; }
  if (look.camera === 'overhead' && ix && iz) { if (Math.abs(ix) > Math.abs(iz) || P.axis === 'x') { iz = 0; } else ix = 0; } else P.axis = ix ? 'z' : 'x'; // four-way steps, newest key wins
  if (ix || iz) { const l = Math.max(1, Math.hypot(ix, iz)), a = look.camera === 'overhead' ? 0 : look.camera === 'model village' ? Math.PI / 4 : P.cam, s = Math.sin(a), c = Math.cos(a); vx = (ix * c + iz * s) / l; vz = (-ix * s + iz * c) / l; }
  else if (goal) { const dx = goal.x - P.x, dz = goal.z - P.z, l = Math.hypot(dx, dz); goal.t += dt; if (l < 0.25 || goal.t > 9) goal = null; else { vx = dx / l; vz = dz / l; } }
  const sp = 7 * dt; P.moving = !!(vx || vz);
  if (P.moving) {
    const ox = P.x, oz = P.z; if (town.free(P.x + vx * sp, P.z)) P.x += vx * sp; if (town.free(P.x, P.z + vz * sp)) P.z += vz * sp;
    if (Math.hypot(P.x - ox, P.z - oz) < sp * 0.2) goal = null; P.yaw = turn(P.yaw, Math.atan2(vx, vz), look.camera === 'overhead' ? 1 : 1 - Math.exp(-dt * 14)); walkT += dt;
    P.trail.push([P.x, P.z]); if (P.trail.length > 400) P.trail.shift();
    P.held = (P.held || 0) - dt; if (look.camera === 'follow' && !(P.held > 0) && Math.abs(ix) > 0.05 && iz <= 0.1) P.cam = turn(P.cam, P.yaw - Math.PI, 1 - Math.exp(-dt * 1.3));
  }
  me.g.position.set(P.x, P.moving ? Math.abs(Math.sin(walkT * 13)) * 0.06 : 0, P.z); me.g.rotation.y = P.yaw; me.walk(walkT, P.moving);
  // Mikey follows the path you took, and sits close when you stop
  const m = mikey.g.position; while (P.trail.length > 1 && Math.hypot(P.trail[0][0] - m.x, P.trail[0][1] - m.z) < 0.3) P.trail.shift();
  const dP = Math.hypot(P.x - m.x, P.z - m.z); let run = false;
  if (dP > 14) { m.set(P.x, 0, P.z); P.trail = []; } else if (dP > 1.5) { const g = P.trail[0] || [P.x, P.z], dx = g[0] - m.x, dz = g[1] - m.z, l = Math.hypot(dx, dz) || 1, s = Math.min(l, dt * (dP > 3 ? 9 : 6.6)); m.x += dx / l * s; m.z += dz / l * s; mikey.g.rotation.y = turn(mikey.g.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-dt * 12)); run = true; }
  m.y = run ? Math.abs(Math.sin(T * 17)) * 0.09 : 0; if (hop > 0) { hop = Math.max(0, hop - dt * 1.7); m.y += Math.sin(hop * Math.PI) * 1.3; mikey.g.rotation.order = 'YXZ'; mikey.g.rotation.x = hop * Math.PI * 2; } // a backflip
  mikey.walk(T, run);
  eyong.g.rotation.y = turn(eyong.g.rotation.y, Math.atan2(P.x - hello.x, P.z - hello.z), 1 - Math.exp(-dt * 5)); eyong.g.position.y = Math.abs(Math.sin(T * 2.2)) * 0.03;
  for (const f of town.anim) f(T);
  for (const c of town.carts) {
    if (c.pop) { c.pop += dt * 1.8; c.g.position.y = 0.5 + c.pop * 2.2; c.g.rotation.y += dt * 16; c.g.scale.setScalar(Math.max(0.01, 1.3 - c.pop * 1.3)); if (c.pop >= 1) { c.pop = 0; c.g.visible = false; } }
    else if (c.g.visible) { c.g.position.y = 0.5 + Math.sin(T * 2.4 + c.x) * 0.12; c.g.rotation.y = T * 1.6 + c.x; if (!found.has(c.id) && Math.hypot(P.x - c.x, P.z - c.z) < 1.25) collect(c); }
  }

  near = null; let bd = 2.6; for (const p of places) { const d = Math.max(Math.abs(P.x - p.door.x) - p.w * 0.28, 0) + Math.abs(P.z - p.door.z); const lim = first ? 5.5 : 2.6; if (d < Math.min(lim, near ? bd : 99)) { bd = d; near = p; } }
  if (Math.hypot(P.x - hello.x, P.z - hello.z) < 2.4) near = hello;
  const pr = $('prompt'); if (near && !open) { if (pr.dataset.id !== near.id) { pr.dataset.id = near.id; pr.innerHTML = `<kbd>${V.con ? 'A' : 'Enter'}</kbd>${near === hello ? 'Talk to E-Yong' : esc(near.name)}`; } pr.hidden = false; } else pr.hidden = true;

  // camera
  const k = snapCam ? 1 : 1 - Math.exp(-dt * 7), asp = V.w / V.h, fe = look.fisheye, snapCam0 = snapCam; snapCam = false;
  if (cam === ortho) {
    const iso = look.camera === 'model village', half = (iso ? 12 : 8.6) * (asp < 0.8 ? 1.35 : 1) * (1 + fe * 0.5);
    t1.set(P.x, 1.2, P.z - (iso ? 1 : 1.8)); camAim.lerp(t1, iso ? k : 1);
    const pt = iso ? 0.62 : 0.7, yw = iso ? Math.PI / 4 : 0; t2.set(Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt));
    ortho.position.copy(camAim).addScaledVector(t2, 70); ortho.lookAt(camAim); Object.assign(ortho, { left: -half * asp, right: half * asp, top: half, bottom: -half }); ortho.updateProjectionMatrix(); ortho.updateMatrixWorld();
    const px = half * 2 / HH, e = ortho.matrixWorld.elements; for (const o of [0, 4]) { t1.set(e[o], e[o + 1], e[o + 2]); const v = ortho.position.dot(t1); ortho.position.addScaledVector(t1, Math.round(v / px) * px - v); } ortho.updateMatrixWorld();
  } else {
    const s = Math.sin(P.cam), c = Math.cos(P.cam); let fov = 52;
    if (first) { const bob = P.moving ? Math.sin(walkT * 13) * 0.05 : 0; camPos.set(P.x, 1.35 + bob, P.z); camAim.set(P.x - s * 5, 1.5 + bob + Math.tan(P.pitch) * 5, P.z - c * 5); fov = 72; }
    else {
      const far = 9; let need = 0; // rise until nothing stands between the camera and you
      for (let d = 1; d <= far; d += 0.5) { const h = town.height(P.x + s * d, P.z + c * d); if (h > 1 && h < 90) need = Math.max(need, 1.2 + (h - 0.4) * far / d); }
      P.far = far; P.up = snapless(P.up, clamp(need, 5 - clamp(P.pitch, -0.1, 0.5) * 5, 11), snapCam0 ? 9 : dt); const hgt = P.up;
      t1.set(P.x + s * P.far, hgt, P.z + c * P.far); camPos.lerp(t1, k); t1.set(P.x - s * 2.5, 2.0, P.z - c * 2.5); camAim.lerp(t1, k); if (asp < 0.8) fov = 68;
    }
    persp.position.copy(camPos); persp.lookAt(camAim);
    const hv = lerp(THREE.MathUtils.degToRad(fov / 2), 1.13, fe); persp.fov = THREE.MathUtils.radToDeg(hv * 2); persp.aspect = asp; persp.near = first ? 0.1 : 1.6; P.lift = lerp(P.lift || 0, V.con && open && !first ? 0.24 : 0, 1 - Math.exp(-dt * 8)); if (P.lift > 0.002) persp.setViewOffset(V.w, V.h, 0, V.h * P.lift, V.w, V.h); else persp.clearViewOffset(); // lift the scene clear of the message box
    persp.updateProjectionMatrix(); post.uniforms.hv.value = hv;
  }
  bendU.uFocus.value.set(P.x, P.z);
  const dir = LIGHT[look.light].sun[2]; sun.position.set(Math.round(P.x) + dir[0], dir[1], Math.round(P.z) + dir[2]); sun.target.position.set(Math.round(P.x), 0, Math.round(P.z));
  sky.position.copy(cam.position); post.uniforms.time.value = T; post.uniforms.near.value = cam.near; post.uniforms.far.value = cam.far;
  if (look.vhs > 0.3) { const s = Math.floor(T), f = Math.floor((T % 1) * 25); $('tc').textContent = `${String(s / 60 | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}:${String(f).padStart(2, '0')}`; }
}
const snapless = (a, b, dt) => a === undefined ? b : a + (b - a) * (1 - Math.exp(-dt * (b > a ? 7 : 2.5)));
let frames = 0, ft = 0;
function draw() { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(postScene, postCam); }
function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; frames++; ft += dt; if (ft > 1) { window.__fps = Math.round(frames / ft); frames = ft = 0; } if ($('plain').hidden && !V.turn) { step(dt); draw(); } requestAnimationFrame(loop); }
addEventListener('resize', resize); addEventListener('hashchange', () => { quitGame(); look = read(); snapCam = true; applyLook(); });
applyLook(); show(hello); requestAnimationFrame(loop);
// Development only: a clean picture of the town from any camera, used to make the images in the plain page.
const shot = (c, w, h) => {
  const u = post.uniforms; renderer.setPixelRatio(1); renderer.setSize(w, h, false); rt.setSize(w, h); u.res.value.set(w, h); u.outRes.value.set(w, h); u.aspect.value = w / h; u.persp.value = c.isPerspectiveCamera ? 1 : 0; u.near.value = c.near; u.far.value = c.far; if (c.isPerspectiveCamera) u.hv.value = c.fov * Math.PI / 360;
  c.updateProjectionMatrix(); c.updateMatrixWorld(); sky.position.copy(c.position); const keep = cam; cam = c; draw(); cam = keep;
  return new Promise((r) => canvas.toBlob((b) => { applyLook(); r(b); }, 'image/png'));
};
if (import.meta.env.DEV) window.__town = { THREE, scene, me, eyong, sun, shot, V, mikey, P, goTo, places, set: (o) => { look = { ...base, ...o }; snapCam = true; applyLook(); }, PRESETS, step, draw, close, town, game, found, startGame, quitGame };

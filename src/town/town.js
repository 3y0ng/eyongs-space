// Builds the town: ground, buildings, trees, people. Everything static is merged into a few meshes.
import * as THREE from 'three';
import { GW, GH } from './game.js';

export const W = 76, H = 60, TILE = 16; // tiles across, tiles deep, texture pixels per tile
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

// ---------- shared shader patch: rolling world + PS1 vertex wobble ----------
export const bendU = { uBend: { value: 0 }, uFocus: { value: new THREE.Vector2() }, uSnap: { value: 0 } };
export function patch(mat) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, bendU);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uBend; uniform vec2 uFocus; uniform float uSnap;')
      .replace('#include <project_vertex>', `
        vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
        vec2 dd = wp0.xz - uFocus; wp0.y -= uBend * dot(dd, dd);
        vec4 mvPosition = viewMatrix * wp0;
        gl_Position = projectionMatrix * mvPosition;
        if (uSnap > 0.0) { vec2 g = vec2(uSnap * 1.6, uSnap); gl_Position.xy = floor(gl_Position.xy / gl_Position.w * g + 0.5) / g * gl_Position.w; }`);
  };
  mat.customProgramCacheKey = () => 'bend';
  return mat;
}

// ---------- geometry bucket ----------
class Bucket {
  constructor() { this.p = []; this.n = []; this.c = []; }
  quad(a, b, c, d, col) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1; n = n.map((k) => k / l);
    for (const q of [a, b, c, a, c, d]) { this.p.push(...q); this.n.push(...n); this.c.push(col.r, col.g, col.b); }
  }
  tri(a, b, c, col) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1; n = n.map((k) => k / l);
    for (const q of [a, b, c]) { this.p.push(...q); this.n.push(...n); this.c.push(col.r, col.g, col.b); }
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
  }
}
const C = (h) => new THREE.Color(h);
// x,z are centres, y is the bottom.
function box(b, x, y, z, w, h, d, col) {
  const c = C(col), x0 = x - w / 2, x1 = x + w / 2, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
  b.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], c);
  b.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], c);
  b.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], c);
  b.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], c);
  b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c);
}
// Gable roof, ridge running left to right.
function gable(b, x, y, z, w, h, d, col, end = col) {
  const c = C(col), e = C(end), x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, t = y + h;
  b.quad([x0, y, z1], [x1, y, z1], [x1, t, z], [x0, t, z], c);
  b.quad([x1, y, z0], [x0, y, z0], [x0, t, z], [x1, t, z], c);
  b.tri([x1, y, z1], [x1, y, z0], [x1, t, z], e); b.tri([x0, y, z0], [x0, y, z1], [x0, t, z], e);
}
// Gable roof facing the viewer.
function gableZ(b, x, y, z, w, h, d, col, end = col) {
  const c = C(col), e = C(end), x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, t = y + h;
  b.tri([x0, y, z1], [x1, y, z1], [x, t, z1], e); b.tri([x1, y, z0], [x0, y, z0], [x, t, z0], e);
  b.quad([x1, y, z1], [x1, y, z0], [x, t, z0], [x, t, z1], c); b.quad([x0, y, z0], [x0, y, z1], [x, t, z1], [x, t, z0], c);
}
// n-sided column with different top and bottom radii. axis 'z' lays it down facing the viewer.
function cyl(b, x, y, z, r0, r1, h, col, n = 10, axis = 'y') {
  const c = C(col), P = (a, r, k) => axis === 'y'
    ? [x + Math.cos(a) * r, y + k, z - Math.sin(a) * r] : [x + Math.cos(a) * r, y + Math.sin(a) * r, z + k];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2, a2 = ((i + 1.5) / n) * Math.PI * 2;
    b.quad(P(a, r0, 0), P(a2, r0, 0), P(a2, r1, h), P(a, r1, h), c);
    b.tri(P(a, r1, h), P(a2, r1, h), P(0, 0, h), c);
  }
}

// ---------- pictures on planes ----------
export function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(cv); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace; t.userData = { g, w, h, draw }; return t;
}
function plane(scene, tex, x, y, z, w, h, lit = false) {
  const M = lit ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 4, 4), patch(new M({ map: tex, transparent: true, alphaTest: 0.5 })));
  m.position.set(x, y, z); m.frustumCulled = false; scene.add(m); return m;
}
function sign(scene, text, x, y, z, bg = '#fff6e0', fg = '#1a1423', size = 1.25) {
  const px = 16, cv = document.createElement('canvas').getContext('2d'); cv.font = '20px "Jersey 10"';
  const w = Math.ceil(cv.measureText(text).width) + 12, h = 20;
  const t = canvasTex(w, h, (g) => {
    g.fillStyle = fg; g.fillRect(0, 0, w, h); g.fillStyle = bg; g.fillRect(1, 1, w - 2, h - 2);
    g.fillStyle = fg; g.font = '20px "Jersey 10"'; g.textBaseline = 'middle'; g.fillText(text, 6, h / 2 + 1);
  });
  return plane(scene, t, x, y, z, (w / px) * size, (h / px) * size);
}

// ---------- the town ----------
export function buildTown(scene, places) {
  const b = new Bucket(), glow = new Bucket(), anim = [], screen = { busy: false, ready: false };
  const solid = new Float32Array(W * H); // height of whatever blocks each tile, 0 when walkable
  const idx = (x, z) => { const i = Math.floor(x + W / 2), j = Math.floor(z + H / 2); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
  const block = (x, z, w, d, h) => {
    for (let i = x - w / 2 + 0.5; i < x + w / 2; i++) for (let j = z - d / 2 + 0.5; j < z + d / 2; j++) { const k = idx(i, j); if (k >= 0) solid[k] = Math.max(solid[k], h); }
  };
  const coast = (x, z) => 1 - (Math.pow(Math.abs(x) / 34, 2.6) + Math.pow(Math.abs(z) / 24, 2.6)) + (Math.sin(x * 0.5) + Math.cos(z * 0.6 + x * 0.2)) * 0.035;
  const onDock = (x, z) => Math.abs(x) < 1.5 && z > 18 && z < 28;

  // Paths: a main street, a cross street, and a spur to every door.
  const segs = [[0, 26, 0, -4.5, 1.6], [-29, 7.4, 29, 7.4, 1.1], [-29, -3.6, 29, -3.6, 1.1], [-11.5, -3.6, -11.5, 16, 0.9], [11.5, -3.6, 11.5, 16, 0.9]];
  for (const p of places) segs.push([p.x, p.z + p.d / 2, p.x, p.z + p.d / 2 + (p.id === 'curilo' ? 5 : 2.2), p.id === 'curilo' ? 3.4 : 0.9]);
  segs.push([-19, 16.2, -11.5, 16.2, 0.9], [11.5, 16.2, 19, 16.2, 0.9], [-11.5, 14.4, 11.5, 14.4, 0.9]);
  const pathAt = (x, z) => {
    let m = 9;
    for (const [x0, z0, x1, z1, r] of segs) {
      const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1)));
      m = Math.min(m, Math.max(Math.abs(x - x0 - dx * t), Math.abs(z - z0 - dz * t)) - r);
    }
    return m;
  };

  const ground = canvasTex(W * TILE, H * TILE, (g, w, h) => {
    const im = g.createImageData(w, h), put = (i, hex) => { im.data[i] = hex >> 16; im.data[i + 1] = (hex >> 8) & 255; im.data[i + 2] = hex & 255; im.data[i + 3] = 255; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = i / TILE - W / 2, z = j / TILE - H / 2, k = (j * w + i) * 4, c = coast(x, z), n = hash(i, j);
      if (c < 0) { put(k, ((j + Math.round(Math.sin(i * 0.2) * 1.5)) % 13 === 0 && hash(i >> 3, j) > 0.55) ? 0x8fd6f2 : c > -0.05 ? 0x6cc8ea : 0x3f9fd8); continue; }
      if (c < 0.07) { put(k, n > 0.93 ? 0xe2c58a : 0xf3dca4); continue; }
      const p = pathAt(x, z);
      if (p < 0) { const brick = (j % 8 === 0) || ((i + ((j >> 3) % 2) * 6) % 12 === 0); put(k, p > -0.12 ? 0xb98b5e : brick ? 0xdab98a : n > 0.96 ? 0xd9b482 : 0xe9cda0); continue; }
      const tx = i >> 4, tz = j >> 4, lx = i & 15, lz = j & 15, t = hash(tx, tz);
      let col = (tx + tz) % 2 ? 0x7ccb5a : 0x79c857;
      if (t > 0.6 && ((lx === 4 && lz > 5 && lz < 9) || (lx === 6 && lz > 3 && lz < 9) || (lx === 8 && lz > 5 && lz < 9))) col = 0x4fa03f;
      if (t < 0.07 && Math.abs(lx - 8) + Math.abs(lz - 8) < 3) col = Math.abs(lx - 8) + Math.abs(lz - 8) < 1 ? 0xffe27a : t < 0.035 ? 0xff7d7d : 0xffffff;
      put(k, col);
    }
    g.putImageData(im, 0, 0);
  });
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(W, H, 76, 60), patch(new THREE.MeshLambertMaterial({ map: ground })));
  gm.rotation.x = -Math.PI / 2; gm.receiveShadow = true; gm.frustumCulled = false; scene.add(gm);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400, 60, 60), patch(new THREE.MeshLambertMaterial({ color: 0x3f9fd8 })));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -0.06; sea.frustumCulled = false; scene.add(sea);

  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = i - W / 2 + 0.5, z = j - H / 2 + 0.5; if (coast(x, z) < 0.04 && !onDock(x, z)) solid[j * W + i] = 0.1; }
  for (let z = 18; z < 28; z += 0.5) box(b, 0, 0.05, z + 0.25, 3, 0.14, 0.42, z % 1 ? '#a8754a' : '#b98355');
  for (const z of [22, 25, 27.6]) for (const s of [-1.5, 1.5]) box(b, s, -0.5, z, 0.3, 1.5, 0.3, '#7a5233');

  const win = (x, y, z, w, h, col = '#ffe9a8') => { box(b, x, y - 0.1, z, w + 0.2, h + 0.2, 0.1, '#4a3a4a'); box(glow, x, y, z + 0.04, w, h, 0.1, col); };
  const door = (x, z, col = '#7a4a2f', w = 1.3, h = 2.1) => { box(b, x, 0, z, w + 0.3, h + 0.15, 0.16, '#3b2a33'); box(b, x, 0, z + 0.06, w, h, 0.16, col); box(b, x + w * 0.3, h * 0.45, z + 0.16, 0.12, 0.12, 0.1, '#ffd35c'); box(b, x, 0, z + 0.5, w + 0.6, 0.12, 0.9, '#c9b8a4'); };

  const make = {
    curilo({ x, z, d }) { // a Curilo Pocket the size of a town hall
      const f = z + d / 2, body = '#f4f1ea';
      box(b, x, 0, z, 17, 0.6, d + 0.6, '#c9b8a4');
      box(b, x, 0.6, z, 16, 8.6, d, body); box(b, x, 1.2, z, 17, 7.4, d, body); // stepped corners
      box(b, x - 5.6, 9.2, z, 3.2, 0.5, d * 0.7, '#dcd6cb'); box(b, x + 5.6, 9.2, z, 3.2, 0.5, d * 0.7, '#dcd6cb'); // shoulder buttons
      box(b, x, 2.75, f, 8.6, 6.1, 0.2, '#1a1423');
      const icons = ['#ff8b6b', '#ffc93c', '#57c84d', '#3d7dff', '#b37bff', '#ff7fc0', '#3fc7c0', '#ffa93c'];
      const tex = screen.tex = canvasTex(GW, GH, () => {}); // the game draws here at full size, everything else at half
      screen.mesh = plane(scene, tex, x, 5.8, f + 0.14, 8, 5.5, true);
      anim.push((t) => { // little home screen, and every few seconds a game
        if (screen.busy) return; const { g } = tex.userData, w = GW / 2, h = GH / 2, k = Math.floor(t * 6); if (tex.userData.k === k) return; tex.userData.k = k;
        g.setTransform(2, 0, 0, 2, 0, 0); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
        if (t % 12 < 6) {
          g.fillStyle = '#5a55d6'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '20px "Jersey 10"'; g.fillText('Curilo', 8, 17);
          const sel = Math.floor(t * 1.5) % 8;
          icons.forEach((c, i) => { const X = 8 + (i % 4) * 29, Y = 24 + (i >> 2) * 30; if (i === sel) { g.fillStyle = '#fff'; g.fillRect(X - 2, Y - 2, 29, 29); } g.fillStyle = c; g.fillRect(X, Y, 25, 25); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(X + 8, Y + 7, 9, 9); });
        } else {
          g.fillStyle = '#8fd3ff'; g.fillRect(0, 0, w, h); g.fillStyle = '#57c84d'; g.fillRect(0, 66, w, 22); g.fillStyle = '#3a9a3a'; g.fillRect(0, 66, w, 3);
          const X = ((t * 26) % 150) - 12, Y = 54 - Math.abs(Math.sin(t * 4)) * 22; g.fillStyle = '#ff5d3a'; g.fillRect(X, Y, 11, 12); g.fillStyle = '#1a1423'; g.fillRect(X + 7, Y + 3, 2, 3);
          g.fillStyle = '#ffc93c'; for (let i = 0; i < 4; i++) g.fillRect(20 + i * 30, 34 + ((i * 7) % 12), 6, 6); g.fillStyle = '#1a1423'; g.font = '20px "Jersey 10"'; g.fillText(screen.ready ? 'Press A to play' : '7 x 8 = ?', screen.ready ? 16 : 36, 18);
        }
        g.setTransform(1, 0, 0, 1, 0, 0); tex.needsUpdate = true;
      });
      const L = x - 6.35, R = x + 6.35;
      box(b, L, 6.0, f + 0.15, 2.4, 0.85, 0.35, '#dcd6cb'); box(b, L, 5.22, f + 0.15, 0.85, 2.4, 0.35, '#dcd6cb');
      [['#ff5d3a', 0.95, 0], ['#dcd6cb', 0, -0.95], ['#dcd6cb', 0, 0.95], ['#dcd6cb', -0.95, 0]].forEach(([c, dx, dy]) => cyl(b, R + dx, 6.4 + dy, f, 0.46, 0.42, 0.45, c, 10, 'z'));
      for (const s of [L, R]) { cyl(glow, s, 2.9, f, 1.15, 1.1, 0.12, '#9fe8ff', 14, 'z'); cyl(b, s, 2.9, f, 0.85, 0.75, 0.5, '#dcd6cb', 14, 'z'); }
      door(x, f, '#ff5d3a', 1.7, 2.2);
      const s = sign(scene, 'CURILO', x, 10.6, z + 0.6, '#ffc93c', '#1a1423', 1.9); s.userData.keep = true;
      box(b, x - 2.4, 9.2, z + 0.3, 0.25, 1, 0.25, '#4a3a4a'); box(b, x + 2.4, 9.2, z + 0.3, 0.25, 1, 0.25, '#4a3a4a');
    },
    studio({ x, z, w, d }) { // workshop shaped like an arcade cabinet, with a ball run on the side
      const f = z + d / 2;
      box(b, x, 0, z, w, 4, d, '#3a3f8f'); box(b, x, 4, z - 0.5, w, 2.6, d - 1, '#2e3274'); box(b, x, 6.6, z, w + 0.4, 0.7, d + 0.4, '#ffc93c');
      box(b, x, 3.7, f + 0.3, w - 0.6, 0.35, 1.2, '#1a1423');
      ['#ff5d3a', '#57c84d', '#3d7dff'].forEach((c, i) => cyl(b, x + 0.6 + i * 0.9, 4.05, f + 0.35, 0.28, 0.25, 0.2, c, 8));
      box(b, x - 2, 4.05, f + 0.35, 0.2, 0.8, 0.2, '#c9c9d6'); cyl(b, x - 2, 4.8, f + 0.35, 0.35, 0.35, 0.5, '#ff5d3a', 8);
      win(x, 4.7, z + d / 2 - 1, w - 1.6, 1.5, '#7dffb0'); door(x, f, '#ff7fc0'); win(x - 2.6, 1.1, f, 1.3, 1.3); win(x + 2.6, 1.1, f, 1.3, 1.3);
      sign(scene, 'STUDIO', x, 7.9, z + d / 2, '#1a1423', '#7dffb0');
    },
    lee({ x, z, w, d }) { // schoolhouse with a bell, and a flag for each of the four locations
      const f = z + d / 2;
      box(b, x, 0, z, w, 3.6, d, '#d8674d'); box(b, x, 0, z, w + 0.2, 0.5, d + 0.2, '#8f3f33'); gable(b, x, 3.6, z, w + 0.8, 2, d + 0.8, '#5b6478', '#d8674d');
      box(b, x, 3.6, f - 0.9, 2.4, 2.6, 2, '#f3e6d0'); gableZ(b, x, 6.2, f - 0.9, 2.8, 1.4, 2.4, '#5b6478', '#f3e6d0'); cyl(b, x, 4.7, f + 0.1, 0.45, 0.2, 0.7, '#ffc93c', 8);
      door(x, f, '#2f6b52', 1.6); for (const s of [-3.2, -1.9, 1.9, 3.2]) win(x + s, 1.2, f, 0.9, 1.4);
      [-3.8, -2.6, 2.6, 3.8].forEach((s, i) => { box(b, x + s, 4.6, z, 0.12, 2.6, 0.12, '#4a3a4a'); box(b, x + s + 0.5, 6.4, z, 0.9, 0.6, 0.08, ['#ffc93c', '#57c84d', '#3d7dff', '#ff7fc0'][i]); });
      sign(scene, 'LEE EDUCATION', x, 3.25, f + 0.3);
    },
    eyongdj({ x, z, w, d }) { // cafe with speakers on the roof
      const f = z + d / 2;
      box(b, x, 0, z, w, 3.4, d, '#f3e3cd'); box(b, x, 3.4, z, w + 0.4, 0.4, d + 0.4, '#6b4a3a');
      for (let i = 0; i < 7; i++) box(b, x - w / 2 + 0.5 + i, 2.5, f + 0.6, 1, 0.25, 1.4, i % 2 ? '#fffdf5' : '#e8643c');
      win(x - 2, 0.9, f, 2.2, 1.4); win(x + 2.2, 0.9, f, 1.8, 1.4); door(x + 0.4, f, '#6b4a3a', 1.1);
      for (const s of [-2.2, 2.2]) { box(b, x + s, 3.8, z, 1.7, 2.4, 1.4, '#2b2333'); cyl(b, x + s, 4.6, z + 0.7, 0.6, 0.45, 0.15, '#8c8c9c', 10, 'z'); cyl(b, x + s, 5.6, z + 0.7, 0.32, 0.22, 0.12, '#8c8c9c', 8, 'z'); }
      ['#3d7dff', '#57c84d', '#fffdf5', '#e8643c'].forEach((c, i) => cyl(b, x - 1 + i * 0.68, 3.8, z + 0.9, 0.26, 0.26, 0.5, c, 8));
      for (const s of [-2.6, 3]) { cyl(b, x + s, 0, f + 2.1, 0.1, 0.1, 0.8, '#4a3a4a', 6); cyl(b, x + s, 0.8, f + 2.1, 0.6, 0.6, 0.1, '#fffdf5', 10); }
      sign(scene, 'EYONGDJ', x, 4.75, z + 1.7, '#1a1423', '#fff6e0');
    },
    library({ x, z, w, d }) { // two giant books leaning into a roof
      const f = z + d / 2;
      box(b, x, 0, z, w, 3, d, '#e9dcc3'); for (const s of [-2.6, 2.6]) cyl(b, x + s, 0, f + 0.3, 0.3, 0.26, 3, '#fffdf5', 8);
      gable(b, x, 3, z, w + 1, 2.2, d + 1.2, '#3c6e9e', '#fffdf5'); gable(b, x, 2.8, z, w + 0.7, 2.1, d + 0.9, '#fffdf5');
      door(x, f, '#3c6e9e', 1.4); win(x - 1.7, 1, f, 1, 1.4); win(x + 1.7, 1, f, 1, 1.4); sign(scene, 'ESSAYS', x, 3.4, f + 1.0);
    },
    house({ x, z, w, d }) {
      const f = z + d / 2;
      box(b, x, 0, z, w, 2.8, d, '#fff1d6'); gable(b, x, 2.8, z, w + 1, 2.2, d + 1, '#e0563f', '#fff1d6'); box(b, x + 1.8, 3.6, z - 0.6, 0.8, 1.9, 0.8, '#b0785a');
      door(x, f, '#3d7dff'); win(x - 1.9, 1, f, 1.1, 1.1); win(x + 1.9, 1, f, 1.1, 1.1); for (const s of [-1.9, 1.9]) { box(b, x + s, 0.6, f + 0.2, 1.4, 0.3, 0.4, '#7a4a2f'); box(b, x + s, 0.9, f + 0.2, 1.3, 0.25, 0.35, '#ff7d7d'); }
      box(b, x + 3.6, 0, f + 0.8, 0.15, 1, 0.15, '#7a5233'); box(b, x + 3.6, 1, f + 0.8, 0.5, 0.45, 0.8, '#ff5d3a');
    },
    footlib({ x, z, w, d }) { // picture house
      const f = z + d / 2;
      box(b, x, 0, z, w, 4.2, d, '#7a2f4d'); box(b, x, 4.2, z, 3, 1.4, d, '#8f3a5c'); box(b, x, 2.5, f + 0.7, w - 0.6, 0.9, 1.6, '#ffc93c');
      for (let i = 0; i < 9; i++) box(glow, x - 2.8 + i * 0.7, 2.3, f + 1.4, 0.24, 0.2, 0.2, '#fff6c0');
      door(x - 0.8, f, '#ffc93c', 1.1); door(x + 0.8, f, '#ffc93c', 1.1); win(x - 2.6, 0.8, f, 1, 1.4, '#bfe6ff'); win(x + 2.6, 0.8, f, 1, 1.4, '#bfe6ff');
      const reel = new THREE.Group(), rb = new Bucket(); cyl(rb, 0, 0, 0, 1.2, 1.2, 0.3, '#d9d9e6', 12, 'z'); for (let i = 0; i < 5; i++) cyl(rb, Math.cos(i * 1.257) * 0.7, Math.sin(i * 1.257) * 0.7, 0.05, 0.26, 0.26, 0.3, '#2b2333', 8, 'z');
      reel.add(rb.mesh(lambert)); reel.position.set(x, 6.4, z + 0.4); scene.add(reel); anim.push((t) => { reel.rotation.z = -t * 0.8; });
      sign(scene, 'FOOTLIB', x, 2.98, f + 1.55, '#ffc93c');
    },
    grandpa({ x, z, w, d }) { // small house under an enormous TV aerial
      const f = z + d / 2;
      box(b, x, 0, z, w, 2.6, d, '#cfe6c8'); gable(b, x, 2.6, z, w + 1.2, 1.5, d + 1.2, '#2f7a6b', '#cfe6c8'); door(x + 1.6, f, '#c0392b', 1.1);
      const tex = canvasTex(40, 28, () => {}); box(b, x - 1.2, 0.7, f, 2.5, 1.8, 0.2, '#4a3a4a'); plane(scene, tex, x - 1.2, 1.6, f + 0.13, 2.2, 1.5, true);
      anim.push((t) => { const k = Math.floor(t * 2); if (tex.userData.k === k) return; tex.userData.k = k; const { g } = tex.userData, c = ['#ff5d3a', '#3d7dff', '#57c84d', '#ffc93c'][k >> 2 & 3]; g.fillStyle = c; g.fillRect(0, 0, 40, 28); g.fillStyle = '#fff'; g.beginPath(); g.arc(20, 11, 6, 0, 7); g.fill(); g.fillRect(11, 19, 18, 9); g.fillStyle = '#1a1423'; g.fillRect(17, 10, 2, 2); g.fillRect(22, 10, 2, 2); g.fillRect(18, 14, 4, k % 2 ? 1 : 2); tex.needsUpdate = true; });
      box(b, x + 1, 3.5, z, 0.15, 3.4, 0.15, '#8c8c9c'); [2.6, 2, 1.4].forEach((s, i) => box(b, x + 1, 5.4 + i * 0.6, z, s, 0.12, 0.12, '#8c8c9c'));
      for (let i = 0; i < 4; i++) { box(b, x - 2.4 + i * 0.75, 0, f + 1, 0.55, 0.4, 0.55, '#a8553a'); box(b, x - 2.4 + i * 0.75, 0.4, f + 1, 0.45, 0.5, 0.45, i % 2 ? '#4fa03f' : '#ff7d7d'); }
    },
    treehouse({ x, z }) {
      box(b, x, 0, z, 1.8, 4.4, 1.8, '#7a5233'); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1]]) box(b, x + dx, 0, z + dz, 0.7, 0.7, 0.7, '#6b4629');
      box(b, x, 4.2, z, 6, 0.3, 5, '#b98355'); box(b, x - 0.4, 4.5, z, 3.6, 2.2, 3, '#d99a5b'); gable(b, x - 0.4, 6.7, z, 4.4, 1.5, 3.8, '#3d7dff', '#d99a5b');
      win(x - 1.3, 5.1, z + 1.5, 0.9, 0.9); win(x + 0.5, 5.1, z + 1.5, 0.9, 0.9); for (let i = 0; i < 9; i++) box(b, x + 2.1, 0.3 + i * 0.45, z + 2.3, 0.9, 0.12, 0.12, '#e0b27c');
      for (const s of [1.7, 2.5]) box(b, x + s, 0, z + 2.3, 0.1, 4.4, 0.1, '#c08a55'); for (let i = 0; i < 7; i++) box(b, x - 2.9 + i * 0.97, 4.5, z + 2.4, 0.12, 0.7, 0.12, '#e0b27c'); box(b, x, 5.1, z + 2.4, 6, 0.12, 0.14, '#e0b27c');
      for (const [dx, y, dz, s, c] of [[-2.8, 6, -1.6, 3, '#3f8f45'], [2.6, 6.2, -1.4, 3.2, '#4fa552'], [0, 7.8, -1.8, 3.4, '#5cb85c'], [3, 5.2, 0.6, 1.8, '#5cb85c'], [-3.1, 5.4, 0.6, 1.6, '#4fa552']]) box(b, x + dx, y, z + dz, s, s * 0.8, s, c);
      sign(scene, 'WORKTREES', x - 0.4, 3.4, z + 2.62);
    },
    groundwork({ x, z, w, d }) { // a dig: excavated pit, crane, and evidence laid out in trays
      const f = z + d / 2; box(b, x, 0, z, w, 0.35, d, '#a8754a'); box(b, x - 0.4, 0.36, z, w - 2, 0.05, d - 1.4, '#6b4629'); box(b, x - 0.4, 0.42, z, w - 3.4, 0.03, d - 2.6, '#4a2f1d');
      for (let i = 0; i < 7; i++) { box(b, x + 2.1, i * 0.85, z - 1.4, 0.7, 0.75, 0.7, i % 2 ? '#ffc93c' : '#1a1423'); }
      box(b, x - 0.1, 5.9, z - 1.4, 5.6, 0.45, 0.5, '#ffc93c'); box(b, x - 2.4, 3, z - 1.4, 0.08, 2.9, 0.08, '#1a1423');
      const hook = new Bucket(); box(hook, 0, 0, 0, 1.1, 1.1, 1.1, '#fffdf5'); box(hook, 0, 0.35, 0.5, 0.6, 0.3, 0.2, '#ff5d3a'); const hk = hook.mesh(lambert); scene.add(hk); anim.push((t) => { hk.position.set(x - 2.4, 1.9 + Math.sin(t) * 0.15, z - 1.4); hk.rotation.y = Math.sin(t * 0.6) * 0.4; });
      ['#57c84d', '#ffc93c', '#ff5d3a'].forEach((c, i) => { box(b, x - 1.9 + i * 1.5, 0.35, f - 0.5, 1.1, 0.3, 0.7, '#e0b27c'); box(b, x - 1.9 + i * 1.5, 0.65, f - 0.5, 0.7, 0.2 + (2 - i) * 0.25, 0.4, c); });
      sign(scene, 'GROUNDWORK', x, 1.9, f + 0.05); for (const s of [-1.9, 1.9]) box(b, x + s, 0, f, 0.16, 1.4, 0.16, '#7a5233');
    },
    givemap({ x, z }) { // lighthouse with a searchlight
      const cols = ['#fffdf5', '#e0563f']; for (let i = 0; i < 6; i++) cyl(b, x, i * 1.1, z, 1.9 - i * 0.16, 1.9 - (i + 1) * 0.16, 1.1, cols[i % 2], 12);
      cyl(b, x, 6.6, z, 1.5, 1.5, 0.25, '#4a3a4a', 12); cyl(glow, x, 6.85, z, 0.75, 0.75, 1.2, '#fff2a8', 10); cyl(b, x, 8.05, z, 1.2, 0.05, 1.1, '#4a3a4a', 12); door(x, z + 1.85, '#4a3a4a', 1.1);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(1.8, 11, 10, 1, true), patch(new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })));
      beam.geometry.translate(0, -5.5, 0); beam.geometry.rotateZ(Math.PI / 2); beam.position.set(x, 7.4, z); beam.frustumCulled = false; scene.add(beam); anim.push((t) => { beam.rotation.y = t * 0.7; });
      sign(scene, 'GIVEMAP', x, 3.2, z + 2.0);
    },
    pyreel({ x, z, d }) { // a phone playing a video ad, and a bar on the roof for each part of it: the one doing the work jumps
      const f = z + d / 2, X = x + 1.5, Q = x - 2.1, cols = ['#ffc93c', '#ff8b3d', '#ff5d3a', '#ff7fc0', '#b37bff'], work = [2, 0.8, 1.4, 1.1, 1.7];
      box(b, X, 0, z, 4.6, 3.2, d, '#4a2f78'); box(b, X, 3.2, z, 5, 0.4, d + 0.4, '#2e1c4f'); door(X + 1.1, f, '#ff5d3a', 1.2); win(X - 1, 0.9, f, 1.7, 1.2);
      for (let i = 0; i < 6; i++) box(b, X - 1.92 + i * 0.77, 2.45, f + 0.45, 0.77, 0.4, 0.9, i % 2 ? '#1a1423' : '#fffdf5'); // clapperboard awning
      box(b, Q, 0, f - 0.7, 3.4, 0.5, 1.8, '#2e1c4f'); box(b, Q, 0.7, f - 0.7, 2.8, 5.4, 0.8, '#f4f1ea'); box(b, Q, 0.5, f - 0.7, 2.5, 5.8, 0.8, '#f4f1ea'); box(b, Q, 0.8, f - 0.28, 2.44, 5.2, 0.1, '#1a1423');
      const tex = canvasTex(48, 112, () => {}); plane(scene, tex, Q, 3.4, f - 0.14, 2.2, 4.95, true);
      const bars = cols.map((c, i) => { const k = new Bucket(); box(k, 0, 0, 0, 0.66, 1, 0.9, c); const m = k.mesh(glowMat); m.castShadow = true; m.position.set(X - 1.72 + i * 0.86, 3.6, z - 0.1); scene.add(m); return m; });
      const S = 1.8, part = (t) => Math.floor(t / S) % 5;
      anim.push((t) => {
        const n = part(t), into = (t / S) % 1;
        bars.forEach((m, i) => { m.scale.y = work[i] * (i === n ? 1.2 + Math.abs(Math.sin(t * 7)) * 0.35 : 0.75); });
        const k = Math.floor(t * 8); if (tex.userData.k === k) return; tex.userData.k = k;
        const { g, w, h } = tex.userData, ink = '#1a1423', r = (c, ...a) => { g.fillStyle = c; g.fillRect(...a.map(Math.round)); }, say = (s, y, c = ink) => { g.fillStyle = c; g.fillText(s, Math.round((w - g.measureText(s).width) / 2), y); };
        g.font = '20px "Jersey 10"'; r(cols[n], 0, 0, w, h); const up = Math.round(Math.sin(t * 9) * 2);
        const shoe = (y) => { r('#fffdf5', 9, y, 12, 16); r('#fffdf5', 9, y + 8, 30, 10); r('#ff5d3a', 14, y + 8, 14, 4); r(ink, 8, y + 18, 32, 4); };
        if (n === 0) { say('WAIT', 40 + up); say('!!!', 60 + up); }
        else if (n === 1) shoe(36 + up);
        else if (n === 2) { r('#ffffff66', 0, 66, w, 3); shoe(43 - Math.abs(Math.sin(t * 5)) * 16); }
        else if (n === 3) { r('#fffdf5', 5, 28, 38, 34); say('5/5', 45); for (let i = 0; i < 5; i++) r('#ff8b3d', 8 + i * 7, 52, 5, 5); }
        else { shoe(24); r(k % 4 < 2 ? '#fffdf5' : '#ffc93c', 4, 58, 40, 19); say('SHOP', 73); }
        r(ink, 0, 90, w, 22); cols.forEach((c, i) => { const H = work[i] * 5.5; r(c, 3 + i * 9, 107 - H, 7, H); }); r('#fffdf5', 3 + (n + into) * 9, 92, 1, 18);
        tex.needsUpdate = true;
      });
      sign(scene, 'PYREEL', X, 3.3, f + 0.3, '#1a1423', '#ffc93c', 0.95);
    },
  };

  const lambert = patch(new THREE.MeshLambertMaterial({ vertexColors: true })), glowMat = patch(new THREE.MeshBasicMaterial({ vertexColors: true }));
  for (const p of places) { make[p.id](p); block(p.x, p.z, p.w, p.d, p.h); p.door = { x: p.x, z: p.z + p.d / 2 + 1.1 }; }

  // Trees and bushes wherever there's free grass, thicker towards the edges.
  const near = (x, z, m) => places.some((p) => Math.abs(x - p.x) < p.w / 2 + m && z > p.z - p.d / 2 - m && z < p.z + p.d / 2 + m + 0.8);
  for (let j = 2; j < H - 2; j += 2) for (let i = 2; i < W - 2; i += 2) {
    const x = i - W / 2 + 0.5, z = j - H / 2 + 0.5, c = coast(x, z), r = rnd(); if (c < 0.1 || pathAt(x, z) < 0.7 || near(x, z, 1.4) || places.some((p) => Math.abs(x - p.x) < Math.max(2, p.w * 0.4) && z > p.z && z < p.z + p.d / 2 + (p.id === 'pyreel' ? 11 : 6))) continue; // keep the view of every door clear
    if (r < (c < 0.35 ? 0.62 : 0.13)) {
      const s = 0.85 + rnd() * 0.4, pine = rnd() > 0.55;
      if (Math.abs(x) < 6 && z > 9) continue; // the first thing you see is E-Yong, not a tree
      box(b, x, 0, z, 0.5, 1.1, 0.5, '#7a5233');
      if (pine) [[2.3, 0.9], [1.7, 1.9], [1, 2.9]].forEach(([w, y], k) => box(b, x, y * s, z, w * s, 1.05 * s, w * s, ['#2f7a4a', '#378a52', '#43a05f'][k]));
      else { box(b, x, 1 * s, z, 2.1 * s, 1.5 * s, 2.1 * s, '#4a9e4a'); box(b, x, 2.4 * s, z, 1.5 * s, 0.7 * s, 1.5 * s, '#5cb85c'); if (rnd() > 0.7) for (let q = 0; q < 3; q++) box(b, x - 0.6 + q * 0.6, (1.3 + (q % 2) * 0.5) * s, z + 1.06 * s, 0.25, 0.25, 0.1, '#ff5d3a'); }
      block(x, z, 1, 1, 3.4);
    } else if (r > 0.95) { box(b, x, 0, z, 1.1, 0.7, 0.9, '#5cb85c'); block(x, z, 1, 1, 0.7); }
  }
  // Lamps along the main street
  for (const z of [-1, 4.4, 10, 17]) for (const s of [-2.7, 2.7]) { if (z === 10 && s > 0) continue; box(b, s, 0, z, 0.2, 2.6, 0.2, '#3b2a33'); box(glow, s, 2.6, z, 0.5, 0.5, 0.5, '#ffe9a8'); box(b, s, 3.1, z, 0.7, 0.15, 0.7, '#3b2a33'); block(s, z, 1, 1, 2.6); }

  const main = b.mesh(lambert); scene.add(main);
  const gmesh = glow.mesh(glowMat); gmesh.castShadow = false; scene.add(gmesh);

  // One cartridge near each building, tucked round a side. They glow a little, so dusk doesn't hide them.
  const carts = places.map((p, i) => {
    const [x, z] = p.cart, k = new Bucket(), c = ['#ff5d3a', '#3a3f8f', '#2f6b52', '#e8643c', '#3c6e9e', '#3d7dff', '#7a2f4d', '#2f7a6b', '#b36a2e', '#8a5a34', '#e0563f', '#6b3fa8'][i % 12];
    box(k, 0, 0, 0, 0.8, 0.72, 0.2, c); box(k, 0, 0.72, 0, 0.62, 0.14, 0.2, c); box(k, 0, 0.2, 0, 0.58, 0.44, 0.24, '#fffdf5'); box(k, 0, 0.28, 0, 0.34, 0.26, 0.28, '#ffc93c'); for (const s of [-0.2, 0, 0.2]) box(k, s, -0.06, 0, 0.12, 0.08, 0.14, '#ffd35c');
    const g = k.mesh(glowMat); g.position.set(x, 0.5, z); scene.add(g); return { id: p.id, x, z, g };
  });

  // Clouds
  const cb = []; for (let i = 0; i < 12; i++) { const k = new Bucket(), w = 6 + rnd() * 8; box(k, 0, 0, 0, w, 1.6, 4, '#ffffff'); box(k, w * 0.1, 1.4, 0, w * 0.55, 1.5, 3, '#ffffff'); const m = k.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.castShadow = m.receiveShadow = false; const a = (i / 12) * 6.28; m.position.set(Math.cos(a) * 95, 24 + rnd() * 16, Math.sin(a) * 95); m.lookAt(0, m.position.y, 0); scene.add(m); cb.push(m); }

  return {
    anim, glowMat, clouds: cb, carts, screen,
    height: (x, z) => { const k = idx(x, z); return k < 0 ? 99 : solid[k]; },
    free(x, z, r = 0.32) { for (const dx of [-r, r]) for (const dz of [-r, r]) { const k = idx(x + dx, z + dz); if (k < 0 || solid[k] > 0) return false; } return true; },
  };
}

// ---------- people and the dog ----------
export function person(scene, { hair, skin, top, legs, bag }) {
  const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true })), g = new THREE.Group(), part = (fn, x = 0, y = 0) => { const k = new Bucket(); fn(k); const m = k.mesh(mat); m.position.set(x, y, 0); g.add(m); return m; };
  part((k) => { box(k, 0, 0.55, 0, 0.62, 0.62, 0.38, top); box(k, 0, 1.15, 0, 0.66, 0.56, 0.56, skin); box(k, 0, 1.52, -0.03, 0.74, 0.28, 0.64, hair); box(k, 0, 1.2, -0.27, 0.74, 0.4, 0.14, hair); box(k, -0.15, 1.32, 0.28, 0.09, 0.14, 0.03, '#1a1423'); box(k, 0.15, 1.32, 0.28, 0.09, 0.14, 0.03, '#1a1423'); if (bag) box(k, 0, 0.62, -0.3, 0.5, 0.5, 0.26, bag); });
  const L = [-0.17, 0.17].map((x) => part((k) => { box(k, 0, -0.55, 0, 0.26, 0.55, 0.3, legs); box(k, 0, -0.56, 0.04, 0.28, 0.14, 0.4, '#fffdf5'); }, x, 0.56));
  const A = [-0.41, 0.41].map((x) => part((k) => { box(k, 0, -0.5, 0, 0.2, 0.52, 0.26, top); box(k, 0, -0.6, 0, 0.18, 0.14, 0.22, skin); }, x, 1.12));
  scene.add(g);
  return { g, walk(t, on) { const s = on ? Math.sin(t * 13) * 0.75 : 0; L[0].rotation.x = s; L[1].rotation.x = -s; A[0].rotation.x = -s; A[1].rotation.x = s; } };
}
export function dog(scene) { // Mikey, a white maltese
  const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true })), g = new THREE.Group(), part = (fn, x = 0, y = 0, z = 0) => { const k = new Bucket(); fn(k); const m = k.mesh(mat); m.position.set(x, y, z); g.add(m); return m; };
  part((k) => { box(k, 0, 0.25, 0, 0.46, 0.42, 0.8, '#fffdf8'); box(k, 0, 0.5, 0.48, 0.5, 0.46, 0.44, '#ffffff'); box(k, 0, 0.55, 0.74, 0.26, 0.2, 0.16, '#f3ece0'); box(k, 0, 0.66, 0.83, 0.12, 0.09, 0.05, '#1a1423'); for (const s of [-1, 1]) { box(k, s * 0.13, 0.76, 0.71, 0.08, 0.09, 0.03, '#1a1423'); box(k, s * 0.3, 0.5, 0.46, 0.14, 0.42, 0.24, '#efe6d6'); } box(k, 0, 0.44, 0.27, 0.5, 0.1, 0.1, '#ff5d3a'); });
  const tail = part((k) => box(k, 0, 0, 0, 0.18, 0.4, 0.18, '#ffffff'), 0, 0.55, -0.42);
  const L = [[-0.14, 0.26], [0.14, 0.26], [-0.14, -0.26], [0.14, -0.26]].map(([x, z]) => part((k) => box(k, 0, -0.28, 0, 0.14, 0.28, 0.16, '#efe6d6'), x, 0.28, z));
  scene.add(g);
  return { g, walk(t, on) { L.forEach((m, i) => { m.rotation.x = on ? Math.sin(t * 17 + (i % 3 ? 0 : 3.14)) * 0.7 : 0; }); tail.rotation.z = Math.sin(t * 14) * 0.5; } };
}

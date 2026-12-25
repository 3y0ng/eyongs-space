// One full-screen pass that does the lens, the inks and the tape. Order: lens, tape, outline, light, colour, dots, screen.
import * as THREE from 'three';
export const PALETTES = {
  full: { mode: 0 }, '16-bit': { mode: 1 },
  cartridge: { mode: 2, colors: ['#1a1423', '#3b2a4a', '#6b3f4f', '#a8553a', '#d8674d', '#ff8b6b', '#ffc93c', '#ffe9a8', '#fffdf5', '#e9cda0', '#b98355', '#7a5233', '#24584a', '#378a52', '#5cb85c', '#9ede6a', '#28407a', '#3d7dff', '#5fb4e8', '#a5e0f5', '#8c8c9c', '#c9b8a4', '#7a2f6d', '#ff7fc0'] },
  green: { mode: 3, colors: ['#0f380f', '#306230', '#8bac0f', '#c4d62a'] },
  print: { mode: 4, colors: ['#f6efdc', '#ff5a47', '#1f4fa8', '#ffd23f'] },
  ink: { mode: 3, colors: ['#14121f', '#14121f', '#f4efe2', '#f4efe2'] },
};
export function postMaterial() {
  const f = (v) => ({ value: v });
  return new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { tex: f(null), dep: f(null), res: f(new THREE.Vector2()), outRes: f(new THREE.Vector2()), aspect: f(1), time: f(0), hv: f(0.5), persp: f(1), near: f(0.1), far: f(400), night: f(0), mode: f(0), pal: f(Array.from({ length: 24 }, () => new THREE.Color())), palN: f(24), fisheye: f(0), outline: f(0), vhs: f(0), dots: f(0), crt: f(0), glow: f(0) },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
    varying vec2 vUv; uniform sampler2D tex, dep; uniform vec2 res, out_; uniform float aspect, time, hv, persp, near, far, night, fisheye, outline, vhs, dots, crt, glow; uniform int mode, palN; uniform vec3 pal[24];
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    float bayer(vec2 p){ ivec2 i = ivec2(mod(p, 4.)); int k = i.x + i.y * 4; float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[k] + .5) / 16. - .5; }
    vec3 srgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); }
    vec2 lens(vec2 uv, out float mask){
      mask = 1.; if (fisheye < .01) return uv;
      vec2 c = (uv * 2. - 1.) * vec2(aspect, 1.); float r = length(c), R = min(1., aspect), rr = r; vec2 s;
      if (persp > .5) { float th = min(r / mix(1., aspect < 1. ? 1. : 1.17, fisheye) * hv, 1.4); s = mix(c, c / max(r, 1e-4) * tan(th) / tan(hv), fisheye); }
      else { float q = r / R; s = c * mix(1., (.62 + .42 * q * q), fisheye); }
      float rim = mix(2.6, persp > .5 ? 1.16 : R, smoothstep(.55, 1., fisheye)); if (aspect < 1. && persp > .5) rim = mix(2.6, 1.0, smoothstep(.55, 1., fisheye));
      { float e = length(vec2(aspect, 1.)), k = persp > .5 ? tan(min(e / mix(1., aspect < 1. ? 1. : 1.17, fisheye) * hv, 1.4)) / tan(hv) / e : .62 + .42 * e * e / (R * R); s /= mix(max(1., mix(1., k, fisheye)), 1., smoothstep(.55, .8, fisheye)); }
      mask = 1. - smoothstep(rim - .035, rim, r); vec2 o = s / vec2(aspect, 1.);
      mask *= step(abs(o.x), 1.) * step(abs(o.y), 1.); return o * .5 + .5;
    }
    vec3 get(vec2 uv){ return texture2D(tex, uv).rgb; }
    float dist(vec2 uv){ float d = texture2D(dep, uv).x; if (persp < .5) return d * (far - near); float z = d * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
    void main(){
      vec2 cell = floor(vUv * res), uv = (cell + .5) / res;
      if (vhs > 0.) { float j = hash(vec2(floor(uv.y * 240.), floor(time * 24.))) - .5; uv.x += j * .0022 * vhs; float roll = fract(uv.y + time * .13); uv.x += smoothstep(.985, 1., roll) * .02 * vhs * sin(uv.y * 300. + time * 40.); uv.x += smoothstep(.035, .0, uv.y) * .05 * vhs * (hash(vec2(floor(uv.y * 240.), time)) - .2); }
      float mask; vec2 p = lens(uv, mask); vec3 col = get(p);
      vec2 px = 1. / res;
      if (fisheye > .3 || vhs > 0.) { vec2 d = (p - .5) * (.006 * fisheye * dot(uv - .5, uv - .5) * 4.) + vec2(.0022 * vhs, 0.); col = vec3(get(p + d).r, col.g, get(p - d).b); }
      if (vhs > 0.) { vec3 bl = vec3(0.); for (int i = -3; i <= 3; i++) bl += get(p + vec2(float(i) * 1.6 / 400., 0.)); bl /= 7.; float y0 = dot(col, vec3(.3,.59,.11)), y1 = dot(bl, vec3(.3,.59,.11)); col = mix(col, bl + (y0 - y1), vhs); }
      if (glow > 0.) { vec3 g = vec3(0.); for (int i = 0; i < 20; i++) { float a = float(i) * 2.4, r = sqrt(float(i) + .5) * .0085; vec3 s = get(p + vec2(cos(a) / aspect, sin(a)) * r); g += max(s - .72, 0.) * (1. - float(i) / 26.); } col += g / 20. * glow * 3.4; }
      float edge = 0.;
      if (outline > 0.) {
        vec2 o = px * max(1., floor(res.y / 620.)); float d0 = dist(p), l = dist(p - vec2(o.x, 0.)), r = dist(p + vec2(o.x, 0.)), u = dist(p + vec2(0., o.y)), b = dist(p - vec2(0., o.y));
        float e = max(max(l, r), max(u, b)) - d0, lap = abs(l + r + u + b - 4. * d0); edge = d0 > far * .42 ? 0. : smoothstep(.35, .9, min(e, lap) / (persp > .5 ? .35 + d0 * .05 : 1.));
      }
      col = srgb(col);
      if (mode != 4) col = mix(col, vec3(.10, .08, .14), edge * outline);
      float by = bayer(cell), L = dot(col, vec3(.3, .59, .11));
      if (mode == 1) col = floor(clamp(col + by / 24., 0., 1.) * 24. + .5) / 24.;
      if (mode == 2) { vec3 c = clamp(col + by * .04, 0., 1.), best = vec3(0.); float bd = 9.; for (int i = 0; i < 24; i++) { if (i >= palN) break; vec3 q = srgb(pal[i]), e = (q - c) * vec3(1., 1.25, .85); float d = dot(e, e); if (d < bd) { bd = d; best = q; } } col = best; if (night > .5) col *= vec3(.86,.9,1.08); }
      if (mode == 3) { float t = clamp(pow(L, night > .5 ? .7 : 1.25) + by * .24, 0., .999); col = srgb(pal[int(t * 4.)]); }
      if (dots > 0. && mode != 4) { float s = max(4., out_.y / 190.); mat2 m = mat2(.79, -.61, .61, .79); vec2 q = m * gl_FragCoord.xy / s; float d = length(fract(q) - .5), k = sqrt(clamp(1. - dot(col, vec3(.3,.59,.11)), 0., 1.)) * .72; col = mix(col, col * (d < k ? .78 : 1.13), dots); }
      if (mode == 4) { // three spot inks on cream paper, slightly out of register
        float s = max(4., out_.y / 200.); vec3 c1 = col, c2 = srgb(get(p + vec2(1.6 / 900., 1. / 900.))), c3 = srgb(get(p - vec2(1.8 / 900., 0.)));
        float red = clamp((c1.r - c1.b) * .9 + (1. - c1.g) * .55 - c1.g * .1, 0., 1.), blu = clamp(1. - c2.r * .95 - .02, 0., 1.), yel = clamp((c3.g - c3.b) * 1.5 + (c3.r - c3.b) * .5, 0., 1.);
        vec2 f = gl_FragCoord.xy / s; vec2 q1 = mat2(.97,-.26,.26,.97) * f, q2 = mat2(.26,-.97,.97,.26) * f, q3 = f; vec3 v = vec3(length(fract(q1) - .5), length(fract(q2) - .5), length(fract(q3) - .5)) * 1.38;
        vec3 ink = vec3(red, blu, yel), hard = smoothstep(v - .08, v + .08, ink), flat_ = smoothstep(vec3(.3), vec3(.42), ink) * .92; ink = mix(flat_, hard, dots);
        col = srgb(pal[0]); col *= mix(vec3(1.), srgb(pal[3]), ink.z); col *= mix(vec3(1.), srgb(pal[1]), ink.x * .92); col *= mix(vec3(1.), srgb(pal[2]), ink.y * .92); col = mix(col, vec3(.1, .13, .32), edge * outline); col *= .965 + .05 * hash(floor(gl_FragCoord.xy / 2.));
      }
      if (vhs > 0.) { col = mix(col, (col - .5) * .9 + .53, vhs); col += (hash(cell + fract(time) * 91.) - .5) * .12 * vhs; col *= mix(vec3(1.), vec3(1.05, .99, .94), vhs); }
      if (crt > 0.) { float n = min(res.y, 300.), s = .5 + .5 * cos(fract(vUv.y * n) * 6.2832); col *= 1. - crt * .55 * s; col *= 1. + crt * .28; }
      if (fisheye > .3) { float r = length((uv * 2. - 1.) * vec2(aspect, 1.)); col *= 1. - smoothstep(.55, 1.25, r / max(1., min(aspect,1.15))) * .5 * fisheye; }
      gl_FragColor = vec4(mix(vec3(.035, .03, .045), col, mask), 1.);
    }`.replaceAll('out_', 'outRes'),
  });
}

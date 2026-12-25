// The prize for finding every cartridge: thirty seconds of times tables on Curilo's big screen.
// Each answer sits where a button is, so one press (d-pad, face button, arrow key or tap) picks it.
export const GW = 256, GH = 176;
const SPOTS = [[0, -1, 128, 92], [-1, 0, 72, 120], [1, 0, 184, 120], [0, 1, 128, 148]], CW = 50, CH = 26; // up, left, right, down
const LEN = 30, INK = '#1a1423', PAPER = '#fffdf5', GOLD = '#ffc93c', RED = '#d8401f', GREEN = '#2f8a35';

export function shuffle(a, rnd = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Tables get harder as you go. Wrong answers are ones people really give: the next multiple along, or ten out.
export function question(level, rnd = Math.random) {
  const from = level < 4 ? [2, 5, 10] : level < 10 ? [2, 3, 4, 5, 6, 9, 10] : [3, 4, 6, 7, 8, 9, 11, 12], any = (a) => a[Math.floor(rnd() * a.length)];
  let a = any(from), b = 2 + Math.floor(rnd() * (level < 4 ? 9 : 11)); if (rnd() < 0.5) [a, b] = [b, a];
  return { a, b, right: a * b, options: options(a, b, rnd) };
}
export function options(a, b, rnd = Math.random) {
  const right = a * b, near = shuffle([a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, right + 10, right - 10, right + 2, right + 1], rnd), out = new Set([right]);
  for (const n of near) if (out.size < 4 && n > 0) out.add(n);
  return shuffle([...out], rnd);
}

export function createGame(tex, best = 0) {
  const { g } = tex.userData; let q, again = [], score = 0, tries = 0, left = LEN, mode = 'off', since = 0, chosen = -1, t = 0;
  const next = () => { chosen = -1; since = 0; const old = again.length && again[0].at <= tries ? again.shift() : null; let n = old ? { ...old, options: options(old.a, old.b) } : question(score); if (!old && q && n.a === q.a && n.b === q.b) n = question(score); q = n; };
  const G = {
    get on() { return mode !== 'off'; }, get mode() { return mode; }, get score() { return score; }, get best() { return best; }, get q() { return q; }, get left() { return left; },
    open() { mode = 'ready'; since = score = 0; draw(); }, stop() { mode = 'off'; },
    // Returns 'leave' or 'done' when the town needs to know.
    pick(dx, dy) {
      const i = SPOTS.findIndex((s) => s[0] === dx && s[1] === dy); if (i < 0) return;
      if (mode === 'ready' || (mode === 'over' && since > 0.8)) { if (dx === 1) { score = tries = 0; left = LEN; again = []; q = null; mode = 'play'; next(); } else if (dy === 1) return 'leave'; return; }
      if (mode !== 'play' || chosen >= 0) return;
      chosen = i; since = 0; tries++;
      if (q.options[i] === q.right) score++; else again.push({ a: q.a, b: q.b, right: q.right, at: tries + 2 }); // a missed one comes back a little later
    },
    tap(x, y) { const s = SPOTS.find(([, , X, Y]) => Math.abs(x - X) < CW / 2 + 6 && Math.abs(y - Y) < CH / 2 + 3); return s && G.pick(s[0], s[1]); },
    step(dt) {
      t += dt; since += dt; let done;
      if (mode === 'play') {
        if (chosen >= 0) { if (since > (q.options[chosen] === q.right ? 0.28 : 1.1)) next(); } // long enough to read the right answer
        if (!(chosen >= 0 && q.options[chosen] !== q.right)) left -= dt; // the clock waits while you read it
        if (left <= 0) { left = 0; mode = 'over'; since = 0; G.record = score > best; best = Math.max(best, score); done = 'done'; }
      }
      draw(); return done;
    },
  };
  const r = (c, ...a) => { g.fillStyle = c; g.fillRect(...a.map(Math.round)); };
  const say = (s, x, y, size, c = INK, al = 'center') => { g.font = `${size}px "Jersey 10"`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, Math.round(x), Math.round(y)); };
  const chip = (i, s, bg = PAPER, fg = INK) => { const [, , x, y] = SPOTS[i]; r(INK, x - CW / 2 - 2, y - CH / 2 - 2, CW + 4, CH + 6); r(bg, x - CW / 2, y - CH / 2, CW, CH); say(s, x, y + 1, typeof s === 'number' ? 26 : 20, fg); };
  function draw() {
    const ok = chosen >= 0 && q?.options[chosen] === q?.right;
    r('#8fd3ff', 0, 0, GW, GH); for (const [x, y, w] of [[18, 100, 34], [196, 110, 42]]) { const X = ((x + t * 3) % (GW + 50)) - 40; r('#dff3ff', X, y, w, 8); r('#dff3ff', X + 7, y - 6, w - 16, 6); }
    r('#57c84d', 0, 152, GW, 24); r('#3a9a3a', 0, 152, GW, 4);
    // the runner jumps for every right answer, and the coins pile up on the other side
    const up = mode === 'play' && ok ? Math.sin(Math.min(1, since / 0.28) * Math.PI) * 26 : 0, bob = Math.floor(t * 5) % 2, X = 24, Y = 152 - 26 - up;
    r('#7a4a2f', X, Y, 18, 6); r('#eab98c', X, Y + 6, 18, 8); r(INK, X + 11, Y + 8, 3, 4); r('#ff5d3a', X, Y + 14, 18, 7); r('#3b4a7a', X + 1, Y + 21, 6, 5 - bob); r('#3b4a7a', X + 11, Y + 21, 6, 4 + bob);
    for (let i = 0; i < Math.min(score, 60); i++) { const cx = 214 + (i % 4) * 10, cy = 147 - Math.floor(i / 4) * 6; r('#b97a12', cx, cy, 9, 5); r(GOLD, cx, cy, 9, 4); }
    r(INK, 0, 0, GW, 20); say(`${score}`, 8, 11, 20, GOLD, 'left');
    if (mode === 'ready') {
      say('Times tables', 128, 42, 40); say('Pick each answer with the d-pad,', 128, 66, 18); say('the buttons or a tap', 128, 80, 18); if (best) say(`best ${best}`, 248, 11, 20, PAPER, 'right');
      chip(2, 'Start', GOLD); chip(3, 'Leave');
    } else if (mode === 'over') {
      say(`${score} right`, 128, 48, 50); say(G.record && score ? 'Your best yet' : `Your best is ${best}`, 128, 80, 20); if (since > 0.8) { chip(2, 'Again', GOLD); chip(3, 'Leave'); }
    } else {
      const s = Math.ceil(left); say(`${s}`, 248, 11, 20, PAPER, 'right'); r('#4a3f57', 40, 7, 176, 6); r(left < 6 ? '#ff8b6b' : GOLD, 40, 7, 176 * left / LEN, 6);
      const wrong = chosen >= 0 && !ok; say(chosen >= 0 ? `${q.a} x ${q.b} = ${q.right}` : `${q.a} x ${q.b}`, 128 + (wrong && since < 0.25 ? Math.sin(since * 60) * 4 : 0), 50, 52);
      q.options.forEach((n, i) => { const right = n === q.right; if (chosen < 0) chip(i, n); else if (right) chip(i, n, GREEN, PAPER); else if (i === chosen) { chip(i, n, RED, PAPER); r(PAPER, SPOTS[i][2] - 18, SPOTS[i][3], 36, 2); } });
    }
    tex.needsUpdate = true;
  }
  return G;
}

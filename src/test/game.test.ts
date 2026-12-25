import { describe, expect, it } from "vitest";
import { createGame, question } from "../town/game.js";

const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
const fresh = () => createGame({ userData: { g: ctx } }, 0);
const DIRS = [[0, -1], [-1, 0], [1, 0], [0, 1]];

describe("times tables game", () => {
  it("always offers four different answers, one of them right", () => {
    for (let level = 0; level < 20; level++) for (let i = 0; i < 300; i++) {
      const q = question(level);
      expect(q.right).toBe(q.a * q.b);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.right);
      expect(Math.min(...q.options)).toBeGreaterThan(0);
    }
  });
  it("counts right answers, brings a missed one back, and ends", () => {
    const g = fresh(); g.open(); g.pick(1, 0); expect(g.mode).toBe("play");
    const missed = g.q, wrong = missed.options.findIndex((n: number) => n !== missed.right);
    g.pick(...DIRS[wrong]); expect(g.score).toBe(0);
    const seen: string[] = []; let done;
    for (let i = 0; i < 4000 && !done; i++) {
      done = g.step(0.05);
      if (g.mode === "play") { seen.push(`${g.q.a}x${g.q.b}`); if (g.q !== missed) g.pick(...DIRS[g.q.options.indexOf(g.q.right)]); }
    }
    expect(done).toBe("done"); expect(g.score).toBeGreaterThan(20); expect(g.best).toBe(g.score);
    expect(seen.lastIndexOf(`${missed.a}x${missed.b}`)).toBeGreaterThan(25);
    expect(g.pick(0, 1)).toBeUndefined(); for (let i = 0; i < 20; i++) g.step(0.05); expect(g.pick(0, 1)).toBe("leave");
  });
});

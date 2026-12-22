/* The mobile itself: weights, strings and bent arms, solved with position-based
   dynamics. No DOM. Lengths are plan units (px of a 1280-wide or 430-wide wall).

   An arm is [string, left, right, rise, leftEnd, rightEnd]: it hangs on a string,
   reaches `left` and `right` from its fulcrum, and its ends sit `rise` below it.
   A piece is [id, string]. Only distances are given. The weights follow from
   them, because an arm is level when weight x distance is equal on both sides. */

export const PIECES = { // width, height, and how far down the hook hole is
  viora: [164, 164, 9], scriptable: [106, 178, 9], enso: [152, 152, 9], bashfolio: [180, 108, 9],
  cards: [172, 114, 9], klyvanta: [122, 146, 9], marginalia: [156, 116, 22], write: [138, 88, 8],
};

export const WIDE = { width: 1280, height: 480, x: 716, scale: 1, tree:
  [14, 400, 246, 52,
    [14, 187, 93, 36,
      ["viora", 14],
      [44, 92, 96, 28, ["scriptable", 40], ["enso", 12]]],
    [20, 194, 134, 40,
      [48, 92, 96, 28, ["bashfolio", 74], ["cards", 14]],
      [12, 96, 52, 28,
        ["klyvanta", 10],
        [58, 64, 66, 26, ["marginalia", 96], ["write", 10]]]]] };

export const TALL = { width: 430, height: 626, x: 215, scale: 0.72, tree:
  [8, 125, 18, 22, ["viora", 10],
    [52, 20, 122, 22,
      [48, 124, 24, 22, ["enso", 16],
        [50, 30, 118, 22,
          [50, 122, 40, 24, ["bashfolio", 18],
            [48, 50, 94, 24,
              [50, 100, 82, 28, ["marginalia", 12], ["write", 62]],
              ["klyvanta", 2]]],
          ["cards", 4]]],
      ["scriptable", 10]]] };

const GRAVITY = 1500;
const STEP = 1 / 480;
const PASSES = 8;
const EMPTY = 0.8; // what a bare hook weighs, compared with its piece

/* `spread` stretches the arms sideways, for a wall wider than the plan. */
export function hang(plan, spread = 1) {
  const points = [];
  const links = [];
  const arms = [];
  const pieces = new Map();
  const point = (x, y, mass) => {
    const p = { x, y, ox: x, oy: y, vx: 0, vy: 0, w: mass ? 1 / mass : 0, fx: 0, fy: 0 };
    points.push(p);
    return p;
  };
  const link = (a, b, slack = false) => links.push({ a, b, slack, length: Math.hypot(a.x - b.x, a.y - b.y) });

  const add = (node, from, weight) => {
    const y = from.y + (node.length === 2 ? node[1] : node[0]);
    if (node.length === 2) {
      const [w, h, hole] = PIECES[node[0]];
      const top = point(from.x, y, weight * 0.2);
      const mid = point(from.x, y + (h / 2 - hole) * plan.scale, weight * 0.8);
      link(from, top, true);
      link(top, mid);
      pieces.set(node[0], { id: node[0], top, mid, weight, w, h, on: true, turn: 0, spin: 0, face: 0, seed: pieces.size * 1.7 });
      return;
    }
    const [, , , rise, one, two] = node;
    const left = node[1] * spread;
    const right = node[2] * spread;
    const top = point(from.x, y, 0.012);
    const a = point(from.x - left, y + rise, 0.012);
    const b = point(from.x + right, y + rise, 0.012);
    link(from, top, true);
    link(a, top);
    link(top, b);
    link(a, b);
    arms.push({ a, top, b, from });
    add(one, a, (weight * right) / (left + right));
    add(two, b, (weight * left) / (left + right));
  };
  const ceiling = point(plan.x * spread, 0, 0);
  add(plan.tree, ceiling, 8);

  let owed = 0;
  let time = 0;
  const mobile = {
    points, links, arms, pieces, ceiling, held: null, air: 1, energy: 0,

    /* Take a piece off its hook, or put it back. */
    load(id, on) {
      const p = pieces.get(id);
      p.on = on;
      const weight = p.weight * (on ? 1 : EMPTY);
      p.top.w = 1 / (weight * 0.2);
      p.mid.w = 1 / (weight * 0.8);
    },

    step(seconds) {
      owed = Math.min(owed + seconds, 0.05);
      while (owed >= STEP) { owed -= STEP; tick(STEP); }
    },

    /* Let everything come to rest at once. */
    rest() {
      const air = mobile.air;
      mobile.air = 0;
      for (let i = 0; i < 9000; i++) tick(STEP, 0.985);
      for (const p of points) p.vx = p.vy = 0;
      for (const p of pieces.values()) { p.turn = p.face; p.spin = 0; }
      mobile.air = air;
    },
  };

  function tick(dt, keep = 0.998) {
    time += dt;
    for (const p of points) {
      if (!p.w) continue;
      p.vx = (p.vx + p.fx * dt) * keep;
      p.vy = (p.vy + (GRAVITY + p.fy) * dt) * keep;
      p.ox = p.x;
      p.oy = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    const { held } = mobile;
    for (let n = 0; n < PASSES; n++) {
      if (held) { // the hand pulls hard, but the wires win
        held.point.x += (held.x - held.point.x) * 0.3;
        held.point.y += (held.y - held.point.y) * 0.3;
      }
      for (const { a, b, slack, length } of links) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const now = Math.hypot(dx, dy) || 1e-6;
        if (slack && now <= length) continue;
        const push = (now - length) / now / (a.w + b.w);
        a.x += dx * push * a.w;
        a.y += dy * push * a.w;
        b.x -= dx * push * b.w;
        b.y -= dy * push * b.w;
      }
    }
    let energy = 0;
    for (const p of points) {
      if (!p.w) continue;
      p.vx = (p.x - p.ox) / dt;
      p.vy = (p.y - p.oy) / dt;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > 2600) { p.vx *= 2600 / speed; p.vy *= 2600 / speed; }
      energy = Math.max(energy, speed);
    }
    for (const p of pieces.values()) {
      // Air: a slow push that wanders, and catches each sheet at its own moment.
      const gust = mobile.air * (Math.sin(time * 0.61 + p.seed) + Math.sin(time * 0.97 + p.seed * 2.3));
      p.mid.fx = gust * 8;
      // A sheet hangs from one thread, so it turns easily and drifts back.
      p.spin += (-4.2 * Math.sin(p.turn - p.face) - 0.75 * p.spin + gust * 0.42 + p.mid.vx * 0.012) * dt;
      p.turn += p.spin * dt;
      energy = Math.max(energy, Math.abs(p.spin) * 20, Math.abs(Math.sin((p.turn - p.face) / 2)) * 60);
    }
    mobile.energy = energy;
  }
  return mobile;
}

// The map, the noise rules and the four AI brains, ported from environment.py and model.py.
import { NETS } from './weights.js';

export const SIZE = 10, TILE = 6;
export const WALLS = [[2, 3], [3, 2], [4, 5], [5, 4], [7, 7], [8, 7], [2, 8], [7, 2]];
const wall = new Uint8Array(100);
for (const [x, y] of WALLS) wall[x * 10 + y] = 1;
export const MOVES = [[0, -1], [0, 1], [-1, 0], [1, 0]]; // up, down, left, right
export const isFree = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && !wall[x * 10 + y];

// --- MDP: value iteration, repeated until nothing changes ---
const plans = new Map();
function plan(nx, ny) {
  const key = nx * 10 + ny;
  if (plans.has(key)) return plans.get(key);
  const V = new Float64Array(100);
  V[key] = 100;
  for (let moved = true; moved;) {
    moved = false;
    for (let x = 0; x < SIZE; x++) for (let y = 0; y < SIZE; y++) {
      if (!isFree(x, y) || x * 10 + y === key) continue;
      let best = 0;
      for (const [dx, dy] of MOVES) if (isFree(x + dx, y + dy)) best = Math.max(best, V[(x + dx) * 10 + y + dy]);
      if (best * 0.95 > V[x * 10 + y] + 1e-9) { V[x * 10 + y] = best * 0.95; moved = true; }
    }
  }
  plans.set(key, V);
  return V;
}

// --- Q-Learning: the table is learned from scratch while the game loads ---
const Q = new Float32Array(40000);
export function* learnQ(updates = 2600000) {
  const free = [];
  for (let i = 0; i < 100; i++) if (!wall[i]) free.push(i);
  for (let n = 0; n < updates; n++) {
    const g = free[Math.random() * free.length | 0], goal = free[Math.random() * free.length | 0];
    const a = Math.random() * 4 | 0, x = (g / 10 | 0) + MOVES[a][0], y = g % 10 + MOVES[a][1];
    const to = isFree(x, y) ? x * 10 + y : g, i = (g * 100 + goal) * 4 + a;
    let want = 1;
    if (to !== goal) {
      const j = (to * 100 + goal) * 4;
      want = -0.02 + 0.95 * Math.max(Q[j], Q[j + 1], Q[j + 2], Q[j + 3]);
    }
    Q[i] += 0.5 * (want - Q[i]);
    if (n % 100000 === 0) yield n / updates;
  }
}

// --- DQN and PPO: small networks trained by train.py, stored as 8-bit weights ---
const nets = {};
for (const [name, net] of Object.entries(NETS)) {
  const raw = Uint8Array.from(atob(net.data), c => c.charCodeAt(0));
  let at = 0;
  nets[name] = net.layers.map(([rows, cols, ws, bs]) => {
    const take = (n, s) => Float32Array.from({ length: n }, () => (raw[at++] - 128) * s);
    return { rows, cols, w: take(rows * cols, ws), b: take(rows, bs) };
  });
}
function think(name, state) {
  let v = state;
  nets[name].forEach((l, k) => {
    const out = new Float32Array(l.rows);
    for (let r = 0; r < l.rows; r++) {
      let s = l.b[r];
      for (let c = 0; c < l.cols; c++) s += l.w[r * l.cols + c] * v[c];
      out[r] = k < nets[name].length - 1 ? Math.max(0, s) : s;
    }
    v = out;
  });
  return v;
}

// Which way should the monster step from (gx, gy) to reach the sound at (nx, ny)?
export function choose(kind, gx, gy, nx, ny, loud, recent = []) {
  const open = MOVES.map(([dx, dy]) => isFree(gx + dx, gy + dy));
  let score;
  if (kind === 'MDP') { const V = plan(nx, ny); score = MOVES.map(([dx, dy], a) => open[a] ? V[(gx + dx) * 10 + gy + dy] : -1); }
  else if (kind === 'Q') score = Array.from(Q.subarray((gx * 1000 + gy * 100 + nx * 10 + ny) * 4).subarray(0, 4));
  else score = Array.from(think(kind, [gx / 9, gy / 9, nx / 9, ny / 9, loud]));
  const here = gx * 10 + gy, looping = recent.filter(c => c === here).length > 2;
  if (looping || (kind === 'Q' && Math.random() < 0.06)) score = score.map(() => Math.random()); // step out of a loop
  else if (kind === 'PPO') { // PPO is a policy of probabilities, so it rolls the dice
    const top = Math.max(...score), p = score.map((s, a) => open[a] ? Math.exp(s - top) : 0);
    let roll = Math.random() * p.reduce((a, b) => a + b, 0);
    const pick = p.findIndex(x => (roll -= x) < 0);
    if (pick >= 0) return pick;
  }
  return score.reduce((b, s, a) => open[a] && (b < 0 || s > score[b]) ? a : b, -1);
}

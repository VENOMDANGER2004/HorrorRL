// The monster's mind. A brain picks every tile it walks to; this file decides what it is after and how it carries itself.
import * as T from 'three';
import { SIZE, TILE, MOVES, isFree, choose } from './brain.js';

export const LEVELS = {
  EASY: { speed: 0.8, hear: 26, sense: 4, drift: 3.2, camp: 34, ping: 0, text: 'Slow, hard of hearing, and always on your map.' },
  NORMAL: { speed: 1, hear: 38, sense: 5, drift: 2.4, camp: 24, ping: 0, text: 'You can outrun it, until it gets going. Always on your map.' },
  HARD: { speed: 1.18, hear: 54, sense: 5.5, drift: 2.1, camp: 18, ping: 1.4, text: 'Faster than you. The map catches up with it every second or so.' },
  NIGHTMARE: { speed: 1.36, hear: 90, sense: 6, drift: 1.9, camp: 13, ping: 3.5, text: 'Hears a footstep anywhere. The map only finds it every few seconds.' }
};
const cellOf = v => Math.max(0, Math.min(SIZE - 1, Math.round(v / TILE))), angle = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = k => k * k * (3 - 2 * k);
const anyCell = ok => { for (let i = 0; i < 400; i++) { const x = Math.random() * SIZE | 0, y = Math.random() * SIZE | 0; if (isFree(x, y) && ok(x, y)) return [x, y]; } return [0, 0]; };

export class Hunter {
  constructor(beast, world) {
    this.beast = beast; this.world = world; this.brain = 'MDP'; this.level = LEVELS.NORMAL; this.events = {};
    const home = beast.home; beast.home = function (f, ahead, out) { home.call(this, f, ahead, out); if (this.pos.y > 0.01) out.y = this.pos.y + 0.3; return out; }; // legs tuck up in a leap
    this.reset(0, 0);
  }
  reset(x, y) {
    this.cell = [x, y]; this.next = null; this.from = null; this.goal = [x, y]; this.recent = []; this.mode = 'patrol'; this.noise = { x: 9, y: 9, loud: 0 }; this.speed = 0; this.heading = 0.8; this.wait = 0; this.searches = 0; this.silence = 0; this.stuck = 0; this.roar = 0;
    this.rage = 0; this.den = -1; this.camp = 0; this.leap = null; // rage: how long it has been on you; den: the ruin it is inside
    this.pos = new T.Vector3(x * TILE, 0, y * TILE); this.beast.place(this.pos.x, this.pos.z, this.heading); this.pickGoal(null);
  }
  pickGoal(player) {
    if (!player && this.tour) { this.goal = this.tour[0]; this.tour.push(this.tour.shift()); return; }
    if (player?.inside >= 0 && this.camp > this.level.camp) { this.goal = this.world.door(player.inside); return; } // it has worked out where you are hiding
    // The longer you stay quiet, the closer its patrol drifts to you
    const reach = player ? Math.max(this.level.drift, 7 - this.silence / 11) : 9, px = player ? cellOf(player.pos.x) : 5, py = player ? cellOf(player.pos.z) : 5;
    this.goal = anyCell((x, y) => Math.hypot(x - px, y - py) <= reach && Math.abs(x - this.cell[0]) + Math.abs(y - this.cell[1]) > 1);
  }
  listen(time) { this.mode = 'listen'; this.wait = time; }
  jumpTo(x, z, den) { this.leap = { t: 0, from: this.pos.clone(), to: new T.Vector3(x, 0, z), den }; this.speed = 0; this.next = this.from = null; this.events.leap?.(den >= 0); }
  update(dt, player, asleep = false) { // player: { pos, loud, low, inside } or null on the menu
    const p = this.pos, L = this.level, b = this.beast; this.silence += dt; this.cell = [cellOf(p.x), cellOf(p.z)];
    const dist = player ? Math.hypot(player.pos.x - p.x, player.pos.z - p.z) : 99, hide = player ? player.inside : -1, sight = player && (this.den >= 0 || hide >= 0 ? this.den === hide : this.world.clear(p.x, p.z, player.pos.x, player.pos.z));
    this.camp = hide >= 0 ? this.camp + dt : 0;

    // hearing: loud steps carry further, and ruins do not block them
    let heard = player && player.loud > 0 && dist < L.hear * player.loud;
    if (sight && dist < (this.den >= 0 ? 9 : L.sense * (player.loud ? 1.3 : player.low ? 0.62 : 0.85))) heard = true; // close enough to feel you breathe
    if (heard) this.silence = 0;

    if (this.leap) { // crouch, spring over the wall, land
      const q = this.leap; q.t += dt; const k = Math.max(0, Math.min(1, (q.t - 0.8) / 0.5)), e = ease(k); this.heading += angle(Math.atan2(q.to.x - q.from.x, q.to.z - q.from.z) - this.heading) * Math.min(1, dt * 9);
      p.lerpVectors(q.from, q.to, e); b.pos.copy(p); b.pos.y = Math.sin(Math.PI * k) * 2.7; b.heading = this.heading; if (k > 0 && k < 1) for (const f of b.feet) { f.swing = false; f.lift = 0; b.home(f, 0, f.plant); }
      b.update(dt, 0, { low: k ? 0.3 : 1.3, jaw: 0.8, heat: 1, look: player ? this.face.copy(player.pos).setY(1.3) : null }); this.dist = dist;
      if (k >= 1) { this.leap = null; this.den = q.den; for (const f of b.feet) { b.home(f, 0, f.plant); b.onStep(f.plant, 1, f.front); } } return;
    }
    if (heard) {
      this.noise = { x: cellOf(player.pos.x), y: cellOf(player.pos.z), loud: Math.max(player.loud, 0.5) };
      const close = dist < 11 || (player.loud > 0.8 && dist < 24);
      if (close && this.mode !== 'chase') { this.mode = 'chase'; this.roar = 0.75; this.events.chase?.(); }
      else if (this.mode !== 'chase') { if (this.mode !== 'investigate') this.events.heard?.(); this.mode = 'investigate'; this.searches = 2; }
      this.goal = hide >= 0 ? this.world.door(hide) : isFree(this.noise.x, this.noise.y) ? [this.noise.x, this.noise.y] : anyCell((x, y) => Math.abs(x - this.noise.x) + Math.abs(y - this.noise.y) === 1);
    } else {
      this.noise.loud = Math.max(0, this.noise.loud - dt * 0.286); // a sound fades over about 3.5 seconds, as in environment.py
      if (this.mode === 'chase' && this.noise.loud === 0) { this.mode = 'investigate'; this.searches = 3; this.events.lost?.(); }
    }
    this.rage = this.mode === 'chase' ? Math.min(9, this.rage + dt) : Math.max(0, this.rage - dt * 2);

    // arriving
    const here = this.den < 0 && this.cell[0] === this.goal[0] && this.cell[1] === this.goal[1] && Math.hypot(p.x - this.goal[0] * TILE, p.z - this.goal[1] * TILE) < 2;
    if (this.den >= 0) { if (hide !== this.den && !heard && this.mode !== 'listen') this.listen(1.6); }
    else if (here && hide >= 0 && (heard || this.camp > L.camp)) { const d = this.world.door(hide); if (d[0] === this.goal[0] && d[1] === this.goal[1] && this.roar <= 0) { const [cx, cz] = this.world.boxes[hide]; this.mode = 'chase'; this.noise.loud = 1; return this.jumpTo(cx, cz, hide); } }
    if (this.mode === 'listen') { if ((this.wait -= dt) <= 0) { if (this.searches-- > 0) { this.mode = 'search'; this.goal = anyCell((x, y) => { const d = Math.abs(x - this.cell[0]) + Math.abs(y - this.cell[1]); return d > 0 && d < 4; }); } else { this.mode = 'patrol'; this.pickGoal(player); } } }
    else if (here && !heard) { if (this.mode === 'patrol' && Math.random() < 0.55) this.pickGoal(player); else { if (this.mode === 'chase') this.searches = 3; this.listen(this.mode === 'patrol' ? 1.8 : 2.6); } }

    // steering: the brain names the next tile, the body curves toward it
    let aim = null, top = { patrol: 2.1, search: 2.8, investigate: 3.5, listen: 0, chase: 5.3 }[this.mode] * (this.mode === 'chase' ? L.speed * (1 + Math.max(0, this.rage - 2) * 0.05) : Math.sqrt(L.speed));
    if (asleep || (this.roar -= dt) > 0) top = 0;
    else if (this.den >= 0) { // inside a ruin: go for you, or climb back out
      if (hide === this.den) { aim = player.pos; top = Math.min(top, 3.4); } else if (this.mode !== 'listen') { const d = this.world.door(this.den); return this.jumpTo(d[0] * TILE, d[1] * TILE, -1); }
    }
    else if (this.mode === 'chase' && sight && dist < 10) { aim = player.pos; this.next = null; }
    else if (this.mode !== 'listen') {
      if (this.next && Math.hypot(this.next[0] * TILE - p.x, this.next[1] * TILE - p.z) < 1.9) { this.recent.push(this.next[0] * 10 + this.next[1]); if (this.recent.length > 8) this.recent.shift(); this.from = this.next; this.next = null; }
      if (!this.next) {
        const from = this.from || this.cell; this.from = null;
        if (from[0] === this.goal[0] && from[1] === this.goal[1]) aim = this.at.set(this.goal[0] * TILE, 0, this.goal[1] * TILE);
        else { const a = isFree(...from) ? choose(this.brain, ...from, ...this.goal, Math.max(0.3, this.noise.loud), this.recent) : -1; this.next = a < 0 ? anyCell((x, y) => Math.abs(x - from[0]) + Math.abs(y - from[1]) === 1) : [from[0] + MOVES[a][0], from[1] + MOVES[a][1]]; }
      }
      if (this.next) aim = this.at.set(this.next[0] * TILE, 0, this.next[1] * TILE);
    }
    let off = 0;
    if (aim) { off = angle(Math.atan2(aim.x - p.x, aim.z - p.z) - this.heading); const rate = this.mode === 'chase' ? 3.8 : 2; this.heading += Math.max(-rate * dt, Math.min(rate * dt, off * Math.min(1, dt * 7))); }
    else if (player && this.roar > 0) this.heading += angle(Math.atan2(player.pos.x - p.x, player.pos.z - p.z) - this.heading) * Math.min(1, dt * 5);
    const goalSpeed = top * Math.max(0.12, Math.min(1, Math.cos(off) * 0.9 + 0.2)); this.speed += Math.max(-9 * dt, Math.min((this.mode === 'chase' ? 7 : 3) * dt, goalSpeed - this.speed));
    const ox = p.x, oz = p.z; p.x += Math.sin(this.heading) * this.speed * dt; p.z += Math.cos(this.heading) * this.speed * dt;
    if (this.den >= 0) { const [cx, cz] = this.world.boxes[this.den]; p.x = Math.max(cx - 1.3, Math.min(cx + 1.3, p.x)); p.z = Math.max(cz - 1.3, Math.min(cz + 1.3, p.z)); } else this.world.push(p, 0.85, false);
    this.stuck = top > 0 && this.den < 0 && Math.hypot(p.x - ox, p.z - oz) < this.speed * dt * 0.3 ? this.stuck + dt : 0; if (this.stuck > 0.8) { this.next = null; this.from = null; this.stuck = 0; }

    const chase = this.mode === 'chase', listening = this.mode === 'listen'; b.pos.copy(p).setY(0); b.heading = this.heading;
    const look = player && (chase || (heard && dist < 20)) ? this.face.copy(player.pos).setY(1.5) : listening ? this.face.set(p.x + Math.sin(this.heading + Math.sin(this.wait * 2.1) * 1.2) * 8, 2.2, p.z + Math.cos(this.heading + Math.sin(this.wait * 2.1) * 1.2) * 8) : this.face.set(p.x + Math.sin(this.heading + off) * 8, 1.1, p.z + Math.cos(this.heading + off) * 8);
    b.update(dt, this.speed, { rear: this.roar > 0 ? 0.85 : listening ? 0.75 : 0, low: this.mode === 'investigate' ? 0.7 : this.mode === 'search' ? 0.45 : 0, jaw: this.roar > 0 ? 1 : chase ? 0.45 + 0.4 * Math.max(0, 1 - dist / 9) : 0.06, heat: chase ? 1 : this.mode === 'investigate' ? 0.6 : listening ? 0.45 : 0.28, look, listen: listening });
    this.dist = dist;
  }
  at = new T.Vector3(); face = new T.Vector3();
}

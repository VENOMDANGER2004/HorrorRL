// The tracker: a small map that turns with you, and the whole field when you open it.
import { MIN, MAX, MID, HALF } from './world.js';
import { TILE } from './brain.js';

export class Chart {
  constructor(world, small, big) { this.world = world; this.small = small.getContext('2d'); this.big = big.getContext('2d'); this.reset(); }
  reset() { this.seen = null; this.next = 0; this.trail = []; this.open = false; }
  track(time, hunter) { // how often the tracker gets a fix on it depends on the difficulty
    const gap = hunter.level.ping; if (time >= this.next || !gap) { this.next = time + gap; this.seen = { x: hunter.pos.x, z: hunter.pos.z, a: hunter.heading, t: time }; const l = this.trail[0]; if (!l || Math.hypot(l.x - this.seen.x, l.z - this.seen.z) > 1.6) { this.trail.unshift(this.seen); this.trail.length = Math.min(this.trail.length, 12); } }
  }
  draw(c, size, k, time, player, hunter, full) {
    const { world, seen } = this, px = player.pos.x, pz = player.pos.z, red = '#ff3a28', bone = '#e0cdb0', line = (x0, y0, x1, y1) => { c.moveTo(x0, y0); c.lineTo(x1, y1); }, dot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, ring = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); };
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, size, size); c.save(); if (full) { c.fillStyle = 'rgba(7,3,2,.8)'; c.fillRect(0, 0, size, size); } else { c.beginPath(); c.arc(size / 2, size / 2, size / 2 - 2, 0, 7); c.fillStyle = 'rgba(7,3,2,.72)'; c.fill(); c.clip(); }
    c.translate(size / 2, size / 2); if (!full) c.rotate(player.yaw); c.scale(k, k); if (full) c.translate(-MID, -MID); else c.translate(-px, -pz); const u = 1 / k * size / 260; // u: one line width
    c.strokeStyle = 'rgba(224,205,176,.55)'; c.lineWidth = 1.5 * u; c.strokeRect(MIN, MIN, MAX - MIN, MAX - MIN); c.fillStyle = 'rgba(224,205,176,.22)'; for (const [x, z] of world.circles) dot(x, z, 0.55);
    world.boxes.forEach(([x, z], i) => { // walls solid, windows left open
      c.fillStyle = 'rgba(224,205,176,.1)'; c.fillRect(x - HALF, z - HALF, HALF * 2, HALF * 2); c.strokeStyle = bone; c.lineWidth = 3.2 * u; c.beginPath(); for (let s = 0; s < 4; s++) for (const [p, q] of [[-HALF, world.windows[i][s][0]], [world.windows[i][s][1], HALF]]) { const w = (s === 1 || s === 2 ? 1 : -1) * HALF; s % 2 ? line(x + w, z + p, x + w, z + q) : line(x + p, z + w, x + q, z + w); } c.stroke();
    });
    if (player.loud) { c.strokeStyle = 'rgba(224,205,176,.35)'; c.lineWidth = 1.2 * u; c.setLineDash([4 * u, 4 * u]); ring(px, pz, Math.min(60, hunter.level.hear * player.loud) * (0.7 + 0.3 * (time * 1.5 % 1))); c.setLineDash([]); } // how far your own noise carries
    if (hunter.noise.loud > 0) { c.strokeStyle = `rgba(255,205,90,${Math.min(1, hunter.noise.loud + 0.2)})`; c.lineWidth = 2.4 * u; ring(hunter.noise.x * TILE, hunter.noise.y * TILE, 1 + time * 3 % 2); }
    this.trail.forEach((p, i) => { c.fillStyle = `rgba(255,58,40,${0.5 - i * 0.04})`; dot(p.x, p.z, 0.42); });
    if (seen) { const age = Math.min(1, (time - seen.t) / 3), d = Math.hypot(seen.x - px, seen.z - pz), edge = full ? 1e9 : size / 2 / k - 2.6, f = d > edge ? edge / d : 1, x = px + (seen.x - px) * f, z = pz + (seen.z - pz) * f, a = d > edge ? Math.atan2(seen.x - px, seen.z - pz) : seen.a; c.fillStyle = red; c.globalAlpha = 1 - age * 0.55; c.save(); c.translate(x, z); c.rotate(-a); const s = (full ? 1.9 : 2.6) * Math.max(1, u * 5); c.beginPath(); c.moveTo(0, s); c.lineTo(s * 0.72, -s * 0.7); c.lineTo(0, -s * 0.3); c.lineTo(-s * 0.72, -s * 0.7); c.fill(); c.restore(); c.strokeStyle = red; c.lineWidth = 1.8 * u; c.globalAlpha *= 1 - time * 1.1 % 1; if (d <= edge) ring(x, z, 1.2 + time * 1.1 % 1 * 3.4); c.globalAlpha = 1; }
    c.save(); c.translate(px, pz); c.rotate(-player.yaw); c.fillStyle = 'rgba(224,205,176,.13)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 13, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6); c.fill(); c.fillStyle = '#fff'; const s = (full ? 1.7 : 2.1) * Math.max(1, u * 5); c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.7, s * 0.75); c.lineTo(0, s * 0.35); c.lineTo(-s * 0.7, s * 0.75); c.fill(); c.restore(); c.restore();
    if (!full) { c.strokeStyle = hunter.mode === 'chase' ? red : 'rgba(224,205,176,.6)'; c.lineWidth = hunter.mode === 'chase' ? 5 : 3; ring(size / 2, size / 2, size / 2 - 3); }
  }
  paint(time, player, hunter, drawSmall) {
    this.track(time, hunter); if (drawSmall) this.draw(this.small, 260, 260 / 50, time, player, hunter, false); if (this.open && drawSmall) this.draw(this.big, 900, 900 / (MAX - MIN + 3), time, player, hunter, true);
    return this.seen ? Math.round(Math.hypot(this.seen.x - player.pos.x, this.seen.z - player.pos.z)) : 0;
  }
}

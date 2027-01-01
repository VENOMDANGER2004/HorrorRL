// The kill, seen through the camera you are holding: grabbed, bitten, thrashed, thrown, dragged, pinned, eaten, and roared at.
import * as T from 'three';
import { sound } from './audio.js';

const BITE = 0.95, THROWN = 2.05, LAND = 2.6, DRAG = 3.35, STOP = 5.3, PIN = 6.3, FULL = 9.1, ROAR = 9.6, LUNGE = 11.35, END = 13;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), lerp = T.MathUtils.lerp, clamp = T.MathUtils.clamp, a1 = V(), a2 = V(), UP = V(0, 1, 0);

export class Kill {
  constructor(game, dir, den) { // game: shared parts of the running game; den: centre of the ruin you died in, or null
    Object.assign(this, game); this.t = 0; this.from = this.camera.quaternion.clone(); this.dir = dir; this.jolt = 0; this.drip = 0; this.pull = 0; this.chew = 0; this.tight = !!den;
    this.home = this.camera.position.clone(); if (den) this.home.set(den[0], 1.66, den[1]).addScaledVector(dir, -0.3);
    this.way = den ? dir : [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.1].map(a => dir.clone().applyAxisAngle(UP, a)).find(d => this.open(d)) || dir;
  }
  open(d) { for (let s = -1.5; s < 6.5; s += 0.5) { const p = this.home.clone().addScaledVector(d, s).setY(0), q = p.clone(); this.world.push(q, 0.7); if (p.distanceTo(q) > 0.02) return false; } return true; }
  wound(amount, drops, force) { // one bite: crunch, spray, red lens
    const { opt, tape, beast, camera } = this; sound.crunch(1); sound.smash(Math.min(1, 0.5 + amount)); this.jolt = 1; if (opt.calm === 'off') tape.u.blood.value = 0.9; if (opt.gore === 'off') return;
    tape.u.gore.value = Math.min(0.74, tape.u.gore.value + amount); beast.gore.value = Math.min(1, beast.gore.value + 0.5); this.blood.spray(camera.localToWorld(V(0, -0.22, -0.55)), a1.set(0, 0.5, -0.7).applyQuaternion(camera.quaternion), drops, force);
  }
  splat(x, y, r) { if (this.opt.gore === 'on') this.tape.smash(x, y, r); }
  step(dt) { // returns true when it is over
    const { camera, beast, tape, opt, home, dir, way, torch } = this, calm = opt.calm === 'on', was = this.t, t = this.t += dt, at = b => was < b && t >= b, part = (a, b) => clamp((t - a) / (b - a), 0, 1), cam = camera.position, u = tape.u, side = V(-dir.z, 0, dir.x), face = V(), wide = innerWidth > innerHeight;
    let want = { low: 1.1, jaw: 1, heat: 1 }, roll = 0, near = 0.2, drop = 0, glow = 7, lamp = side;
    this.jolt = Math.max(0, this.jolt - dt * 3.2); u.blood.value = Math.max(0, u.blood.value - dt * 3.5); u.wet.value += dt; tape.tick(dt);
    if (at(0.02)) sound.wail(null, 1.1, 1.5); for (const g of [0.35, 0.7]) if (at(g)) sound.breathe(1, 0.3);
    if (t < THROWN) { // face first, then the jaws close and it shakes you
      const k = 1 - Math.pow(1 - part(0, 0.3), 3), snap = part(BITE - 0.08, BITE + 0.05), shake = t > BITE ? Math.sin((t - BITE) * 21) * (calm ? 0.25 : 1) * Math.min(1, (t - BITE) * 5) : 0, z = lerp(4.6, 2.5 + (wide ? 0 : 0.6), k) - snap * 0.62;
      cam.copy(home).addScaledVector(side, shake * 0.34).setY(home.y + snap * 0.16 + Math.abs(shake) * 0.1); beast.pos.copy(cam).addScaledVector(dir, z).addScaledVector(side, -0.42).setY(0); beast.tilt = -0.3 + shake * 0.5; roll = shake * 0.34; near = 0.34;
      want.jaw = t < BITE - 0.06 ? 1 : 0.34 + 0.3 * Math.max(0, Math.sin((t - BITE) * 10)); want.look = a2.copy(cam).addScaledVector(side, 1.3 - snap * 0.9 + shake * 0.8).setY(1.9);
      if (at(BITE)) { this.wound(0.3, 60, 3.2); this.splat(0.36, 0.62, 0.3); } if (at(BITE + 0.36)) { this.wound(0.1, 34, 2.8); this.splat(0.74, 0.72, 0.19); } if (at(BITE + 0.74)) { this.wound(0.1, 40, 3.4); this.splat(0.6, 0.24, 0.24); } if (calm && t > BITE + 0.5) return true;
    } else if (t < DRAG) { // thrown clear, landing on your side, while it comes to collect you
      const k = part(THROWN, LAND); cam.copy(home).addScaledVector(way, -1.5 * k); cam.y = lerp(home.y + 0.1, 0.24, k * k) + Math.sin(k * Math.PI) * 0.55; drop = (1 - k) * 2.4; roll = lerp(0, 1.25, k) + (1 - k) * k * 7;
      if (at(LAND)) { sound.slam(); sound.smash(0.9); this.splat(0.2, 0.3, 0.27); this.jolt = 1; u.noise.value = 1; if (opt.gore === 'on') this.blood.spray(a2.copy(cam), a1.set(0, 0.6, 0), 30, 1.8); } if (at(LAND + 0.35)) sound.breathe(0.8, 0.5);
      beast.pos.lerp(a2.copy(home).addScaledVector(way, 1.9).setY(0), 1 - Math.exp(-dt * 3)); want = { low: 0.9, jaw: 0.5, heat: 0.9, look: a2.copy(cam).setY(0.5) }; glow = t > LAND ? 15 : 7;
    } else if (t < STOP) { // dragged along the ground by the leg, in heaves
      const heave = Math.pow(Math.max(0, Math.sin((t - DRAG) * 5.2)), 0.7); this.pull += heave * dt * (this.tight ? 0.4 : 2.7); cam.copy(home).addScaledVector(way, this.pull - 1.5); cam.y = 0.27 + Math.abs(Math.sin(t * 17)) * 0.035 * heave; roll = lerp(1.25, 0.2, part(DRAG, DRAG + 0.5)) + Math.sin(t * 5.2) * 0.13; drop = -0.1; near = 0.5; glow = 15;
      beast.pos.copy(home).addScaledVector(way, 1.9 + this.pull + heave * 0.12).setY(0); want = { low: 1.15 - heave * 0.35, jaw: 0.3, heat: 0.75, look: a2.copy(cam).setY(0.35) };
      if (Math.floor((was - DRAG) * 0.8276) !== Math.floor((t - DRAG) * 0.8276)) { sound.scrape(1); this.jolt = 0.25; } if (at(DRAG + 0.45) || at(DRAG + 1.35)) { sound.heart(1); sound.breathe(0.7, 0.45); } if (at(DRAG + 0.2)) sound.wail(beast.pos, 0.8, 1.9);
    } else if (t < PIN) { // it stops, rises over you, and comes down
      const fall = part(PIN - 0.28, PIN); beast.rear = Math.max(beast.rear, part(STOP, STOP + 0.35)) * (1 - fall); beast.low = fall * 1.3; if (at(STOP + 0.06)) { sound.screech(beast.pos, 1.6); sound.wail(null, 1, 1.4); }
      beast.pos.copy(home).addScaledVector(way, 1.9 + this.pull - fall * 0.75).setY(0); cam.y = 0.27; roll = 0.12 * Math.sin(t * 3); near = 0.3; glow = 15; want = { rear: 1 - fall, low: fall * 1.3, bow: true, jaw: 1, heat: 1, look: a2.copy(cam).addScaledVector(way, fall * 0.2).setY(0.2) };
    } else if (t < FULL) { // eaten: it stands over the lens, side-on, and chews while the picture goes
      if (at(PIN)) { sound.scare(); this.wound(0.4, 70, 2.6); this.splat(0.52, 0.5, 0.42); this.chew = 0.5; }
      lamp = V(-way.z, 0, way.x); const beat = (t - PIN) * 2.35, bite = Math.pow(Math.max(0, Math.sin(beat * Math.PI * 2)), 2), tug = Math.sin(beat * Math.PI) * 0.1; cam.y = 0.27 + bite * 0.03; roll = 0.05 + tug * 0.6; near = 0.12; glow = 9;
      beast.pos.copy(home).addScaledVector(way, 0.35 + this.pull - bite * 0.12).addScaledVector(lamp, tug - 0.6).setY(0); beast.tilt = 0.1 + tug * 2.6; want = { low: 1.3 + bite * 0.3, jaw: 0.85 * (1 - bite), heat: 0.9, look: a2.copy(cam).addScaledVector(lamp, 1.6 + tug * 2).setY(0.3 - bite * 0.2) };
      if ((this.chew -= dt) < 0 && t < FULL - 0.1) { this.chew = 0.425; sound.chew(1); if ((this.bites = (this.bites || 0) + 1) % 2) { sound.smash(0.45); this.splat(0.15 + Math.random() * 0.7, 0.3 + Math.random() * 0.6, 0.1 + Math.random() * 0.1); } else sound.splatter(0.55); this.jolt = 0.42; if (opt.gore === 'on') { u.gore.value = Math.min(0.84, u.gore.value + 0.02); this.blood.spray(camera.localToWorld(V((Math.random() - 0.5) * 0.3, 0.05, -0.5)), a1.set(0, 0.7, 0.3).applyQuaternion(camera.quaternion), 16, 1.5); } }
      if (at(PIN + 0.7)) sound.breathe(0.5, 0.7); if (at(PIN + 1.75)) sound.breathe(0.25, 0.9); for (const h of [0.5, 1.25, 2.2]) if (at(PIN + h)) sound.heart(0.9 - h * 0.25);
      u.fade.value = clamp(0.62 * Math.pow(part(PIN + 0.6, FULL), 1.3) + 0.12 * Math.sin(t * 5) * part(PIN + 0.6, FULL), 0, 1);
    } else { // it has finished with you. Then it notices the camera is still running.
      lamp = V(-way.z, 0, way.x); const turn = part(FULL, ROAR), yell = part(ROAR, ROAR + 0.16), dive = part(LUNGE, LUNGE + 0.12); cam.y = lerp(0.27, 1.25, turn * turn * (3 - 2 * turn)); near = 0.12; roll = lerp(0.05, -0.2, turn) + Math.sin(t * 23) * 0.02 * yell; glow = 7;
      if (at(ROAR - 0.06)) { tape.wipe(); u.gore.value = Math.min(u.gore.value, 0.42); }
      if (at(ROAR)) { sound.roar(null, 1.5, 1.95); this.jolt = 1; } if (t > ROAR && t < LUNGE) { this.jolt = Math.max(this.jolt, 0.55); u.noise.value = 0.3; if (Math.random() < dt * 16) this.splat(0.2 + Math.random() * 0.6, 0.25 + Math.random() * 0.6, 0.03 + Math.random() * 0.05); } // spit and blood
      if (at(LUNGE)) { this.wound(0.3, 60, 3); this.splat(0.5, 0.55, 0.62); this.splat(0.3, 0.35, 0.3); this.splat(0.74, 0.7, 0.34); sound.slam(); } if (at(LUNGE + 0.55)) sound.roar(null, 0.7, 1.5, 0.62);
      beast.pos.copy(home).addScaledVector(way, lerp(0.35, 0.95, turn) - yell * 0.25 - dive * 0.6 + this.pull).addScaledVector(lamp, lerp(-0.6, -0.15, turn)).setY(0); beast.tilt = lerp(beast.tilt, 0.25 * Math.sin(t * 2), turn * 0.3); beast.jaw = Math.max(beast.jaw, yell); want = { low: lerp(1.3, 1.05, turn) + dive * 0.5, jaw: yell ? 1 : 0.1, heat: yell ? 1 : 0.35, bow: true, look: a2.copy(cam).addScaledVector(lamp, 0.35) };
      u.fade.value = t > LUNGE + 0.16 ? 1 : lerp(0.66, 0, yell);
    }
    beast.heading = Math.atan2(cam.x - beast.pos.x, cam.z - beast.pos.z); beast.update(dt, 0, want); beast.headAt(face);
    if (beast.gore.value && (this.drip -= dt) < 0) { this.drip = 0.05; this.blood.spray(face, a1.set(0, -0.2, 0), 1, 0.5); } // its mouth drips
    const before = camera.quaternion.clone(); camera.lookAt(face.x, face.y - near - drop, face.z); camera.rotateZ(roll); const aim = camera.quaternion.clone();
    if (t < 0.14) camera.quaternion.copy(this.from).slerp(aim, t / 0.14); else if (t > THROWN) camera.quaternion.copy(before).slerp(aim, 1 - Math.exp(-dt * 11));
    const j = this.jolt * this.jolt * (calm ? 0.02 : 0.16) + (calm ? 0.002 : 0.012); camera.rotateX((Math.random() - 0.5) * j); camera.rotateY((Math.random() - 0.5) * j); camera.rotateZ((Math.random() - 0.5) * j);
    torch.target.position.copy(face); torch.position.copy(cam).addScaledVector(lamp, -0.3); torch.position.y += 0.1; torch.intensity = t > LAND && t < PIN && Math.random() < 0.2 ? 2 : glow; this.blood.update(dt); u.noise.value = Math.max(0.16 + this.jolt * 0.3, u.noise.value - dt * 3);
    return t > END;
  }
}

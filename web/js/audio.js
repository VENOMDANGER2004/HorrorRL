// Sound effects are synthesised here. The voices, the song, the forest and the beheading track are recordings in ../audio/.
// Path of a sound: effects -> out -> duck (steps back while someone speaks) -> master. Speech has its own way out, so nothing can bury it.
import { speak } from './voice.js';
import { SAY, SHAPES } from './lines.js';
let duck, master, desk, loud, stage, tune, raw = {}, clips = {}, live = [], reel, motor, talk, yell, ear = { x: 27, z: 27 }, ctx, out, hall, hiss, bed, near, growl, growlPan, tense, fizz;
const QUICK = ['g1', 'g2', 'g3', 'g4', 'g5'], FILM = ['song', 'news', 'v1', 'v2', 'c1', 'r1', 'c2', 'c3', 'c4', 'r2', 'c5', 'c6', 'c7', 'c8', 'r3', 'r4', 'r5', 'forest', 'shriek'];
const pos = (p, x, y, z) => p.positionX ? (p.positionX.value = x, p.positionY.value = y, p.positionZ.value = z) : p.setPosition(x, y, z);
const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
const filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
const osc = (type, f, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
const slide = (param, v, t = 0.2) => param.setTargetAtTime(v, ctx.currentTime, t);
const panner = (x, y, z) => { const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 5; p.rolloffFactor = 1.3; pos(p, x, y, z); p.connect(out); return p; };
function crush(k) { const s = ctx.createWaveShaper(); s.curve = Float32Array.from({ length: 512 }, (_, i) => Math.tanh((i / 256 - 1) * k)); return s; }
function hit(to, { f = 800, q = 1, type = 'lowpass', v = 1, a = 0.004, d = 0.2, at = 0, slideTo }) { // one burst of shaped noise
  const s = ctx.createBufferSource(), t = ctx.currentTime + at, g = gain(0, to), b = filter(type, f, q, g);
  s.buffer = hiss; s.loop = true; s.connect(b); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  if (slideTo) b.frequency.exponentialRampToValueAtTime(slideTo, t + a + d); s.start(t, Math.random() * 2); s.stop(t + a + d + 0.05);
}
function tone(to, { type = 'sine', from, until, v = 1, a = 0.005, d = 0.3, at = 0 }) {
  const o = ctx.createOscillator(), t = ctx.currentTime + at, g = gain(0, to); o.type = type; o.connect(g); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(until || from, t + a + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); o.start(t); o.stop(t + a + d + 0.05);
}

export const sound = {
  volume: 0.8,
  start() { // must follow a tap or key press
    if (ctx) return ctx.resume();
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 8; comp.connect(ctx.destination); master = gain(this.volume, comp); duck = gain(1, master); out = gain(1, duck);
    const clear = ctx.createDynamicsCompressor(); clear.threshold.value = -10; clear.ratio.value = 5; clear.connect(ctx.destination); desk = gain(this.volume, clear); const wall = ctx.createDynamicsCompressor(); wall.threshold.value = -5; wall.ratio.value = 16; wall.attack.value = 0.002; wall.knee.value = 3; wall.connect(ctx.destination); loud = gain(this.volume, wall); stage = gain(1, loud); this.load(QUICK); // the beheading has the room to itself
    hiss = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const room = ctx.createConvolver(), tail = ctx.createBuffer(2, ctx.sampleRate * 2.6, ctx.sampleRate); for (let c = 0; c < 2; c++) { const w = tail.getChannelData(c); for (let i = 0; i < w.length; i++) w[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / w.length, 3.2); }
    room.buffer = tail; hall = gain(0.5, room); room.connect(gain(0.55, out)); // an echo for the voice
    const loop = to => { const s = ctx.createBufferSource(); s.buffer = hiss; s.loop = true; s.connect(to); s.start(0, Math.random() * 2); return s; };
    bed = gain(0, out); // wind, a low hum and tape hiss
    const gust = filter('bandpass', 320, 0.9, gain(0.3, bed)); loop(gust); osc('sine', 0.07, gain(150, gust.frequency)); osc('sine', 0.19, gain(60, gust.frequency));
    const hum = filter('lowpass', 110, 1, gain(0.2, bed)); osc('sawtooth', 41, hum); osc('sawtooth', 41.6, hum); osc('triangle', 61.5, hum); loop(filter('highpass', 5200, 0.5, gain(0.012, bed)));
    near = gain(0, out); const buzz = filter('bandpass', 2100, 0.6, near); loop(buzz); fizz = buzz.frequency; osc('square', 11, gain(700, fizz)); // the tape breaks up as it gets close
    growlPan = panner(0, 1, 0); growl = gain(0, growlPan); const throat = crush(5), chop = gain(0.5, filter('lowpass', 620, 3, growl)); throat.connect(chop); osc('sawtooth', 17, gain(0.5, chop.gain)); osc('sawtooth', 43, throat); osc('square', 30.5, gain(0.5, throat)); loop(filter('bandpass', 240, 1.4, gain(1.3, throat)));
    tense = gain(0, out); const strings = filter('lowpass', 900, 2, tense); [110, 116.7, 164.8, 174.9, 233].forEach((f, i) => { const g = gain(0.09, strings); osc('sawtooth', f, g); osc('sine', 5.5 + i * 0.7, gain(0.05, g.gain)); });
  },
  setVolume(v) { this.volume = v; if (ctx) { slide(master.gain, v, 0.05); slide(loud.gain, v, 0.05); if (desk.gain.value) slide(desk.gain, v, 0.05); } },
  fetch(names) { for (const n of names) raw[n] ||= fetch(new URL(`../audio/${n}.mp3`, import.meta.url)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).catch(() => { delete raw[n]; }); },
  async load(names) { // download and unpack; anything that fails is simply played the old way
    this.fetch(names); await Promise.all(names.map(async n => { const data = !clips[n] && await raw[n]; if (data && !clips[n]) try { clips[n] = await new Promise((ok, no) => ctx.decodeAudioData(data.slice(0), ok, no)); } catch { } }));
  },
  prepare(limit = 9000) { return Promise.race([this.load(FILM), new Promise(r => setTimeout(r, limit))]); }, // everything the ending needs
  clip(name, v = 1, { to = out, at = 0, from = 0, fade = 0 } = {}) { // play a recording
    const b = clips[name]; if (!b) return null; const s = ctx.createBufferSource(), t = ctx.currentTime + at, g = gain(fade ? 0 : v, to); if (fade) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + fade); } s.buffer = b; s.connect(g); s.start(t, from);
    const c = { s, g, name, begin: t - from }; live.push(c); s.onended = () => { live = live.filter(x => x !== c); }; return c;
  },
  drop(c, t = 0.08) { if (!c) return; c.g.gain.cancelScheduledValues(ctx.currentTime); slide(c.g.gain, 0, t / 3); try { c.s.stop(ctx.currentTime + t * 2); } catch { } },
  room(secs, depth = 0.34) { // everything else steps back while somebody speaks
    const t = ctx.currentTime; for (const g of [duck.gain, stage.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(depth, t, 0.05); g.setTargetAtTime(1, t + secs, 0.3); }
  },
  song(at) { // the morning song, kept in step with the picture
    if (!ctx) return; if (!clips.song) { this.score(at < 1 ? 13 : 30); return; } if (at >= clips.song.duration) return; if (tune && Math.abs(ctx.currentTime - tune.begin - at) < 0.7) return; this.drop(tune, 0.3); tune = this.clip('song', 0.8, { from: at, fade: at ? 0.25 : 0.02 });
  },
  forest() { if (!ctx) return; if (!this.clip('forest', 1.25, { fade: 0.1 })) { this.ambience(0.5); this.birds(6, 1); } },
  shriek() { if (!ctx) return; for (const c of live) if (c.name === 'forest') this.drop(c, 0.03); const t = ctx.currentTime; stage.gain.cancelScheduledValues(t); stage.gain.setValueAtTime(1, t); if (!this.clip('shriek', 1.3, { to: stage })) this.scare(); },
  black() { // the tape stops, and every sound stops with it
    if (!ctx) return; const t = ctx.currentTime; for (const g of [duck.gain, desk.gain, stage.gain]) { g.cancelScheduledValues(t); g.setValueAtTime(0, t); } for (const c of live) try { c.s.stop(t); } catch { } live = []; tune = null;
  },
  open() { if (!ctx) return; const t = ctx.currentTime; for (const [g, v] of [[duck.gain, 1], [stage.gain, 1], [desk.gain, this.volume]]) { g.cancelScheduledValues(t); g.setTargetAtTime(v, t, 0.02); } },
  ambience(v) { if (ctx) slide(bed.gain, v, 0.8); },
  hush() { if (ctx) for (const g of [near, growl, tense]) slide(g.gain, 0, 0.05); },
  listener(p, yaw) { if (!ctx) return; ear = { x: p.x, z: p.z }; const l = ctx.listener, x = -Math.sin(yaw), z = -Math.cos(yaw); if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = x; l.forwardY.value = 0; l.forwardZ.value = z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(x, 0, z, 0, 1, 0); } },
  beast(p, anger, close, chase) { if (!ctx) return; pos(growlPan, p.x, 2, p.z); slide(growl.gain, 0.16 + anger * 0.5, 0.15); slide(near.gain, close * close * 0.16, 0.1); slide(tense.gain, chase ? 0.34 : 0, chase ? 0.5 : 1.6); },
  thud(p, v) { if (!ctx) return; const n = panner(p.x, 0, p.z); tone(n, { from: 78, until: 30, v: v * 1.5, d: 0.28 }); hit(n, { f: 420, v: v * 0.7, d: 0.16 }); hit(n, { f: 2600, type: 'bandpass', v: v * 0.18, d: 0.1, at: 0.02 }); },
  step(v) { if (!ctx) return; hit(out, { f: 700 + Math.random() * 300, v: v * 0.6, d: 0.09 }); hit(out, { f: 3400 + Math.random() * 1200, type: 'bandpass', q: 0.8, v: v * 0.2, d: 0.12, at: 0.03 }); },
  heart(v) { if (!ctx) return; tone(out, { from: 62, until: 38, v: v * 0.9, d: 0.16 }); tone(out, { from: 54, until: 34, v: v * 0.65, d: 0.18, at: 0.24 }); },
  breathe(v, span = 1) { // in, then out; span is how long one half takes
    if (!ctx) return; const f = 0.85 + Math.random() * 0.3; hit(out, { f: 1150 * f, type: 'bandpass', q: 1.5, v: 0.1 + v * 0.55, a: span * 0.55, d: span * 0.3, slideTo: 1900 * f }); hit(out, { f: 2600 * f, type: 'bandpass', q: 2.2, v: v * 0.2, a: span * 0.6, d: span * 0.2 });
    hit(out, { f: 980 * f, type: 'bandpass', q: 1.3, v: 0.1 + v * 0.66, a: span * 0.16, d: span * 0.85, at: span * 1.02, slideTo: 430 }); if (v > 0.55) tone(filter('bandpass', 720, 2, out), { type: 'triangle', from: 190 * f, until: 128 * f, v: (v - 0.5) * 0.3, a: span * 0.1, d: span * 0.5, at: span * 1.04 });
  },
  splatter(v) { // wet slap, then drops landing
    if (!ctx) return; hit(out, { f: 1300, q: 3, v: v * 1.5, a: 0.004, d: 0.17, slideTo: 260 }); hit(out, { f: 3200, type: 'bandpass', q: 1, v: v * 0.8, a: 0.012, d: 0.22, slideTo: 1100 });
    for (let i = 0; i < 9; i++) { const f = 900 + Math.random() * 2300; hit(out, { f, type: 'bandpass', q: 6, v: v * (0.7 + Math.random() * 1.1), a: 0.002, d: 0.02 + Math.random() * 0.045, at: 0.07 + Math.random() * 0.42, slideTo: f * 0.45 }); }
  },
  chew(v) { // teeth, wet flesh, a swallow now and then
    if (!ctx) return; for (let i = 0; i < 4; i++) hit(out, { f: 1100 + Math.random() * 1900, type: 'bandpass', q: 5, v: v * 0.75, a: 0.001, d: 0.022, at: Math.random() * 0.09 });
    hit(out, { f: 380, type: 'bandpass', q: 5, v: v * 2.9, a: 0.07, d: 0.09, at: 0.05, slideTo: 1350 }); hit(out, { f: 1500, type: 'bandpass', q: 5, v: v * 2.4, a: 0.02, d: 0.13, at: 0.2, slideTo: 340 }); hit(out, { f: 240, q: 4, v: v * 1.1, a: 0.03, d: 0.16, at: 0.04 }); if (Math.random() < 0.45) tone(out, { from: 210, until: 62, v: v * 0.6, a: 0.03, d: 0.13, at: 0.31 });
  },
  wail(p, v, span) { // the ghost in it: thin voices that rise, tremble and sink away into an echo
    if (!ctx) return; const t = ctx.currentTime, n = p ? panner(p.x, 2.2, p.z) : gain(1, out), bus = gain(v * 0.7, n); bus.connect(hall);
    for (const [f, k, q] of [[690, 1, 7], [1180, 0.6, 9], [2450, 0.22, 9]]) { const form = filter('bandpass', f, q, gain(k * 1.7, bus)), base = 300 + Math.random() * 50;
      for (const d of [1, 1.011, 1.498]) { const o = ctx.createOscillator(), g = gain(0, form), vib = ctx.createOscillator(), dep = gain(0, o.frequency); o.type = 'sawtooth'; vib.frequency.value = 4.6 + Math.random() * 1.6; vib.connect(dep); dep.gain.linearRampToValueAtTime(14 * d, t + span * 0.5);
        o.frequency.setValueAtTime(base * d * 0.82, t); o.frequency.exponentialRampToValueAtTime(base * d * 1.55, t + span * 0.38); o.frequency.exponentialRampToValueAtTime(base * d * 0.62, t + span); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.28, t + span * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + span); o.connect(g); for (const x of [o, vib]) { x.start(t); x.stop(t + span + 0.05); } } }
    hit(bus, { f: 1250, type: 'bandpass', q: 3, v: 0.7, a: span * 0.35, d: span * 0.6, slideTo: 560 });
  },
  smash(v) { // a heavy bucket of blood hitting glass
    if (!ctx) return; tone(out, { from: 130, until: 30, v: v * 1.5, d: 0.26 }); hit(out, { f: 2400, q: 1.5, v: v * 2.8, a: 0.002, d: 0.15, slideTo: 170 }); hit(out, { f: 760, type: 'bandpass', q: 1.6, v: v * 2.4, a: 0.012, d: 0.3, slideTo: 210 }); hit(out, { f: 3800, type: 'bandpass', q: 0.8, v: v * 0.55, a: 0.003, d: 0.07 });
    for (let i = 0; i < 16; i++) { const f = 700 + Math.random() * 2600; hit(out, { f, type: 'bandpass', q: 7, v: v * (0.5 + Math.random()), a: 0.002, d: 0.018 + Math.random() * 0.05, at: 0.06 + Math.random() ** 2 * 0.9, slideTo: f * 0.4 }); }
  },
  roar(p, v, span, pitch = 1) { // the monster's own voice: a torn throat, a chest far too big for it, and something screaming underneath
    if (!ctx) return; const t = ctx.currentTime, end = t + span, n = p ? panner(p.x, 2.6, p.z) : gain(1, out), bus = gain(v * 0.6, n); bus.connect(hall);
    const throat = crush(8), env = gain(0, throat), fry = gain(0.5, bus), path = (param, pts) => { param.setValueAtTime(pts[0], t); pts.slice(1).forEach((x, i) => param.exponentialRampToValueAtTime(x, t + span * (i + 1) / (pts.length - 1))); }, voices = [];
    const voice = (type, pts, g, to) => { const o = ctx.createOscillator(); o.type = type; path(o.frequency, pts.map(x => x * pitch)); o.connect(gain(g, to)); voices.push(o); return o; };
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(0.9, t + span * 0.09); env.gain.setValueAtTime(0.9, t + span * 0.6); env.gain.exponentialRampToValueAtTime(0.001, end);
    const shake = gain(13, undefined); voice('sawtooth', [21, 34, 27, 15], 1, shake); for (const [k, g] of [[1, 0.5], [1.493, 0.34], [0.5, 0.5], [2.03, 0.22]]) { const o = voice(k === 0.5 ? 'square' : 'sawtooth', [64, 92, 71, 36].map(x => x * k), g, env); shake.connect(o.frequency); }
    voice('sawtooth', [19, 31, 24, 11], 0.42, fry.gain); // the rattle
    for (const [pts, q, g] of [[[240, 560, 380, 170], 3, 1.5], [[620, 1240, 860, 420], 4, 1.1], [[1700, 2750, 2100, 1100], 5, 0.5], [[120, 150, 110, 70], 1, 0.9]]) { const b = filter('bandpass', 1, q, gain(g, fry)); path(b.frequency, pts.map(x => x * Math.sqrt(pitch))); throat.connect(b); }
    const scream = gain(0, filter('bandpass', 1900, 1.2, gain(0.32, bus))), ring = gain(210, undefined); voice('square', [71, 118, 96, 47], 1, ring); scream.gain.setValueAtTime(0, t); scream.gain.linearRampToValueAtTime(0.5, t + span * 0.22); scream.gain.exponentialRampToValueAtTime(0.001, t + span * 0.9); for (const k of [1, 1.06]) ring.connect(voice('sawtooth', [420, 980, 720, 210].map(x => x * k), 0.5, scream).frequency);
    for (const o of voices) { o.start(t); o.stop(end + 0.05); } hit(bus, { f: 620 * pitch, type: 'bandpass', q: 0.9, v: 1.1, a: span * 0.1, d: span * 0.85, slideTo: 260 * pitch }); tone(bus, { from: 74 * pitch, until: 21, v: 0.9, a: span * 0.06, d: span * 0.9 });
  },
  burn(span) { // skin going up like paper
    if (!ctx) return; hit(out, { f: 3300, type: 'bandpass', q: 0.5, v: 0.34, a: span * 0.3, d: span * 0.9, slideTo: 1500 }); hit(out, { f: 300, v: 0.6, a: span * 0.25, d: span * 0.9 }); for (let i = 0; i < span * 22; i++) hit(out, { f: 1500 + Math.random() * 4200, type: 'bandpass', q: 3, v: 0.25 + Math.random() * 0.7, a: 0.001, d: 0.012 + Math.random() * 0.03, at: Math.random() * span * 1.1 });
  },
  crumble() { if (!ctx) return; tone(out, { from: 70, until: 26, v: 1, d: 0.6 }); hit(out, { f: 900, v: 0.9, a: 0.05, d: 1.6, slideTo: 180 }); hit(out, { f: 4200, type: 'bandpass', q: 0.6, v: 0.3, a: 0.2, d: 2.6, slideTo: 2200 }); },
  birds(span, v = 1) { // a few birds trading short phrases
    if (!ctx) return; for (let t = 0.2; t < span;) { const n = panner(ear.x + (Math.random() - 0.5) * 24, 6, ear.z + (Math.random() - 0.5) * 24), base = 2300 + Math.random() * 2100, k = 2 + Math.random() * 4 | 0, up = Math.random() < 0.5 ? 1.35 : 0.72; for (let i = 0; i < k; i++) tone(n, { from: base * (1 + (i % 2) * 0.16), until: base * up, v: 0.42 * v, a: 0.02, d: 0.07 + Math.random() * 0.06, at: t + i * 0.13 }); t += 0.5 + Math.random() * 1.5; }
  },
  score(span) { // morning: slow warm chords with a few bell notes on top
    if (!ctx) return; const bus = reel = gain(1.5, out), warm = filter('lowpass', 950, 0.5, bus); bus.connect(hall); const bars = [[73.4, 146.8, 220, 293.7, 370], [61.7, 123.5, 185, 293.7, 370], [49, 98, 196, 246.9, 293.7], [55, 110, 164.8, 277.2, 329.6]], bell = [587.3, 740, 880, 740, 587.3, 493.9, 554.4, 659.3];
    for (let b = 0; b * 4.8 < span; b++) { for (const f of bars[b % 4]) { tone(warm, { type: 'sawtooth', from: f, v: 0.05, a: 2.2, d: 4.6, at: b * 4.8 }); tone(warm, { type: 'sawtooth', from: f * 1.005, v: 0.05, a: 2.4, d: 4.6, at: b * 4.8 }); } for (let i = 0; i < 2; i++) tone(bus, { from: bell[(b * 2 + i) % 8], v: 0.07, a: 0.01, d: 2.6, at: b * 4.8 + 1.2 + i * 1.8 }); }
  },
  silence(keepSong) { if (ctx) for (const c of live) if (!(keepSong && c === tune)) this.drop(c); if (!keepSong) tune = null; if (ctx) for (const g of [reel, motor?.v, talk?.v]) if (g) { g.gain.cancelScheduledValues(ctx.currentTime); slide(g.gain, 0, 0.08); } reel = talk = null; this.motor(0, 0); },
  door() { if (!ctx) return; hit(out, { f: 700, v: 2, d: 0.07 }); tone(out, { from: 118, until: 52, v: 1.5, d: 0.16 }); hit(out, { f: 2400, type: 'bandpass', q: 3, v: 0.35, d: 0.04, at: 0.05 }); },
  latch() { if (!ctx) return; hit(out, { f: 2100, type: 'bandpass', q: 4, v: 2, d: 0.03 }); hit(out, { f: 1300, type: 'bandpass', q: 4, v: 1.8, d: 0.04, at: 0.07 }); tone(out, { type: 'sawtooth', from: 310, until: 420, v: 0.03, a: 0.1, d: 0.35, at: 0.12 }); },
  starter() { if (!ctx) return; for (let i = 0; i < 6; i++) { tone(out, { type: 'sawtooth', from: 74, until: 58, v: 0.38, a: 0.02, d: 0.09, at: i * 0.13 }); hit(out, { f: 900, type: 'bandpass', q: 2, v: 0.4, a: 0.02, d: 0.08, at: i * 0.13 }); } hit(out, { f: 260, v: 1.3, a: 0.03, d: 0.5, at: 0.8 }); },
  motor(rev, v) { // engine note, 0 to 1
    if (!ctx || !motor && !v) return; if (!motor) { const g = gain(0, out), f = filter('lowpass', 240, 2, g), a = osc('sawtooth', 27, f), b = osc('square', 13.5, gain(0.6, f)), n = ctx.createBufferSource(), r = gain(0, out); n.buffer = hiss; n.loop = true; n.connect(filter('bandpass', 520, 0.5, r)); n.start(); motor = { v: g, f, a, b, r }; }
    slide(motor.v.gain, v * 0.2, 0.15); slide(motor.r.gain, v * rev * 0.13, 0.25); slide(motor.a.frequency, 26 + rev * 44, 0.3); slide(motor.b.frequency, 13 + rev * 22, 0.3); slide(motor.f.frequency, 200 + rev * 420, 0.3);
  },
  voice(key, ...how) { // spoken words, rebuilt once and kept
    return this.takes[key] ||= (() => { const { data, rate } = speak(...how), b = ctx.createBuffer(1, data.length * 3, rate * 3), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const k = i / 3 | 0, f = i % 3 / 3; d[i] = (data[k] * (1 - f) + (data[k + 1] || 0) * f) * 0.75; } return b; })();
  },
  takes: {},
  say(id, via = 'plain') { // one line of dialogue; via: where you hear it from
    if (!ctx) return; this.room(SAY[id][1] + 0.1, via === 'whisper' ? 0.5 : 0.3); if (this.clip(id, via === 'whisper' ? 1.15 : 1.05, { to: desk })) return;
    const [, , lo, hi, code] = SAY[id], s = ctx.createBufferSource(), t = ctx.currentTime, v = gain(1, desk); s.buffer = this.voice(id, code, SHAPES, lo, hi); talk = { v };
    if (via === 'radio') { const cone = crush(3); cone.connect(filter('highpass', 480, 0.9, filter('lowpass', 2700, 1.1, gain(0.85, v)))); s.connect(gain(1.4, cone)); for (const at of [0, s.buffer.duration + 0.2]) { hit(v, { f: 2100, type: 'bandpass', q: 1.2, v: 0.8, a: 0.002, d: 0.09, at }); tone(v, { type: 'square', from: at ? 900 : 1250, v: 0.05, d: 0.06, at: at + 0.02 }); } s.start(t + 0.14); }
    else if (via === 'tape') { const mic = crush(1.5); mic.connect(filter('highpass', 190, 0.7, filter('lowpass', 4200, 0.7, gain(1.15, v)))); s.connect(gain(1.5, mic)); s.start(t); }
    else if (via === 'whisper') { s.connect(filter('highpass', 420, 0.7, filter('peaking', 2600, 0.8, gain(2.1, v)))); s.start(t); }
    else { const room = gain(1.25, v); s.connect(filter('highpass', 90, 0.7, room)); room.connect(gain(0.25, hall)); s.start(t); }
  },
  scream(span) { // a man, until something stops him
    if (!ctx) return; const t = ctx.currentTime, v = gain(0, out), c = crush(3), raw = gain(0.5, c), o = ctx.createOscillator(), o2 = ctx.createOscillator(), rough = ctx.createOscillator(), wob = ctx.createOscillator(); yell = v; v.connect(hall); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(1.1, t + 0.07);
    for (const [f, q, g] of [[880, 5, 1.1], [1320, 6, 0.9], [2750, 7, 0.55], [3500, 7, 0.3], [420, 2, 0.3]]) c.connect(filter('bandpass', f, q, gain(g, v))); for (const x of [o, o2]) { x.type = 'sawtooth'; x.frequency.setValueAtTime(250, t); x.frequency.exponentialRampToValueAtTime(x === o ? 540 : 546, t + 0.16); x.frequency.linearRampToValueAtTime(600, t + span * 0.6); x.frequency.linearRampToValueAtTime(510, t + span); x.connect(raw); } rough.frequency.value = 71; rough.connect(gain(60, o.frequency)); wob.frequency.value = 7.3; wob.connect(gain(22, o.frequency)); for (const x of [o, o2, rough, wob]) { x.start(t); x.stop(t + span + 0.3); } hit(v, { f: 2400, type: 'bandpass', q: 0.8, v: 0.35, a: 0.05, d: span * 1.4 });
  },
  cut() { if (!ctx || !yell) return; yell.gain.cancelScheduledValues(ctx.currentTime); yell.gain.setValueAtTime(0, ctx.currentTime); yell = null; },
  lids(v = 1) { if (!ctx) return; hit(out, { f: 900, type: 'bandpass', q: 6, v: v * 1.6, a: 0.02, d: 0.07, slideTo: 2600 }); hit(out, { f: 1900, type: 'bandpass', q: 7, v: v * 1.5, a: 0.01, d: 0.05, at: 0.11, slideTo: 800 }); hit(out, { f: 3400, type: 'bandpass', q: 5, v: v * 0.6, d: 0.03, at: 0.14 }); },
  spurt(v) { if (!ctx) return; hit(out, { f: 1500, type: 'bandpass', q: 1.4, v: v * 1.2, a: 0.03, d: 0.24, slideTo: 480 }); for (let i = 0; i < 6; i++) hit(out, { f: 800 + Math.random() * 2200, type: 'bandpass', q: 7, v: v * 0.8, a: 0.001, d: 0.025, at: 0.18 + Math.random() * 0.4, slideTo: 500 }); },
  rain(span) { // thick drops on leaves, and on him
    if (!ctx) return; const v = gain(1.7, out); reel = v; hit(v, { f: 2300, type: 'bandpass', q: 0.5, v: 0.42, a: 1.5, d: span * 1.6, slideTo: 1500 }); hit(v, { f: 420, v: 0.4, a: 1.5, d: span * 1.6 }); for (let i = 0; i < span * 26; i++) { const at = 0.3 + Math.random() * (span - 0.3), f = 600 + Math.random() * 2300; hit(v, { f, type: 'bandpass', q: 7, v: (0.3 + Math.random() * 0.8) * Math.min(1, at / 1.6), a: 0.001, d: 0.02 + Math.random() * 0.04, at, slideTo: f * 0.5 }); }
  },
  glass(v) { if (!ctx) return; hit(out, { f: 5200, type: 'highpass', v: v * 0.9, a: 0.001, d: 0.12 }); for (let i = 0; i < 14; i++) tone(out, { from: 2600 + Math.random() * 5200, v: v * 0.07, a: 0.001, d: 0.08 + Math.random() * 0.3, at: Math.random() ** 2 * 0.4 }); },
  news(from = 0) { // the report, through the car radio
    if (!ctx) return; const v = gain(1, out), t = ctx.currentTime, air = ctx.createBufferSource(), sweep = filter('bandpass', 700, 3, gain(0.22, v)), dial = gain(1, sweep), wait = from ? 0.05 : 0.9; talk = { v }; hit(v, { f: 1800, type: 'bandpass', q: 3, v: 0.5, d: 0.03 });
    air.buffer = hiss; air.loop = true; air.connect(dial); sweep.frequency.setValueAtTime(600, t); sweep.frequency.exponentialRampToValueAtTime(2900, t + 0.5); sweep.frequency.exponentialRampToValueAtTime(1700, t + 0.9); dial.gain.setValueAtTime(from ? 0 : 1, t); dial.gain.linearRampToValueAtTime(0.05, t + 0.9); air.start(t); air.stop(t + 31 - from);
    setTimeout(() => talk && this.room(29 - from, 0.3), wait * 1000 - 50); if (this.clip('news', 1.05, { to: desk, at: wait, from })) return;
    const low = filter('lowpass', 3300, 0.8, gain(1, desk)), cone = crush(1.7), s = ctx.createBufferSource(); cone.connect(filter('highpass', 330, 0.8, low)); s.buffer = this.voice('news'); s.connect(gain(1.5, cone)); s.start(t + wait, from);
  },
  slap() { if (!ctx) return; hit(out, { f: 1500, type: 'bandpass', q: 0.7, v: 0.35, a: 0.14, d: 0.05, slideTo: 3000 }); hit(out, { f: 900, v: 1.3, a: 0.003, d: 0.1, at: 0.19 }); tone(out, { from: 120, until: 55, v: 0.9, d: 0.14, at: 0.19 }); hit(out, { f: 3600, type: 'bandpass', q: 1, v: 0.4, a: 0.02, d: 0.16, at: 0.22 }); },
  timber(p, v) { if (!ctx) return; const n = panner(p.x, 3, p.z); for (let i = 0; i < 7; i++) hit(n, { f: 500 + Math.random() * 1700, type: 'bandpass', q: 3, v: v * 1.7, a: 0.001, d: 0.05, at: Math.random() * 0.5 }); tone(n, { from: 66, until: 27, v: v, a: 0.02, d: 0.6, at: 0.45 }); hit(n, { f: 800, v: v, a: 0.05, d: 0.8, at: 0.4 }); },
  bellow(p, v, span) { // the giant: a furnace door the size of a house groaning open, and the iron ringing after it
    if (!ctx) return; this.roar(p, v * 0.8, span, 0.52); const n = p ? panner(p.x, 9, p.z) : gain(1, out), bus = gain(v, n); bus.connect(hall); for (const [f, g] of [[61, 0.5], [146, 0.34], [203, 0.3], [331, 0.2], [418, 0.16], [687, 0.09]]) { tone(bus, { from: f * 1.06, until: f * 0.93, v: g * 0.55, a: 0.02, d: span * 1.25 }); tone(bus, { from: f * 1.071, until: f * 0.935, v: g * 0.4, a: 0.03, d: span * 1.1 }); }
    for (let i = 0; i < 12; i++) hit(bus, { f: 260 + Math.random() * 500, type: 'bandpass', q: 9, v: 1.6, a: 0.004, d: 0.05, at: i * span * 0.055 + Math.random() * 0.06 });
  },
  jump(land, v) { if (!ctx) return; if (land) { tone(out, { from: 96, until: 44, v: v * 0.7, d: 0.12 }); hit(out, { f: 620, v: v * 0.55, d: 0.11 }); } else hit(out, { f: 760, type: 'bandpass', q: 0.8, v: v * 0.3, a: 0.02, d: 0.12, slideTo: 1500 }); },
  screech(p, v = 1) { // two rasping voices that fold down into a growl
    if (!ctx) return; const n = p ? panner(p.x, 2.4, p.z) : gain(1, out), c = crush(9), g = gain(0.4 * v, n); c.connect(filter('bandpass', 1500, 0.5, g));
    tone(c, { type: 'sawtooth', from: 1250, until: 190, v: 0.5, a: 0.05, d: 1.3 }); tone(c, { type: 'sawtooth', from: 1710, until: 240, v: 0.4, a: 0.09, d: 1.1 }); tone(c, { type: 'square', from: 92, until: 48, v: 0.5, d: 1.5 }); hit(n, { f: 2700, type: 'bandpass', q: 2, v: 0.8 * v, a: 0.04, d: 1, slideTo: 700 });
  },
  scare() { if (!ctx) return; this.screech(null, 2); [233, 247, 349, 370, 1480].forEach(f => tone(out, { type: 'sawtooth', from: f * 1.5, until: f, v: 0.16, d: 1.1 })); tone(out, { from: 120, until: 28, v: 1.3, d: 0.8 }); hit(out, { f: 5000, type: 'highpass', v: 0.5, d: 0.5 }); },
  crunch(v = 1) { // bone, then wet
    if (!ctx) return; for (let i = 0; i < 5; i++) hit(out, { f: 1400 + Math.random() * 2600, type: 'bandpass', q: 4, v: v * 1.1, a: 0.001, d: 0.025, at: i * 0.028 + Math.random() * 0.02 });
    hit(out, { f: 520, q: 5, v: v * 1.3, a: 0.02, d: 0.26, at: 0.05, slideTo: 190 }); hit(out, { f: 1500, type: 'bandpass', q: 2.5, v: v * 0.5, a: 0.03, d: 0.3, at: 0.1, slideTo: 420 }); tone(out, { from: 105, until: 32, v: v * 1.1, d: 0.3 });
  },
  slam() { if (!ctx) return; tone(out, { from: 92, until: 24, v: 1.5, d: 0.5 }); hit(out, { f: 360, v: 1.1, d: 0.22 }); [3130, 3150].forEach(f => tone(out, { from: f, until: f - 30, v: 0.05, a: 0.1, d: 3 })); },
  scrape(v) { if (!ctx) return; hit(out, { f: 900 + Math.random() * 500, type: 'bandpass', q: 0.7, v: v * 0.5, a: 0.09, d: 0.34, slideTo: 380 }); hit(out, { f: 210, v: v * 0.7, a: 0.05, d: 0.25 }); },
  clunk() { if (!ctx) return; hit(out, { f: 1100, v: 0.5, d: 0.05 }); hit(out, { f: 500, v: 0.6, d: 0.09, at: 0.09 }); tone(out, { from: 160, until: 90, v: 0.25, d: 0.06, at: 0.09 }); },
  tick() { if (ctx) hit(out, { f: 2200, type: 'bandpass', q: 3, v: 0.22, d: 0.03 }); },
  far() { if (!ctx) return; const a = Math.random() * 6.28, n = panner(27 + Math.cos(a) * 50, 2, 27 + Math.sin(a) * 50); if (Math.random() < 0.5) { hit(n, { f: 1700, type: 'bandpass', q: 2, v: 3.2, d: 0.06 }); hit(n, { f: 900, v: 2, d: 0.1, at: 0.07 }); } else { tone(n, { type: 'triangle', from: 210, until: 128, v: 1.5, a: 0.5, d: 1.9 }); tone(n, { type: 'sine', from: 316, until: 190, v: 0.7, a: 0.6, d: 1.7 }); } },
  sleep() { ctx?.suspend(); }, wake() { ctx?.resume(); }
};

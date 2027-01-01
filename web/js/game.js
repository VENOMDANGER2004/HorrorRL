// Ties it together: player, night clock, menus, scares.
import * as T from 'three';
import { TILE, learnQ } from './brain.js';
import { buildWorld } from './world.js';
import { growBeast } from './beast.js';
import { Hunter, LEVELS } from './hunter.js';
import { Tape } from './fx.js';
import { Blood } from './blood.js';
import { Kill } from './kill.js';
import { Ending } from './dawn.js';
import { Chart } from './map.js';
import { sound } from './audio.js';
import { SAY } from './lines.js';

const $ = id => document.getElementById(id), $$ = q => [...document.querySelectorAll(q)], clamp = T.MathUtils.clamp, lerp = T.MathUtils.lerp;
const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window && innerWidth < 900;
const NIGHT = 240, START = 0, LENGTH = 360; // four real minutes from 12 AM to 6 AM
const BRAINS = {
  MDP: 'Plans the shortest way to every sound. Never gets lost.',
  Q: 'Learned your map by trial and error while the tape was loading.',
  DQN: 'A small neural network. Good instincts, the odd wrong turn.',
  PPO: 'Plays the odds at every corner, so you can never be sure where it turns.'
};
const NAMES = { level: { EASY: 'Easy', NORMAL: 'Normal', HARD: 'Hard', NIGHTMARE: 'Nightmare' }, brain: { MDP: 'MDP', Q: 'Q-Learning', DQN: 'DQN', PPO: 'PPO' }, calm: { off: 'Full', on: 'Reduced' }, gore: { on: 'On', off: 'Off' }, blur: { on: 'On', off: 'Off' }, quality: { 0: 'Low', 1: 'Medium', 2: 'High' } };
const calmFirst = matchMedia('(prefers-reduced-motion:reduce)').matches, opt = { level: 'NORMAL', brain: 'MDP', calm: calmFirst ? 'on' : 'off', gore: 'on', blur: calmFirst ? 'off' : 'on', quality: touch ? (navigator.deviceMemory || 4) < 4 ? 0 : 1 : 2, volume: 0.8, look: 1, best: {} };
try { Object.assign(opt, JSON.parse(localStorage.horrorrl || '{}')); } catch {}
const save = () => { try { localStorage.horrorrl = JSON.stringify(opt); } catch {} };
document.body.classList.toggle('touch', touch);

let renderer, scene, camera, world, beast, hunter, tape, torch, blood, chart, ending, mode = 'load', time = 0, night = 0, short, slow = 0, shake = 0, film = null, capUntil = 0;
const player = { pos: new T.Vector3(), vel: new T.Vector3(), yaw: 0, pitch: 0, loud: 0, low: false, bob: 0, tall: 1.66, y: 0, vy: 0, ground: true, inside: -1, thump: 0, effort: 0, air: 0, rush: 0 }; // y: feet above the ground; effort: how hard you are breathing
const keys = {}, stick = { x: 0, y: 0, run: false }, aimAt = new T.Vector3(), tmp = new T.Vector3(), tmp2 = new T.Vector3();
const frame = () => new Promise(r => { requestAnimationFrame(r); setTimeout(r, 80); });
async function run(job, from, to, text, report) {
  for (let t = performance.now(); ;) { const s = job.next(); if (s.done) return s.value; if (performance.now() - t > 14) { report(from + (to - from) * s.value, text); await frame(); t = performance.now(); } }
}

export async function load(report) {
  report(0.08, 'Setting up the camera'); await frame();
  renderer = new T.WebGLRenderer({ canvas: $('view'), powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = opt.quality > 0; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; // phones redraw shadows every other frame
  scene = new T.Scene(); camera = new T.PerspectiveCamera(74, 1, 0.07, 400); scene.add(camera);
  report(0.14, 'Raising the ruins and the dead trees'); await frame(); await frame();
  world = buildWorld(scene, opt.quality);
  beast = await run(growBeast(opt.quality), 0.28, 0.72, 'Growing the thing that lives here', report); scene.add(beast.group);
  await run(learnQ(), 0.72, 0.92, 'Teaching it your map', report);
  torch = new T.SpotLight(0xffe2ba, 0, 44, 0.52, 0.85, 1.35); torch.castShadow = opt.quality > 1; torch.shadow.mapSize.setScalar(1024); torch.shadow.bias = -0.003; torch.shadow.camera.near = 0.3; scene.add(torch, torch.target);
  blood = new Blood(scene); hunter = new Hunter(beast, world); tape = new Tape(renderer); short = [420, 560, 860][opt.quality]; chart = new Chart(world, $('radar'), $('field')); ending = new Ending({ renderer, camera, scene, world, beast, tape, opt, quality: opt.quality });
  beast.onStep = (at, v, front) => { const d = Math.hypot(at.x - camera.position.x, at.z - camera.position.z); if (mode === 'load') return; sound.thud(at, v * (front ? 1 : 0.8)); if (mode === 'play') shake = Math.max(shake, v * clamp(1 - d / 17, 0, 1) * 0.5); };
  hunter.events = { chase: () => { if (mode !== 'play') return; sound.screech(hunter.pos); shake = 0.7; tell('g3'); }, heard: () => mode === 'play' && tell('g2'), lost: () => mode === 'play' && tell('g4'), leap: into => { if (mode !== 'play') return; sound.screech(hunter.pos); sound.wail(hunter.pos, 0.9, 1.4); if (into) tell('g5'); } };
  wire(); resize(); addEventListener('resize', resize); toMenu(true);
  report(0.95, 'Adjusting the tracking'); await frame();
  world.update(0, 0, 0, camera.position); beast.update(0.016, 0, { heat: 1 }); renderer.compile(scene, camera); draw(0); mode = 'load';
  report(1, 'Finding the start of the tape'); requestAnimationFrame(loop);
  return { intro };
}
function resize() {
  const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w > h ? 72 : 88; camera.updateProjectionMatrix(); const end = film?.end; tape.size(w, h, end ? Math.min(1080, short * 1.35) : short); if (end?.list) end.frameUp();
}

// --- screens ---
const show = id => { for (const s of ['menu', 'pause', 'end', 'hud']) $(s).hidden = s !== id; };
const openMap = on => { chart.open = on; $('map').hidden = !on; $('tMap').classList.toggle('on', on); };
function page(id) { for (const p of ['home', 'how', 'settings']) $(p).hidden = p !== id; $('menu').scrollTop = 0; }
function paintMenu(hint) {
  for (const b of $$('[data-cycle]')) b.querySelector('b').textContent = NAMES[b.dataset.cycle][opt[b.dataset.cycle]];
  $('about').textContent = hint === 'brain' ? BRAINS[opt.brain] : LEVELS[opt.level].text;
  $('again6').hidden = !(opt.seen || Object.values(opt.best).some(b => b >= 1) || location.hash === '#ending');
  const best = opt.best[opt.level]; $('best').textContent = best ? best >= 1 ? `${NAMES.level[opt.level]}: survived the night` : `${NAMES.level[opt.level]} record: ${clockText(best, true)}` : '';
}
function toMenu(first) {
  mode = 'menu'; night = 0; clean(); film = null; page('home'); paintMenu(); show('menu'); sound.hush(); sound.ambience(0.5); tape.u.blood.value = 0; tape.u.noise.value = 0;
  hunter.tour = [[6, 6], [5, 7], [6, 5], [5, 6]]; hunter.reset(5, 6); if (first) show('none');
}
function start() {
  hunter.tour = null; hunter.level = LEVELS[opt.level]; hunter.brain = opt.brain; hunter.reset(0, 0); night = 0; time = 0; shake = 0; film = null;
  player.pos.set(9 * TILE, 0, 9 * TILE); player.vel.set(0, 0, 0); Object.assign(player, { yaw: Math.PI / 4, pitch: 0, loud: 0, low: false, lit: true, y: 0, vy: 0, ground: true, inside: -1, thump: 0, effort: 0, air: 1, rush: 0 });
  clean(); mode = 'play'; show('hud'); $('mode').innerHTML = `${NAMES.level[opt.level]}<br>${NAMES.brain[opt.brain]}`; chart.reset(); openMap(false); buttons();
  sound.ambience(0.9); sound.clunk(); grab(); spoke = -9; tell('g1'); hint = touch ? 'Push the stick all the way to run. Jump at a window to climb in.' : 'Shift runs, Space jumps, C sneaks, F is your torch.';
}
function grab() {
  if (!touch) { try { $('view').requestPointerLock()?.catch?.(() => {}); } catch {} return; }
  const go = document.documentElement.requestFullscreen?.(); go?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
}
function pause() { if (mode !== 'play') return; mode = 'pause'; show('pause'); sound.sleep(); document.exitPointerLock?.(); }
function resume() { mode = 'play'; show('hud'); sound.wake(); grab(); }
function finish(won) {
  mode = 'end'; beast.group.visible = !won; document.exitPointerLock?.(); sound.hush(); sound.ambience(won ? 0.5 : 0.25); const part = won ? 1 : night / NIGHT, record = part > (opt.best[opt.level] || 0);
  if (record) { opt.best[opt.level] = part; save(); }
  $('endTitle').textContent = won ? '6 AM' : 'Signal lost'; $('end').classList.toggle('won', won);
  $('endText').textContent = won ? `You lasted the night on ${NAMES.level[opt.level]}. The ash was not the last of them.` : `The tape ends at ${clockText(part, true)}.${record ? ' Your longest night yet.' : ''}`; show('end');
}
let hint = '', spoke = -9;
function tell(id) { const [text, secs] = SAY[id]; say(text, Math.max(2.4, secs + 0.6)); if (time - spoke > 1.5) { spoke = time; sound.say(id, 'whisper'); } } // Vaibhav, under his breath
function say(text, secs = 2.4) { $('caption').textContent = text; $('caption').classList.add('on'); capUntil = time + secs; }
function clockText(part, brief) {
  const s = (START + LENGTH * part) * 60, h = (s / 3600 | 0) % 24, m = (s / 60 | 0) % 60, two = n => String(n).padStart(2, '0'), ap = h < 12 ? 'AM' : 'PM', h12 = h % 12 || 12;
  return brief ? `${h12}:${two(m)} ${ap}` : `${ap} ${two(h12)}:${two(m)}:${two(s % 60 | 0)}`;
}
const buttons = () => { $('tSneak').classList.toggle('on', player.low); $('tLight').classList.toggle('on', player.lit); };

// --- input ---
function wire() {
  const act = { play: start, resume, again: () => { sound.wake(); start(); }, quit: () => { sound.wake(); toMenu(); }, ending: () => sunrise(true) };
  for (const b of $$('.screen button')) b.addEventListener('click', () => {
    sound.tick(); const { do: d, page: p, cycle: c } = b.dataset;
    if (d) act[d](); if (p) page(p);
    if (c) { const list = Object.keys(NAMES[c]), v = list[(list.indexOf(String(opt[c])) + 1) % list.length]; opt[c] = c === 'quality' ? +v : v; save(); paintMenu(c); if (c === 'quality') { clearTimeout(wire.t); wire.t = setTimeout(() => location.reload(), 1400); } }
  });
  for (const b of $$('[data-cycle=brain]')) b.addEventListener('pointerenter', () => paintMenu('brain')); $$('[data-cycle=level]')[0].addEventListener('pointerenter', () => paintMenu('level'));
  const sliders = [...document.querySelectorAll('[data-opt]')], paintSliders = () => { for (const s of sliders) { const v = opt[s.dataset.opt]; s.value = v; s.nextElementSibling.textContent = s.dataset.opt === 'volume' ? Math.round(v * 100) + '%' : v.toFixed(1); } }; paintSliders();
  for (const s of sliders) s.oninput = () => { opt[s.dataset.opt] = +s.value; sound.setVolume(opt.volume); save(); paintSliders(); }; sound.volume = opt.volume;
  const toggle = { KeyC: () => { player.low = !player.low; buttons(); }, KeyF: () => { player.lit = !player.lit; sound.tick(); buttons(); }, Space: jump, KeyM: () => openMap(!chart.open), Tab: () => openMap(!chart.open), KeyP: pause, Escape: pause };
  addEventListener('keydown', e => { if (e.repeat) return; keys[e.code] = true; if (mode === 'play') { toggle[e.code]?.(); if (/Arrow|Space|Tab/.test(e.code)) e.preventDefault(); } else if (mode === 'end' && e.code === 'KeyR') start(); });
  addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (!touch) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.sleep(); } else if (mode !== 'pause') sound.wake(); });
  const turn = (dx, dy, k) => { player.yaw -= dx * k * opt.look; player.pitch = clamp(player.pitch - dy * k * opt.look, -1.35, 1.35); };
  const skip = () => { if (mode !== 'film') return; if (film?.kill?.t > 2) endKill(); else if (film?.end?.t > 1 && film.end.skip()) morning(); }; addEventListener('keydown', e => /Enter|Escape/.test(e.code) && skip()); addEventListener('pointerdown', skip);
  let locked = false; document.addEventListener('pointerlockchange', () => { const now = document.pointerLockElement === $('view'); if (locked && !now) pause(); locked = now; });
  addEventListener('mousemove', e => { if (mode === 'play' && !touch && (locked || e.buttons)) turn(clamp(e.movementX, -200, 200), clamp(e.movementY, -200, 200), 0.0021); });
  $('view').addEventListener('click', () => { if (mode === 'play' && !locked) grab(); });
  const ring = $('ring'), knob = $('knob'); let L = null, R = null;
  $('padL').addEventListener('pointerdown', e => { if (L) return; L = { id: e.pointerId, x: e.clientX, y: e.clientY }; $('padL').setPointerCapture(e.pointerId); ring.classList.add('live'); ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px'; });
  $('padL').addEventListener('pointermove', e => { if (L?.id !== e.pointerId) return; const dx = e.clientX - L.x, dy = e.clientY - L.y, d = Math.hypot(dx, dy), m = Math.min(1, d / 46); stick.run = d > 64; stick.x = d ? dx / d * m : 0; stick.y = d ? dy / d * m : 0; const k = Math.min(d, 62) / (d || 1); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; ring.classList.toggle('run', stick.run); });
  const drop = e => { if (L?.id !== e.pointerId) return; L = null; stick.x = stick.y = 0; stick.run = false; ring.classList.remove('live', 'run'); ring.style.left = ring.style.top = knob.style.transform = ''; };
  $('padL').addEventListener('pointerup', drop); $('padL').addEventListener('pointercancel', drop);
  $('padR').addEventListener('pointerdown', e => { if (R) return; R = { id: e.pointerId, x: e.clientX, y: e.clientY }; $('padR').setPointerCapture(e.pointerId); });
  $('padR').addEventListener('pointermove', e => { if (R?.id !== e.pointerId) return; turn(e.clientX - R.x, e.clientY - R.y, 0.0052); R.x = e.clientX; R.y = e.clientY; });
  const off = e => { if (R?.id === e.pointerId) R = null; }; $('padR').addEventListener('pointerup', off); $('padR').addEventListener('pointercancel', off);
  $('tSneak').addEventListener('pointerdown', toggle.KeyC); $('tLight').addEventListener('pointerdown', toggle.KeyF); $('tPause').addEventListener('pointerdown', pause); $('tJump').addEventListener('pointerdown', jump); for (const b of ['tMap', 'radar']) $(b).addEventListener('pointerdown', () => openMap(!chart.open));
}

// --- player ---
function jump() { const p = player; if (mode !== 'play' || !p.ground) return; p.vy = 6.1; p.ground = false; p.climbed = false; sound.jump(false, 1); }
function walk(dt) {
  const p = player, x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x, y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + stick.y, push = Math.min(1, Math.hypot(x, y));
  const run = (keys.ShiftLeft || keys.ShiftRight || stick.run) && push > 0.5; if (run && p.low) { p.low = false; buttons(); }
  const top = (run ? 6.1 : p.low ? 1.7 : 3.3) * push, s = Math.sin(p.yaw), c = Math.cos(p.yaw), n = Math.hypot(x, y) || 1, k = 1 - Math.exp(-dt * (p.ground ? run ? 7 : 11 : 3));
  p.vel.x += ((x * c + y * s) / n * top - p.vel.x) * k; p.vel.z += ((y * c - x * s) / n * top - p.vel.z) * k;
  const ox = p.pos.x, oz = p.pos.z; p.pos.addScaledVector(p.vel, dt); const spot = world.walk(p.pos, 0.34, p.y), speed = Math.hypot(p.pos.x - ox, p.pos.z - oz) / Math.max(dt, 1e-4); p.inside = spot.inside;

  // jumping: near a sill, hands on the ledge give one extra pull so you make it through
  if (!p.ground || p.y > spot.floor + 0.01) {
    p.ground = false; p.vy -= 15 * dt; p.y += p.vy * dt; if (spot.near && !p.climbed && push > 0.2 && p.vy < 1.5 && p.y > 0.25 && p.y < 1) { p.vy = 3.6; p.climbed = true; }
    if (p.y <= spot.floor && p.vy <= 0) { p.y = spot.floor; p.ground = true; p.thump = p.low ? 0 : 0.3; sound.jump(true, p.low ? 0.25 : 1); p.tall -= 0.22; p.vy = 0; }
  } else if (spot.near && !p.hinted && p.y === 0) { p.hinted = true; say(touch ? 'Tap Jump to climb through the window.' : 'Press Space to climb through the window.'); }
  p.thump = Math.max(0, p.thump - dt); p.loud = Math.max(speed < 0.7 || p.low || !p.ground ? 0 : run ? 1 : 0.5, p.thump > 0 ? 0.7 : 0);
  const was = p.bob; if (p.ground) p.bob += speed * dt * (run ? 0.42 : 0.56); if (Math.floor(was) !== Math.floor(p.bob) && speed > 0.5) sound.step(run ? 1 : p.low ? 0.12 : 0.5);

  // breath: quickens with running and with fear, settles when you stop
  const fear = hunter.mode === 'chase' ? 0.8 : clamp(1 - hunter.dist / 16, 0, 1) * 0.6, work = Math.max(run && speed > 3 ? 1 : 0, fear); p.effort += (work - p.effort) * (1 - Math.exp(-dt * (work > p.effort ? 0.55 : 0.2)));
  if ((p.air -= dt) < 0) { const span = lerp(1.5, 0.34, p.effort); sound.breathe((0.14 + p.effort * 0.86) * (p.low ? 0.5 : 1), span); p.air = span * lerp(2.5, 2.15, p.effort); }

  p.rush += ((run && speed > 3.5 ? 1 : 0) - p.rush) * (1 - Math.exp(-dt * 6)); const fov = (innerWidth > innerHeight ? 72 : 88) + p.rush * 9; if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
  p.tall += ((p.low ? 1.02 : 1.66) - (spot.near && p.y > 0.5 ? 0.42 : 0) - p.tall) * (1 - Math.exp(-dt * 8)); const a = p.bob * Math.PI, w = p.ground ? Math.min(1, speed / 3.3) : 0;
  camera.position.set(p.pos.x + Math.cos(a) * 0.03 * w * c, p.y + p.tall + Math.abs(Math.sin(a)) * 0.055 * w * (run ? 1.5 : 1), p.pos.z - Math.cos(a) * 0.03 * w * s);
  camera.rotation.set(p.pitch + Math.sin(time * 1.1) * 0.004 - clamp(p.vy, -6, 6) * 0.006, p.yaw, Math.cos(a) * (0.006 + p.rush * 0.008) * w, 'YXZ');
}
const gaze = new T.Vector3(0, 0, -1), flip = new T.Quaternion();
function smear(dt, amount, rush) { // motion blur: how far the picture slid since the last frame, plus streaks while sprinting
  tmp.copy(gaze).applyQuaternion(flip.copy(camera.quaternion).invert()); gaze.set(0, 0, -1).applyQuaternion(camera.quaternion); const m = tape.u.move.value, k = amount * 0.5 * Math.min(1, 0.016 / dt) / Math.tan(camera.fov * Math.PI / 360) * (opt.blur === 'on' ? 1 : 0), d = Math.max(0.2, -tmp.z);
  m.x = clamp(tmp.x / d * k / camera.aspect, -0.05, 0.05); m.y = clamp(tmp.y / d * k, -0.05, 0.05); m.z = opt.blur === 'on' ? rush : 0;
}
function light(on) {
  torch.position.copy(camera.position).add(tmp.set(0.22, -0.2, 0.05).applyQuaternion(camera.quaternion)); tmp2.set(0, -0.02, -10).applyQuaternion(camera.quaternion).add(camera.position);
  aimAt.lerp(tmp2, 0.3); if (aimAt.distanceTo(tmp2) > 9) aimAt.copy(tmp2); torch.target.position.copy(aimAt);
  const near = clamp(1 - hunter.dist / 15, 0, 1); torch.intensity += ((on ? 100 * (Math.random() < near * 0.22 ? 0.35 : 1) : 0) - torch.intensity) * 0.5; // the torch stutters when it is close
}

// --- scares ---
function clean() { beast.group.visible = true; blood.clear(); tape.wipe(); beast.gore.value = beast.burn.value = 0; tape.u.gore.value = tape.u.wet.value = tape.u.blood.value = 0; $('skip').hidden = true; }
function scare(after, hold) { // put its face in front of the lens
  mode = 'film'; film = { t: 0, hold, after, from: camera.quaternion.clone() }; const dir = tmp.set(hunter.pos.x - camera.position.x, 0, hunter.pos.z - camera.position.z); if (dir.lengthSq() < 0.01) dir.set(0, 0, -1).applyQuaternion(camera.quaternion).setY(0); film.dir = dir.clone().normalize();
  const h = Math.atan2(-film.dir.x, -film.dir.z); hunter.heading = h; beast.place(camera.position.x + film.dir.x * 3.6, camera.position.z + film.dir.z * 3.6, h); beast.rear = 0; beast.low = 1; beast.jaw = 0.5; beast.last = h; camera.fov = innerWidth > innerHeight ? 58 : 76; camera.updateProjectionMatrix(); beast.lookNow.copy(camera.position).add(tmp2.set(-film.dir.z * 1.3, 0.3, film.dir.x * 1.3)); sound.scare(); document.exitPointerLock?.(); if (!$('hud').hidden) show('none');
}
function playFilm(dt) {
  const f = film, cam = camera.position, tallView = innerHeight > innerWidth ? 0.75 : 0; f.t += dt; const k = 1 - Math.pow(1 - clamp(f.t / 0.3, 0, 1), 3), z = lerp(4.6, 2.5 + tallView, k) - clamp(f.t - f.hold + 0.3, 0, 0.3) * 0.8;
  const side = new T.Vector3(-f.dir.z, 0, f.dir.x); beast.pos.copy(cam).addScaledVector(f.dir, z).addScaledVector(side, -0.45).setY(0); beast.tilt = -0.3;
  beast.update(dt, 0, { low: 1.1, jaw: 1, heat: 1, look: tmp2.copy(cam).addScaledVector(side, 1.3).setY(1.9) }); const face = beast.headAt(new T.Vector3()); camera.lookAt(face.x, face.y - 0.2, face.z); const to = camera.quaternion.clone(); camera.quaternion.copy(f.from).slerp(to, clamp(f.t / 0.12, 0, 1));
  const j = opt.calm === 'on' ? 0.004 : 0.03; camera.rotateX((Math.random() - 0.5) * j); camera.rotateZ((Math.random() - 0.5) * j); light(true); aimAt.copy(face); torch.target.position.copy(face); torch.position.copy(cam).addScaledVector(side, -0.3); torch.position.y += 0.1; torch.intensity = 7;
  tape.u.noise.value = f.t > f.hold - 0.12 ? 0.9 : 0.2; if (f.t > f.hold) { const go = f.after; film = null; resize(); go(); }
}
function kill() {
  scare(null, 99); const den = player.inside >= 0 ? world.boxes[player.inside] : null;
  film.kill = new Kill({ camera, world, beast, tape, blood, torch, opt }, film.dir, den); $('skip').textContent = touch ? 'Tap to skip' : 'Press Enter to skip';
}
function endKill() { film = null; camera.fov = 70; camera.updateProjectionMatrix(); $('skip').hidden = true; tape.u.fade.value = 0; if (opt.gore === 'on') tape.u.gore.value = 1; tape.u.blood.value = opt.gore === 'on' ? 0.1 : 0.85; finish(false); }
async function sunrise(again) { // 6 AM: hold on black while the last scenes are set up, then roll
  mode = 'wait'; film = { end: ending }; show('none'); document.exitPointerLock?.(); sound.hush(); sound.ambience(0.1); clean(); tape.u.fade.value = 1; draw(0); $('reel').hidden = false; ending.list = null; ending.title('6:00 AM'); opt.seen = true; save(); const since = performance.now(), replay = again === true;
  try { await new Promise(r => setTimeout(r, 1300)); await ending.build(); } catch (err) { console.warn(err); film = null; ending.title(''); $('reel').hidden = true; if (replay) toMenu(); else { tape.u.fade.value = 0; finish(true); } return; }
  await new Promise(r => setTimeout(r, Math.max(300, 2600 - performance.now() + since))); ending.title(''); film = { end: ending, replay }; torch.intensity = 0; ending.play(); resize(); $('skip').textContent = touch ? 'Tap to skip ahead' : 'Press Enter to skip ahead'; mode = 'film';
}
function morning() { const replay = film.replay; film = null; $('skip').hidden = true; camera.position.set(47.3, 1.55, 9.4); camera.lookAt(40, 2.2, 5); resize(); hunter.reset(0, 0); if (replay) { toMenu(); tape.u.fade.value = 1; } else { night = NIGHT; finish(true); } }
function intro() {
  if (location.hash === '#ending') { sound.start(); sunrise(true); return; }
  sound.start(); sound.clunk(); camera.position.set(4.9 * TILE, 1.6, 8.5 * TILE); camera.rotation.set(0, 0.6, 0, 'YXZ'); hunter.pos.set(4.9 * TILE - 3, 0, 8.5 * TILE - 4); tape.u.fade.value = 1;
  if (opt.calm === 'on') { toMenu(); return; }
  mode = 'wait'; setTimeout(() => { tape.u.fade.value = 0; scare(() => { toMenu(); tape.u.fade.value = 1; }, 0.95); }, 900);
}

// --- frame ---
let drawn = 0;
function drawHud() {
  $('clock').textContent = clockText(night / NIGHT); if (hint && time > 3.6) { say(hint, 5); hint = ''; } $('caption').classList.toggle('on', time < capUntil);
  const bars = Math.round(player.loud * 6) - (player.loud && Math.random() < 0.4 ? 1 : 0); $$('.mic i').forEach((b, i) => { b.className = i < bars ? i > 3 ? 'hot' : 'on' : ''; }); $('stance').textContent = !player.ground ? 'in the air' : player.low ? 'sneaking' : player.loud > 0.8 ? 'running' : player.loud ? 'walking' : 'silent';
  const fresh = time - drawn > 0.05; if (fresh) drawn = time; const far = chart.paint(time, player, hunter, fresh); $('dist').textContent = `${far} m`; $('dist').classList.toggle('calm', hunter.mode !== 'chase' && far > 14);
}
let odd = 0;
function draw(dt) { renderer.shadowMap.needsUpdate = opt.quality > 1 || (odd ^= 1) === 1; tape.u.calm.value = opt.calm === 'on' ? 1 : 0; const end = film?.end?.list ? ending : null; world.update(time, dt, end ? 1 : mode === 'menu' ? 0.02 : night / NIGHT, camera.position, end ? ending.rise : mode === 'end' && night >= NIGHT ? 1 : 0); if (end) renderer.shadowMap.needsUpdate = true; tape.render(end?.set || scene, camera, performance.now() / 1000);
  if (end?.snap) { end.snap = false; tape.crop(); tape.render(scene, camera, performance.now() / 1000); const v = renderer.domElement, c = document.createElement('canvas'), k = Math.min(v.width / 3, v.height / 2); c.width = 840; c.height = 560; c.getContext('2d').drawImage(v, (v.width - k * 3) / 2, (v.height - k * 2) * 0.55, k * 3, k * 2, 0, 0, 840, 560); end.photo = c; end.frameUp(); tape.render(scene, camera, performance.now() / 1000); } // the press photo for the front page
}
let before = 0, pulse = 0, farAt = 12;
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - before) / 1000, dt = clamp(raw, 0.001, 0.05); before = now; if (mode === 'load' || document.hidden) return;
  if (raw < 0.5) { slow = slow * 0.97 + raw * 0.03; if (slow > 0.03 && short > 300 && now > 9000 && !window.game) { short = Math.max(300, short * 0.85); slow = 0.02; tape.size(innerWidth, innerHeight, short); } } // drop resolution on slow phones
  if (mode !== 'pause') time += dt; const u = tape.u;
  if (mode !== 'play' && mode !== 'film') u.move.value.set(0, 0, 0);
  if (mode === 'menu') {
    hunter.update(dt, null); const t = time * 0.12; camera.position.set(7.9 * TILE, 1.45 + Math.sin(t * 1.7) * 0.06, 6.1 * TILE + Math.sin(t) * 0.5); camera.lookAt(5 * TILE, 2.5, (innerWidth > innerHeight ? 6.9 : 5.7) * TILE + Math.sin(t * 0.8) * 0.8); torch.intensity = 0; u.noise.value = 0.06; u.fade.value = Math.max(0, u.fade.value - dt * 1.4);
  } else if (mode === 'play') {
    u.fade.value = Math.max(0, u.fade.value - dt * 2); night += dt; walk(dt); hunter.update(dt, player); const d = hunter.dist, close = clamp(1 - d / 17, 0, 1), chase = hunter.mode === 'chase';
    smear(dt, 0.25 + player.rush, player.rush * 0.125); shake = Math.max(0, shake - dt * 1.5); const j = shake * shake * (opt.calm === 'on' ? 0.008 : 0.045); camera.rotateX((Math.random() - 0.5) * j); camera.rotateZ((Math.random() - 0.5) * j); light(player.lit);
    u.noise.value = close * close * 0.42 + (Math.random() < 0.004 ? 0.2 : 0); sound.listener(camera.position, player.yaw); sound.beast(hunter.pos, beast.heat.value, close, chase);
    pulse -= dt; if (pulse < 0 && d < 24) { sound.heart(clamp(1.1 - d / 24, 0.1, 0.9)); pulse = lerp(0.46, 1.25, clamp(d / 24, 0, 1)); } farAt -= dt; if (farAt < 0) { if (Math.random() < 0.55) sound.wail(hunter.pos, 2.4, 2.2 + Math.random()); else sound.far(); farAt = 9 + Math.random() * 13; }
    if (night > 70 && !ending.warmed) { ending.warmed = true; ending.warm(); } if (night >= NIGHT) sunrise(); else if (d < 2.5 && (hunter.den >= 0 || player.inside < 0) && !hunter.leap) { sound.hush(); kill(); }
    drawHud();
  } else if (mode === 'film') { if (film.kill) { $('skip').hidden = film.kill.t < 2; if (film.kill.step(dt)) endKill(); } else if (film.end) { u.move.value.set(0, 0, 0); $('skip').hidden = !(film.end.t > 1 && film.end.t < 4.5); for (let left = clamp(raw, 0.001, 0.25); left > 0 && film?.end; left -= 0.05) if (film.end.step(Math.min(left, 0.05))) morning(); } else playFilm(dt); if (film && !film.end) smear(dt, 0.9, 0); } else if (mode === 'end') { u.noise.value = $('end').classList.contains('won') ? 0.04 : 0.34; u.wet.value += dt; tape.tick(dt); blood.update(dt); } else if (mode === 'pause') return;
  draw(mode === 'end' ? 0 : dt);
}

// The loading screen. Progress is not a bar: it is how far away the thing in the dark is.
const $ = id => document.getElementById(id), cv = $('dark'), c = cv.getContext('2d');
let real = 0, shown = 0, label = '', done = false, over = false, W, H, last = 0;
const t0 = performance.now(), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
addEventListener('resize', size); size();
const trees = Array.from({ length: 26 }, (_, i) => ({ x: (Math.random() - 0.5) * 2.6, z: 0.25 + i / 26, w: 0.5 + Math.random(), b: Math.random() * 6 }));

function beast(x, y, s, t, near) { // a shape with a fire behind its ribs
  const beat = Math.exp(-((t * 1.1) % 1) * 5), k = 0.55 + beat * 0.45, sway = Math.sin(t * 2.1) * 0.035;
  c.save(); c.translate(x + sway * s, y); c.scale(s, s);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1.5); g.addColorStop(0, `rgba(255,98,24,${0.75 * k})`); g.addColorStop(0.35, `rgba(190,46,8,${0.34 * k})`); g.addColorStop(1, 'rgba(90,12,0,0)'); c.fillStyle = g; c.fillRect(-1.6, -1.6, 3.2, 3.2);
  const skin = '#050201', both = f => { f(); c.scale(-1, 1); f(); c.scale(-1, 1); };
  c.fillStyle = c.strokeStyle = skin; c.lineCap = c.lineJoin = 'round';
  both(() => { // shoulders, waist, back spines, long arms with claws, torn ears
    c.beginPath(); c.moveTo(-0.01, -0.6); c.bezierCurveTo(0.3, -0.66, 0.62, -0.52, 0.56, -0.2); c.bezierCurveTo(0.5, 0.1, 0.3, 0.3, 0.2, 0.62); c.lineTo(-0.01, 0.66); c.fill();
    for (const [a, r, w] of [[0.16, 0.3, 0.05], [0.3, 0.42, 0.06], [0.45, 0.3, 0.05]]) { c.beginPath(); c.moveTo(a - w, -0.5); c.quadraticCurveTo(a, -0.62 - r * 0.5, a + 0.1, -0.56 - r); c.quadraticCurveTo(a + 0.06, -0.6, a + w, -0.46); c.fill(); }
    c.lineWidth = 0.19; c.beginPath(); c.moveTo(0.5, -0.36); c.quadraticCurveTo(0.84, -0.02, 0.8, 0.42 + sway); c.stroke(); c.lineWidth = 0.11; c.beginPath(); c.moveTo(0.8, 0.42 + sway); c.quadraticCurveTo(0.74, 0.8, 0.64, 1.2); c.stroke();
    c.lineWidth = 0.03; for (const q of [-0.1, 0, 0.1]) { c.beginPath(); c.moveTo(0.64, 1.18); c.quadraticCurveTo(0.64 + q * 1.4, 1.3, 0.6 + q * 1.5, 1.44); c.stroke(); }
    c.beginPath(); c.moveTo(0.08, -0.62); c.quadraticCurveTo(0.16, -0.94, 0.4 + sway, -1.06); c.lineTo(0.36, -0.95); c.lineTo(0.41, -0.9); c.quadraticCurveTo(0.34, -0.7, 0.18, -0.48); c.fill();
  });
  const fire = c.createRadialGradient(0, 0.02, 0, 0, 0.02, 0.5); fire.addColorStop(0, `rgba(255,${196 + beat * 40 | 0},110,${0.75 + k * 0.25})`); fire.addColorStop(0.4, `rgba(255,98,22,${k})`); fire.addColorStop(1, `rgba(120,16,2,${0.3 * k})`);
  both(() => { c.fillStyle = fire; for (let i = 0; i < 7; i++) { const q = -0.24 + i * 0.095, w = 0.43 - i * 0.034, h = 0.05 - i * 0.003; c.beginPath(); c.moveTo(0.035, q + h * 0.5); c.bezierCurveTo(w * 0.5, q - h * 1.3, w * 0.95, q - h * 0.4, w, q + 0.12); c.bezierCurveTo(w * 0.86, q + h * 0.9, w * 0.5, q + h * 0.25, 0.035, q + h * 1.35); c.fill(); } });
  c.fillStyle = skin; both(() => { c.beginPath(); c.moveTo(-0.005, -0.72); c.quadraticCurveTo(0.17, -0.72, 0.17, -0.55); c.quadraticCurveTo(0.14, -0.32, 0.075, -0.16); c.lineTo(-0.005, -0.12); c.fill(); });
  c.fillStyle = `rgba(255,170,90,${0.5 * k})`; both(() => { for (let i = 0; i < 4; i++) { const x0 = 0.012 + i * 0.022, y0 = -0.14 - i * 0.024; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + 0.014, y0 - 0.004); c.lineTo(x0 + 0.008, y0 + 0.055); c.fill(); } });
  c.restore();
}
function frame(now) {
  if (over) return; requestAnimationFrame(frame);
  const t = (now - t0) / 1000, dt = Math.min(0.1, t - last); last = t;
  shown += Math.max(0, Math.min(Math.min(real, t / 4.2) - shown, dt * 0.55)); if (real >= 1 && shown > 0.995) shown = 1;
  const away = Math.pow(1 - shown, 1.35) * 96, s = Math.min(W, H) * (0.035 + 0.43 / (1 + away * 0.24)), gait = still ? 0 : Math.sin(t * 3) * (away > 1 ? 1 : 0.2);
  const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#040100'); sky.addColorStop(0.62, '#1d0703'); sky.addColorStop(1, '#050201'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
  const x = W * (W > H ? 0.64 : 0.5), y = H * 0.47 + gait * s * 0.03;
  const draw = f => { for (const r of trees) { const d = r.z * 40; if (f(d)) { const k = 1 / (0.4 + d * 0.1), px = W / 2 + r.x * W * 0.55 * k, w = r.w * 15 * k; c.fillStyle = `rgba(${30 - d * 0.5},${11 - d * 0.17},${7 - d * 0.1},.95)`; c.beginPath(); c.moveTo(px - w, H); c.lineTo(px - w * 0.35 + r.b * k, 0); c.lineTo(px + w * 0.35 + r.b * k, 0); c.lineTo(px + w, H); c.fill(); } } };
  draw(d => d > away); beast(x, y, s, t, away); draw(d => d <= away && d > 9);
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(224,190,160,${Math.random() * 0.09})`; c.fillRect(Math.random() * W, Math.random() * H, Math.random() * 3 + 1, 1); }
  if (!still) { c.fillStyle = 'rgba(224,190,160,.035)'; c.fillRect(0, (t * 70) % (H + 60) - 60, W, 46); }
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, Math.max(W, H) * 0.7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.85)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  if (!done) { $('stage').textContent = label; $('metres').textContent = Math.ceil(away) + ' m'; }
  if (shown === 1 && !done) { done = true; $('stage').textContent = 'Tape ready'; $('lead').textContent = ''; $('metres').textContent = "It's here"; $('trail').textContent = ''; $('begin').hidden = false; $('begin').focus({ preventScroll: true }); }
}
requestAnimationFrame(frame);

try {
  const { load } = await import('./game.js');
  const game = await load((p, text) => { real = p; label = text; });
  $('begin').onclick = () => { over = true; $('load').remove(); document.body.classList.remove('loading'); game.intro(); };
} catch (err) {
  console.error(err); over = true;
  $('lead').textContent = ''; $('trail').textContent = ''; $('metres').textContent = 'No signal';
  $('stage').textContent = /webgl/i.test(err.message) ? 'This browser has 3D graphics turned off. Try the latest Chrome, Edge, Firefox or Safari.' : "The tape didn't load. Check your connection and refresh the page.";
}

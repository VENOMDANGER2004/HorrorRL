// Cinderjaw: an original creature. Eyeless, bat-eared, walks on its knuckles, with a fire burning inside its ribs.
// The body is a distance field turned into a mesh at load time, then bent by a skeleton whose feet stay planted.
import * as T from 'three';

export const V = (x, y, z) => new T.Vector3(x, y, z), lerp = T.MathUtils.lerp, clamp = T.MathUtils.clamp, smooth = T.MathUtils.smoothstep;
// bones: 0 hips 1 spine 2 chest 3 neck 4 head 5 jaw 6/7 ears 8-10/11-13 arms 14-16/17-19 legs (left first)
const JOINT = [V(0, 1.72, -0.85), V(0, 1.88, -0.38), V(0, 2.12, 0.1), V(0, 2.3, 0.72), V(0, 2.44, 1.18), V(0, 2.32, 1.24), V(0.15, 2.62, 1.2), 0, V(0.5, 2.24, 0.5), V(0.83, 1.4, 0.2), V(0.78, 0.28, 0.72), 0, 0, 0, V(0.3, 1.64, -0.78), V(0.5, 1, -0.3), V(0.46, 0.42, -1)];
const PARENT = [-1, 0, 1, 2, 3, 4, 4, 4, 2, 8, 9, 2, 11, 12, 0, 14, 15, 0, 17, 18];
const MIRROR = [0, 1, 2, 3, 4, 5, 7, 6, 11, 12, 13, 8, 9, 10, 17, 18, 19, 14, 15, 16];
for (let i = 0; i < 20; i++) if (!JOINT[i]) { const o = JOINT[MIRROR[i]]; JOINT[i] = V(-o.x, o.y, o.z); }

// flesh: [ax,ay,az, bx,by,bz, radiusA, radiusB, bone, group]   groups: 0 ribcage, 1 body, 2 head, 3 jaw
const FLESH = [
  [0, 1.9, -0.36, 0, 2.14, 0.06, 0.17, 0.25, 1, 0], [0, 2.1, 0.08, 0, 2.1, 0.72, 0.45, 0.38, 2, 0], [0.06, 2.5, 0.12, 0.3, 2.44, 0.5, 0.17, 0.2, 2, 0],
  [0, 1.74, -0.9, 0, 1.88, -0.4, 0.25, 0.19, 0, 1], [0.18, 1.8, -0.9, 0.3, 1.64, -0.76, 0.16, 0.18, 0, 1],
  [0.4, 2.3, 0.5, 0.52, 2.22, 0.5, 0.19, 0.2, 8, 1], [0.5, 2.22, 0.5, 0.82, 1.42, 0.2, 0.17, 0.09, 8, 1], [0.84, 1.42, 0.14, 0.83, 1.36, 0.2, 0.1, 0.1, 9, 1],
  [0.83, 1.38, 0.2, 0.78, 0.3, 0.72, 0.1, 0.06, 9, 1], [0.84, 1.24, 0.27, 0.81, 0.8, 0.5, 0.11, 0.08, 9, 1],
  [0.78, 0.28, 0.72, 0.78, 0.13, 0.95, 0.075, 0.08, 10, 1], [0.72, 0.13, 0.95, 0.62, 0.07, 1.24, 0.05, 0.036, 10, 1], [0.78, 0.13, 0.96, 0.8, 0.07, 1.32, 0.05, 0.036, 10, 1], [0.84, 0.13, 0.94, 0.97, 0.07, 1.2, 0.05, 0.036, 10, 1],
  [0.3, 1.62, -0.78, 0.5, 1, -0.3, 0.22, 0.11, 14, 1], [0.5, 1, -0.3, 0.46, 0.44, -0.98, 0.11, 0.06, 15, 1], [0.5, 0.95, -0.42, 0.48, 0.7, -0.72, 0.1, 0.07, 15, 1],
  [0.46, 0.42, -1, 0.46, 0.12, -0.74, 0.065, 0.075, 16, 1], [0.42, 0.12, -0.74, 0.34, 0.06, -0.46, 0.048, 0.036, 16, 1], [0.48, 0.12, -0.74, 0.52, 0.06, -0.42, 0.048, 0.036, 16, 1],
  [0, 2.3, 0.62, 0, 2.44, 1.14, 0.23, 0.15, 3, 1], [0.11, 2.14, 0.8, 0.07, 2.34, 1.2, 0.05, 0.045, 3, 1],
  [0, 2.5, 1.16, 0, 2.5, 1.42, 0.17, 0.15, 4, 2], [0, 2.47, 1.42, 0, 2.37, 2.02, 0.125, 0.062, 4, 2], [0.13, 2.43, 1.28, 0.07, 2.36, 1.74, 0.05, 0.034, 4, 2], [0.02, 2.63, 1.24, 0.13, 2.55, 1.46, 0.045, 0.04, 4, 2],
  [0.11, 2.31, 1.24, 0.06, 2.06, 1.84, 0.045, 0.036, 5, 3], [0, 2.05, 1.84, 0.04, 2.06, 1.86, 0.045, 0.045, 5, 3], [0, 2.22, 1.3, 0, 2.06, 1.72, 0.05, 0.03, 5, 3]
];
export const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = x - X, g = y - Y, h = z - Z, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), m = (a, b, t) => a + (b - a) * t;
  return m(m(m(hash(X, Y, Z), hash(X + 1, Y, Z), u), m(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), m(m(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), m(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w);
}
export const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const cut = (a, b, k) => -join(-a, b, k);
export function limb(f, x, y, z) {
  const bx = f[3] - f[0], by = f[4] - f[1], bz = f[5] - f[2], px = x - f[0], py = y - f[1], pz = z - f[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1), dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - f[6] - (f[7] - f[6]) * t;
}
const HOLLOW = [0, 2.04, 0.08, 0, 2.04, 0.7, 0.35, 0.29], BLEND = [0.12, 0.1, 0.06, 0.03];
function body(x, y, z) {
  x = Math.abs(x);
  const d = [9, 9, 9, 9];
  for (const f of FLESH) d[f[9]] = join(d[f[9]], limb(f, x, y, z), BLEND[f[9]]);
  const shell = d[0], zz = z + (2.1 - y) * 0.28 + 0.02, slit = Math.abs(zz / 0.19 - Math.floor(zz / 0.19) - 0.5) * 0.19 - 0.05; // gaps between the ribs
  d[0] = cut(d[0], -limb(HOLLOW, x, y, z), 0.04);
  d[0] = cut(d[0], -Math.max(slit, y - 2.3, 1.68 - y, 0.05 - x, shell - 0.07, -shell - 0.2, z - 0.98, -0.16 - z), 0.02);
  let r = join(join(d[0], d[1], 0.1), d[2], 0.09);
  r = join(r, d[3], 0.03);
  return r + (Math.abs(noise(x * 9, y * 2.6, z * 9) - 0.5) - 0.2) * 0.045; // ropey tendons under the skin
}

// Surface nets: walks a grid and drops one point wherever the skin crosses a cell. Yields so the loading screen keeps moving.
export function* sculpt(body, cell, [wide, tall, deep, back, low = -0.04]) {
  const nx = Math.ceil(wide / cell), ny = Math.ceil(tall / cell), nz = Math.ceil(deep / cell), X = 2 * nx + 1, O = [-nx * cell, low, back], at = (i, j, k) => i + X * (j + (ny + 1) * k);
  const F = new Float32Array(X * (ny + 1) * (nz + 1)).fill(1), B = 4;
  for (let k = 0; k <= nz; k += B) {
    for (let j = 0; j <= ny; j += B) for (let i = 0; i <= nx; i += B) {
      if (body((i + B / 2) * cell, O[1] + (j + B / 2) * cell, O[2] + (k + B / 2) * cell) > cell * B * 1.15) continue; // empty block
      for (let c = k; c < Math.min(k + B, nz + 1); c++) for (let b = j; b < Math.min(j + B, ny + 1); b++) for (let a = i; a < Math.min(i + B, nx + 1); a++) F[at(nx + a, b, c)] = F[at(nx - a, b, c)] = body(a * cell, O[1] + b * cell, O[2] + c * cell);
    }
    yield k / nz * 0.8;
  }
  const P = [], I = [], id = new Int32Array(F.length).fill(-1);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < X - 1; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0; const c = [0, 1, 2, 3, 4, 5, 6, 7].map(q => F[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
    const s = c[0] < 0; if (c.every(q => q < 0 === s)) continue;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) { const b = a | bit; if (b === a || c[a] < 0 === c[b] < 0) continue; const t = c[a] / (c[a] - c[b]); sx += (a & 1) + (bit === 1 ? t : 0); sy += (a >> 1 & 1) + (bit === 2 ? t : 0); sz += (a >> 2) + (bit === 4 ? t : 0); n++; }
    id[at(i, j, k)] = P.length / 3; P.push(O[0] + (i + sx / n) * cell, O[1] + (j + sy / n) * cell, O[2] + (k + sz / n) * cell);
  }
  yield 0.85;
  const N = new Float32Array(P.length), e = cell * 0.5;
  for (let v = 0; v < P.length; v += 3) { const [x, y, z] = [P[v], P[v + 1], P[v + 2]], g = V(body(x + e, y, z) - body(x - e, y, z), body(x, y + e, z) - body(x, y - e, z), body(x, y, z + e) - body(x, y, z - e)).normalize(); N.set([g.x, g.y, g.z], v); }
  yield 0.95;
  const tri = (a, b, c) => {
    const [A, B2, C] = [a, b, c].map(q => V(P[q * 3], P[q * 3 + 1], P[q * 3 + 2])), n = B2.sub(A).cross(C.sub(A));
    I.push(...(n.x * N[a * 3] + n.y * N[a * 3 + 1] + n.z * N[a * 3 + 2] >= 0 ? [a, b, c] : [a, c, b]));
  };
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < X - 1; i++) {
    const s = F[at(i, j, k)] < 0;
    for (const [dx, dy, dz, q] of [[1, 0, 0, [[0, 0, 0], [0, -1, 0], [0, -1, -1], [0, 0, -1]]], [0, 1, 0, [[0, 0, 0], [-1, 0, 0], [-1, 0, -1], [0, 0, -1]]], [0, 0, 1, [[0, 0, 0], [-1, 0, 0], [-1, -1, 0], [0, -1, 0]]]]) {
      if (F[at(i + dx, j + dy, k + dz)] < 0 === s) continue;
      const w = q.map(([a, b, c]) => id[at(i + a, j + b, k + c)]); if (w.includes(-1)) continue;
      tri(w[0], w[1], w[2]); tri(w[0], w[2], w[3]);
    }
  }
  return { P, N: Array.from(N), I };
}

export function* growBeast(quality) {
  const { P, N, I } = yield* sculpt(body, [0.06, 0.046, 0.038][quality], [1.12, 2.92, 3.5, -1.3]), C = [], E = [], SI = [], SW = [], count = P.length / 3;
  for (let v = 0; v < count; v++) { // skin: follow the nearest bones, colour the hollows with firelight
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], d = new Array(20).fill(9), right = x < 0;
    for (const f of FLESH) { const b = right ? MIRROR[f[8]] : f[8]; d[b] = Math.min(d[b], limb(f, Math.abs(x), y, z)); }
    const low = Math.min(...d), w = d.map((q, b) => [Math.exp((low - q) * (b === 5 || b === 4 ? 26 : 15)), b]).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = w.reduce((a, q) => a + q[0], 0);
    SI.push(...w.map(q => q[1])); SW.push(...w.map(q => q[0] / sum));
    const cx = -x, cy = 2.02 - y, cz = clamp(z, 0.05, 0.7) - z, l = Math.hypot(cx, cy, cz), facing = (N[v * 3] * cx + N[v * 3 + 1] * cy + N[v * 3 + 2] * cz) / (l || 1);
    const mouth = smooth(0.26 - Math.hypot(x, y - 2.3, z - 1.34), 0, 0.2) * 0.5;
    E.push(Math.max(smooth(facing, -0.15, 0.7) * smooth(0.62 - l, 0, 0.3), mouth));
    const n = noise(x * 5, y * 5, z * 5), ash = smooth(y, 1.9, 2.7) * 0.05, c = 0.035 + n * 0.05 + ash; C.push(c * 1.25, c * 0.98, c * 0.88);
    if (v % 1500 === 0) yield 0.96;
  }
  const solid = (pts, rad, bone, tone, sides = 5) => { // teeth, claws and spines
    const base = P.length / 3, a = V(0, 0, 0), b = V(0, 0, 0), d = V(0, 0, 0);
    pts.forEach((p, k) => {
      d.copy(pts[Math.min(k + 1, pts.length - 1)]).sub(pts[Math.max(0, k - 1)]).normalize(); a.crossVectors(d, V(0.9, 0.1, 0.42)).normalize(); b.crossVectors(d, a);
      for (let s = 0; s <= sides; s++) { const t = s / sides * 6.2832, n = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)); P.push(p.x + n.x * rad[k], p.y + n.y * rad[k], p.z + n.z * rad[k]); N.push(n.x, n.y, n.z); const q = tone[k] ?? tone[0]; C.push(q, q * 0.84, q * 0.66); E.push(0); SI.push(bone, 0, 0, 0); SW.push(1, 0, 0, 0); if (k && s) { const o = base + k * (sides + 1) + s; I.push(o - sides - 2, o, o - 1, o - sides - 2, o - sides - 1, o); } }
    });
  };
  for (const s of [1, -1]) {
    const B = b => s > 0 ? b : MIRROR[b];
    for (let i = 0; i < 9; i++) { const t = i / 8, L = 0.07 + 0.075 * hash(i, 1, 2) + (i > 6 ? 0.06 : 0), p = V(s * lerp(0.1, 0.04, t), lerp(2.37, 2.33, t), lerp(1.42, 2.03, t)); solid([p, p.clone().add(V(s * 0.016, -L * 0.6, 0.01)), p.clone().add(V(s * 0.004, -L, -0.02))], [0.017, 0.012, 0.001], 4, [0.34, 0.5, 0.6]); }
    for (let i = 0; i < 8; i++) { const t = i / 7, L = 0.06 + 0.07 * hash(i, 4, 7) + (i > 5 ? 0.05 : 0), p = V(s * lerp(0.1, 0.045, t), lerp(2.25, 2.08, t), lerp(1.42, 1.87, t)); solid([p, p.clone().add(V(s * 0.018, L * 0.6, 0.02)), p.clone().add(V(s * 0.006, L, 0.02))], [0.016, 0.011, 0.001], 5, [0.34, 0.5, 0.6]); }
    for (const [x, y, z, a] of [[0.62, 0.07, 1.24, -0.3], [0.8, 0.07, 1.32, 0.05], [0.97, 0.07, 1.2, 0.4]]) solid([V(s * x, y, z), V(s * (x + a * 0.1), y + 0.05, z + 0.12), V(s * (x + a * 0.2), y - 0.05, z + 0.27)], [0.038, 0.03, 0.002], B(10), [0.05, 0.1, 0.2]);
    for (const [x, y, z, a] of [[0.34, 0.06, -0.46, -0.3], [0.52, 0.06, -0.42, 0.2]]) solid([V(s * x, y, z), V(s * (x + a * 0.1), y + 0.03, z + 0.1), V(s * (x + a * 0.2), y - 0.05, z + 0.2)], [0.036, 0.028, 0.002], B(16), [0.05, 0.1, 0.2]);
    // ears: big torn cups that can swivel on their own
    const base = P.length / 3, U = 9, W = 6;
    for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) {
      const u = i / U, q = j / W * 2 - 1, torn = 1 - 0.38 * hash(i, j > W / 2 ? 9 : 3, 5) * (Math.abs(q) > 0.9 ? 1 : 0), w = 0.21 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.16)) * torn, fold = (1 - q * q) * 0.1 * (1 - u * 0.5);
      P.push(s * (0.13 + u * 0.34 + q * w * 0.5), 2.6 + u * 0.72 * (1 - Math.abs(q) * 0.16) + q * s * 0, 1.2 - u * 0.24 - fold + Math.abs(q) * 0.05 - q * w * 0.75); N.push(s * -0.3, 0.2, 0.93);
      const r = 0.04 + 0.05 * Math.abs(Math.sin(j * 1.57)); C.push(r * 1.9, r * 0.8, r * 0.62); E.push(0.05 * (1 - Math.abs(q))); SI.push(B(6), 0, 0, 0); SW.push(1, 0, 0, 0);
      if (i && j) { const o = base + i * (W + 1) + j; I.push(o - W - 2, o - 1, o, o - W - 2, o, o - W - 1); }
    }
  }
  const ridge = [[1.98, -0.9, 0, 0.16], [2.05, -0.62, 0, 0.24], [2.12, -0.34, 1, 0.3], [2.34, -0.1, 1, 0.42], [2.56, 0.08, 2, 0.52], [2.66, 0.3, 2, 0.56], [2.62, 0.54, 2, 0.46], [2.58, 0.78, 3, 0.34], [2.6, 0.98, 3, 0.24]];
  ridge.forEach(([y, z, b, L], i) => { const x = (i % 2 - 0.5) * 0.08; solid([V(x, y - 0.1, z), V(x * 2, y + L * 0.5, z - L * 0.28), V(x * 1.4 + (hash(i, 2, 2) - 0.5) * 0.16, y + L, z - L * 0.85)], [0.055, 0.032, 0.002], b, [0.03, 0.06, 0.16]); });

  const g = new T.BufferGeometry(); g.setIndex(I);
  for (const [name, data, size] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['ember', E, 1], ['skinWeight', SW, 4]]) g.setAttribute(name, new T.Float32BufferAttribute(data, size));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4));
  return new Beast(g, quality);
}

const FEET = [[8, V(0.78, 0, 0.95), 0.5], [11, V(-0.78, 0, 0.95), 0], [14, V(0.46, 0, -0.72), 0.25], [17, V(-0.46, 0, -0.72), 0.75]];
const q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), v1 = V(0, 0, 0), v2 = V(0, 0, 0), v3 = V(0, 0, 0), v4 = V(0, 0, 0), UP = V(0, 1, 0), RIGHT = V(1, 0, 0);

export class Beast {
  constructor(geometry, quality) {
    this.heat = { value: 0.4 }; this.gore = { value: 0 }; this.burn = { value: 0 }; this.clock = { value: 0 };
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: T.DoubleSide });
    mat.onBeforeCompile = s => {
      s.uniforms.heat = this.heat; s.uniforms.gore = this.gore; s.uniforms.clock = this.clock; s.uniforms.burn = this.burn;
      s.vertexShader = 'attribute float ember;varying float vEmber;varying vec3 vBind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmber=ember;vBind=position;');
      s.fragmentShader = `uniform float heat,clock,gore,burn;varying float vEmber;varying vec3 vBind;
        float bh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
        float bn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z);}
        ` + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float left=.6*(1.-clamp(length(vBind-vec3(0.,2.05,.4))/1.9,0.,1.))+.28*bn(vBind*7.)+.12*bn(vBind*23.)-burn*1.05; // burning to ash: thin parts go first, the chest last
          if(burn>0.&&left<0.)discard;`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          float crack=abs(bn(vBind*vec3(11.,6.,11.)+bn(vBind*5.)*2.6)-.5),skin=bn(vBind*26.)*.4+bn(vBind*vec3(52.,13.,52.))*.7-smoothstep(.05,0.,crack)*.55;
          vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);
          normal=normalize(abs(det)*normal-.02*sign(det)*(dFdx(skin)*r1+dFdy(skin)*r2)+normal*1e-9);`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          diffuseColor.rgb*=.12+max(skin,0.)*.85;
          float red=gore*smoothstep(.35,.62,bn(vBind*vec3(9.,4.,9.))*.55+max(smoothstep(1.35,1.9,vBind.z),smoothstep(.5,.1,vBind.y)*smoothstep(.5,.9,vBind.z))*.5);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.002,.002),red);roughnessFactor=mix(roughnessFactor,.12,red);float flick=.75+.25*bn(vec3(vBind.xz*4.,clock*5.));
          float veins=smoothstep(.055,0.,crack)*smoothstep(1.3,.2,length(vBind-vec3(0.,2.05,.4)))*heat*.9;
          totalEmissiveRadiance+=vec3(1.,.24,.045)*flick*(vEmber*vEmber*(.5+heat*3.)+veins);
          if(burn>0.){float edge=smoothstep(.09,0.,left),grey=smoothstep(.26,.06,left);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.145,.13)*(.6+skin*.5),grey);totalEmissiveRadiance+=vec3(1.,.3,.05)*(edge*edge*5.+smoothstep(.05,0.,crack)*burn*1.6)*flick;}`);
    };
    this.group = new T.Group();
    this.bones = JOINT.map((j, i) => { const b = new T.Bone(); b.position.copy(j); if (PARENT[i] >= 0) b.position.sub(JOINT[PARENT[i]]); return b; });
    this.bones.forEach((b, i) => PARENT[i] >= 0 ? this.bones[PARENT[i]].add(b) : this.group.add(b));
    this.group.updateMatrixWorld(true);
    this.skin = new T.SkinnedMesh(geometry, mat); this.skin.frustumCulled = false; this.skin.castShadow = this.skin.receiveShadow = quality > 0;
    this.group.add(this.skin); this.skin.bind(new T.Skeleton(this.bones), new T.Matrix4());
    const dot = new T.DataTexture(new Uint8Array(64 * 64 * 4).map((_, i) => { const x = (i >> 2) % 64 - 31.5, y = (i >> 8) - 31.5, a = Math.max(0, 1 - Math.hypot(x, y) / 31.5); return i % 4 === 3 ? 255 : a * a * a * 255; }), 64, 64); dot.needsUpdate = true;
    this.glow = new T.Sprite(new T.SpriteMaterial({ map: dot, color: 0xff5210, blending: T.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
    this.glow.position.set(0, -0.08, 0.3); this.bones[2].add(this.glow);
    this.core = new T.Mesh(new T.IcosahedronGeometry(0.17, 2), new T.MeshBasicMaterial({ fog: false })); this.core.position.set(0, -0.1, 0.3); this.core.scale.set(0.8, 0.9, 1.5); this.bones[2].add(this.core);
    this.fire = new T.PointLight(0xff5a1c, 6, 11, 1.8); this.fire.position.set(0, -0.3, 0.35); this.bones[2].add(this.fire);
    this.feet = FEET.map(([bone, home, phase]) => ({ bone, home, phase, front: home.z > 0, at: V(0, 0, 0), from: V(0, 0, 0), plant: V(0, 0, 0), lift: 0, swing: false, L1: JOINT[bone].distanceTo(JOINT[bone + 1]), L2: JOINT[bone + 1].distanceTo(JOINT[bone + 2]), d1: JOINT[bone + 1].clone().sub(JOINT[bone]).normalize(), d2: JOINT[bone + 2].clone().sub(JOINT[bone + 1]).normalize(), ankle: JOINT[bone + 2].clone().sub(home) }));
    this.pos = V(0, 0, 0); this.heading = 0; this.phase = 0; this.run = 0; this.rear = 0; this.low = 0; this.jaw = 0; this.bank = 0; this.turn = 0; this.look = V(0, 1.6, 9); this.lookNow = V(0, 1.6, 9); this.tilt = 0; this.ears = [0, 0]; this.pulse = 0; this.t = 0; this.onStep = () => {};
    this.place(0, 0, 0);
  }
  place(x, z, heading) { this.pos.set(x, 0, z); this.heading = heading; for (const f of this.feet) { this.home(f, 0, f.at); f.plant.copy(f.at); f.swing = false; f.lift = 0; } this.lookNow.set(x + Math.sin(heading) * 6, 1.6, z + Math.cos(heading) * 6); }
  home(f, ahead, out) { const s = Math.sin(this.heading), c = Math.cos(this.heading), z = f.home.z + ahead, x = f.home.x * (1 - this.run * 0.25); return out.set(this.pos.x + x * c + z * s, 0, this.pos.z - x * s + z * c); }

  // pos and heading are set by the hunter; this turns them into steps, weight and expression
  update(dt, speed, want) { // want: { rear, low, jaw, heat, look, listen, bow }
    this.t += dt; const t = this.t, B = this.bones, ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt));
    this.run = ease(this.run, smooth(speed, 3.2, 5.2), 4); this.rear = ease(this.rear, want.rear || 0, 3.2); this.low = ease(this.low, want.low || 0, 4); this.jaw = ease(this.jaw, want.jaw || 0, want.jaw > this.jaw ? 16 : 5); this.heat.value = ease(this.heat.value, want.heat, 2.5); this.clock.value = t;
    const turned = Math.atan2(Math.sin(this.heading - (this.last ?? this.heading)), Math.cos(this.heading - (this.last ?? this.heading))) / Math.max(dt, 1e-3); this.last = this.heading; this.turn = ease(this.turn, clamp(turned, -3, 3), 6); this.bank = ease(this.bank, this.turn * (0.05 + this.run * 0.07), 5);

    // gait: the cycle advances with distance covered, so feet never slide
    const run = this.run, stride = lerp(1.9, 4.3, run), duty = lerp(0.68, 0.36, run), cycle = stride / Math.max(speed, 0.9);
    let loose = Math.abs(this.turn) > 0.5; for (const f of this.feet) if (!f.swing && this.home(f, 0, v1).distanceTo(f.plant) > 0.34) loose = true;
    if (speed > 0.15 || loose || this.feet.some(f => f.swing)) this.phase = (this.phase + dt * Math.max(speed, 1.1) / stride) % 1;
    for (const f of this.feet) {
      const gallop = f.front ? (f.home.x > 0 ? 0.5 : 0.6) : (f.home.x > 0 ? 0 : 0.1), part = (this.phase + lerp(f.phase, gallop, Math.round(run))) % 1, air = part > duty;
      if (air && !f.swing && (speed > 0.15 || loose)) { f.swing = true; f.from.copy(f.plant); f.k = 0; }
      if (f.swing) {
        f.k = Math.min(1, f.k + dt / (cycle * (1 - duty)));
        const e = f.k * f.k * (3 - 2 * f.k); this.home(f, speed * cycle * duty * 0.5, v1); f.at.lerpVectors(f.from, v1, e); f.lift = Math.sin(Math.PI * Math.pow(f.k, 0.8)) * lerp(0.24, 0.5, run);
        if (f.k >= 1) { f.swing = false; f.plant.copy(f.at); f.lift = 0; this.onStep(f.plant, 0.35 + run * 0.65, f.front); }
      } else { f.at.copy(f.plant); f.lift = 0; }
    }

    // body: weight drops onto each step, spine flexes in the gallop, leans into turns, rears up to listen
    const a = this.phase * 6.2832, rear = this.rear, walk = Math.min(1, speed / 1.5) * (1 - run), breath = Math.sin(t * lerp(1.7, 6, run)) * (0.5 + this.heat.value * 0.5);
    this.group.position.copy(this.pos); this.group.rotation.y = this.heading;
    B[0].position.set(Math.sin(a) * 0.07 * walk, JOINT[0].y - 0.05 - run * 0.16 + Math.sin(a * 2) * 0.035 * walk + Math.sin(a + 0.6) * 0.13 * run + breath * 0.012 - rear * 0.12 - this.low * 0.42, JOINT[0].z - rear * 0.1);
    B[0].rotation.set(-rear * 0.78 + Math.sin(a + 2.2) * 0.15 * run, Math.sin(a) * 0.1 * walk, Math.sin(a) * 0.05 * walk - this.bank);
    B[1].rotation.set(-rear * 0.16 + this.low * 0.16 + Math.sin(a + 3.4) * 0.2 * run + breath * 0.012, -Math.sin(a) * 0.1 * walk + this.turn * 0.06, -Math.sin(a) * 0.06 * walk);
    B[2].rotation.set(rear * 0.1 + Math.sin(a + 4) * 0.12 * run - breath * 0.015, -Math.sin(a) * 0.08 * walk + this.turn * 0.07, Math.sin(a + 1) * 0.05 * walk); B[2].scale.setScalar(1 + breath * 0.014);
    this.group.updateMatrixWorld(true);

    // head: looks at what it hears, with small wrong-looking twitches
    if (want.look) this.look.copy(want.look); this.lookNow.lerp(this.look, 1 - Math.exp(-dt * (want.listen ? 5 : 7)));
    if (Math.random() < dt * (want.listen ? 1.6 : 0.35)) this.tilt = (Math.random() - 0.5) * (want.listen ? 1.5 : 0.7);
    B[2].worldToLocal(v1.copy(this.lookNow)).sub(v2.set(0, 0.24, 0.9)); const yaw = clamp(Math.atan2(v1.x, Math.max(v1.z, 0.2)), -1.15, 1.15), pitch = clamp(-Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), -0.7, want.bow ? 1.95 : 0.95), shiver = (noise(t * 14, 3, 1) - 0.5) * (0.03 + this.jaw * 0.12);
    B[3].rotation.set(pitch * 0.5 + 0.08 * Math.sin(a * 2) * walk, yaw * 0.5, 0, 'YXZ'); B[4].rotation.set(pitch * 0.5 - this.jaw * 0.22 + shiver, yaw * 0.5 + shiver, lerp(B[4].rotation.z, this.tilt, 1 - Math.exp(-dt * 14)), 'YXZ');
    B[5].rotation.x = -0.3 + this.jaw * 0.95 + Math.abs(breath) * 0.03 + Math.sin(t * 31) * 0.05 * this.jaw;
    for (let e = 0; e < 2; e++) { if (Math.random() < dt * 1.3) this.ears[e] = (Math.random() - 0.5) * 1.3; const b = B[6 + e], s = e ? -1 : 1, back = run * 0.9 + this.jaw * 0.5; b.rotation.y = lerp(b.rotation.y, clamp(yaw, -0.6, 0.6) * 0.6 + this.ears[e] * (want.listen ? 1 : 0.4), 1 - Math.exp(-dt * 11)); b.rotation.x = lerp(b.rotation.x, -back, 1 - Math.exp(-dt * 8)); b.rotation.z = lerp(b.rotation.z, s * (want.listen ? 0.25 : -0.12), 1 - Math.exp(-dt * 6)); }
    B[2].updateMatrixWorld(true);

    // legs: two-bone reach to each planted foot; the hands come up when it rears
    q3.setFromAxisAngle(UP, this.heading);
    for (const f of this.feet) {
      const hang = f.front ? smooth(rear, 0.15, 0.7) : 0, parent = B[PARENT[f.bone]], upper = B[f.bone], fore = B[f.bone + 1], hand = B[f.bone + 2], drop = f.swing ? Math.sin(Math.PI * f.k) * 0.9 : 0;
      v1.copy(f.ankle).applyQuaternion(q3).add(f.at); v1.y += f.lift;
      if (hang) v1.lerp(B[2].localToWorld(v2.set(Math.sign(f.home.x) * (0.62 + Math.sin(t * 1.3 + f.home.x) * 0.04), -0.78 + Math.sin(t * 0.9 + f.home.x * 3) * 0.05 + this.jaw * 0.55, 0.92 + this.jaw * 0.35)), hang);
      parent.worldToLocal(v1).sub(upper.position); const d = clamp(v1.length(), Math.abs(f.L1 - f.L2) + 0.03, f.L1 + f.L2 - 0.012); v1.normalize();
      const bend = Math.acos(clamp((f.L1 * f.L1 + d * d - f.L2 * f.L2) / (2 * f.L1 * d), -1, 1)); v2.set(Math.sign(f.home.x) * (f.front ? 0.75 : 0.35), f.front ? 0.1 : 0.2, f.front ? -1 : 1); v2.addScaledVector(v1, -v2.dot(v1)).normalize();
      v3.copy(v1).multiplyScalar(Math.cos(bend)).addScaledVector(v2, Math.sin(bend)); upper.quaternion.setFromUnitVectors(f.d1, v3);
      v4.copy(v1).multiplyScalar(d).addScaledVector(v3, -f.L1).normalize().applyQuaternion(q1.copy(upper.quaternion).invert()); fore.quaternion.setFromUnitVectors(f.d2, v4);
      parent.getWorldQuaternion(q1).multiply(upper.quaternion).multiply(fore.quaternion).invert(); hand.quaternion.copy(q1).multiply(q3).multiply(q2.setFromAxisAngle(RIGHT, drop + hang * (0.9 - this.jaw * 1.3)));
    }

    // fire: beats like a heart, faster as it gets closer to you
    this.pulse += dt * lerp(0.8, 2.6, this.heat.value); const p = this.pulse % 1, beat = Math.exp(-p * 7) + 0.6 * Math.exp(-Math.abs(p - 0.24) * 14), h = this.heat.value * (0.7 + beat * 0.6);
    this.fire.intensity = 2 + h * 13; this.core.material.color.setRGB(1, 0.27, 0.05).multiplyScalar(1 + h * 4.5); this.glow.material.opacity = 0.18 + h * 0.5; this.glow.scale.setScalar(1.7 + h * 1.5); this.beat = beat;
  }
  headAt(out) { return this.bones[4].localToWorld(out.set(0, 0, 0.45)); }
}

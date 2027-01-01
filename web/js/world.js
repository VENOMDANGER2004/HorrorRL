// The field at dusk: ground, burnt brick ruins, dead trees, fence, grass and sky. All generated, no image files.
import * as T from 'three';
import { SIZE, TILE, WALLS, isFree } from './brain.js';

const THICK = 0.42, SILL = 0.9, LINTEL = 2.85; // ruin walls: how deep, and where each window starts and stops
export const MIN = -TILE / 2, MAX = (SIZE - 0.5) * TILE, MID = (MIN + MAX) / 2, HALF = 2.6;
export const SUN = new T.Vector3(-0.86, 0.17, -0.42).normalize();

export function random(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const clampTo = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, period) {
  const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), m = n => ((n % period) + period) % period;
  const a = hash(m(X), m(Y)), b = hash(m(X + 1), m(Y)), c = hash(m(X), m(Y + 1)), d = hash(m(X + 1), m(Y + 1));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const cloud = (x, y, p) => noise(x * p, y * p, p) * 0.5 + noise(x * p * 2, y * p * 2, p * 2) * 0.3 + noise(x * p * 4, y * p * 4, p * 4) * 0.2;

// Fog that lies thick on the ground and catches the last red light on one side of the sky.
T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogAt;\n#endif';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogAt=mvPosition.xyz*mat3(viewMatrix)+cameraPosition;\n#endif';
T.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFogAt;uniform float fogDensity;\n#endif';
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  vec3 fogRay=vFogAt-cameraPosition;float fogLen=length(fogRay);
  float fogAmt=fogDensity*fogLen*(1.+.75*exp(-max(vFogAt.y,0.)*.9));
  vec3 fogTint=fogColor*(1.+vec3(2.3,1.15,.6)*pow(max(dot(fogRay/fogLen,vec3(${SUN.x},${SUN.y},${SUN.z})),0.),5.));
  gl_FragColor.rgb=mix(gl_FragColor.rgb,fogTint,1.-exp(-fogAmt*fogAmt));
#endif`;

// Paints a repeating colour map plus a matching bump (normal) map from one function.
function paint(size, strength, fn) {
  const col = new Uint8Array(size * size * 4), nor = new Uint8Array(size * size * 4), H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [h, r, g, b] = fn(x / size, y / size), i = y * size + x;
    H[i] = h; col.set([r * 255, g * 255, b * 255, 255].map(v => Math.max(0, Math.min(255, v))), i * 4);
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, dx = (H[y * size + (x + 1) % size] - H[y * size + (x + size - 1) % size]) * strength, dy = (H[((y + 1) % size) * size + x] - H[((y + size - 1) % size) * size + x]) * strength;
    const l = Math.hypot(dx, dy, 1);
    nor.set([(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], i * 4);
  }
  const tex = (data, srgb) => { const t = new T.DataTexture(data, size, size); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: tex(col, true), normalMap: tex(nor, false) };
}
const brick = () => paint(256, 5, (u, v) => {
  const rows = 12, row = Math.floor(v * rows), bx = u * 4 + (row % 2) * 0.5, col = Math.floor(bx) % 4, fx = bx - Math.floor(bx), fy = v * rows - row;
  const edge = Math.min(fx * 3, (1 - fx) * 3, fy, 1 - fy), face = Math.min(1, edge / 0.16), n = cloud(u, v, 16), soot = cloud(u + 0.3, v, 4), tone = hash(col + 3, row);
  const l = (0.16 + tone * 0.13 + n * 0.12) * (0.55 + soot * 0.7);
  return face < 0.55 ? [0.2 + n * 0.2, 0.13 * (0.6 + n), 0.115 * (0.6 + n), 0.1 * (0.6 + n)] : [face * 0.7 + n * 0.5 - (tone > 0.9 ? 0.4 : 0), l * 1.15, l * 0.72, l * 0.6];
});
const dirt = () => paint(256, 4, (u, v) => {
  const n = cloud(u, v, 6), f = cloud(u + 0.4, v + 0.2, 28), leaf = Math.max(0, cloud(u, v + 0.7, 20) - 0.6) * 3, l = 0.1 + n * 0.16 + f * 0.1;
  return [n * 0.5 + f * 0.6 + leaf, l * 1.1 + leaf * 0.2, l * 0.88 + leaf * 0.1, l * 0.68 + leaf * 0.03];
});
const bark = () => paint(128, 4, (u, v) => {
  const w = cloud(u, v, 4) * 0.12, r = Math.abs(Math.sin((u + w) * Math.PI * 9)), n = cloud(u, v, 16), l = 0.07 + r * 0.1 + n * 0.1;
  return [r * 0.7 + n * 0.4, l * 1.08, l * 0.94, l * 0.82];
});

// Small mesh writer used for everything solid.
export class Solid {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  face(a, b, c, d, n, uv) { const o = this.p.length / 3; for (const v of [a, b, c, d]) { this.p.push(...v); this.n.push(...n); } this.u.push(...uv); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  box(x, y, z, w, h, d, s = 1.3) { // one block, with brick courses lined up across neighbours
    const X = x + w, Y = y + h, Z = z + d, r = (a, b, c, e) => [a / s, b / s, c / s, b / s, c / s, e / s, a / s, e / s];
    this.face([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], [0, 0, 1], r(x, y, X, Y)); this.face([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], [0, 0, -1], r(X, y, x, Y));
    this.face([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], [1, 0, 0], r(Z, y, z, Y)); this.face([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], [-1, 0, 0], r(z, y, Z, Y));
    this.face([x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z], [0, 1, 0], r(x, Z, X, z)); this.face([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], [0, -1, 0], r(x, z, X, Z));
  }
  tube(path, radii, sides) {
    const base = this.p.length / 3, up = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3();
    path.forEach((c, k) => {
      d.copy(path[Math.min(k + 1, path.length - 1)]).sub(path[Math.max(k - 1, 0)]).normalize();
      up.set(0.31, 0.2, 0.93); a.crossVectors(d, up).normalize(); b.crossVectors(d, a);
      for (let s = 0; s <= sides; s++) {
        const t = s / sides * Math.PI * 2, nx = a.x * Math.cos(t) + b.x * Math.sin(t), ny = a.y * Math.cos(t) + b.y * Math.sin(t), nz = a.z * Math.cos(t) + b.z * Math.sin(t);
        this.p.push(c.x + nx * radii[k], c.y + ny * radii[k], c.z + nz * radii[k]); this.n.push(nx, ny, nz); this.u.push(s / sides, k * 0.35);
        if (k && s) { const o = base + k * (sides + 1) + s; this.i.push(o - sides - 2, o - 1, o, o - sides - 2, o, o - sides - 1); }
      }
    });
  }
  build() {
    const g = new T.BufferGeometry(); g.setIndex(this.i);
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
    return g;
  }
}
export function tree(rnd) {
  const g = new Solid(), V = (x, y, z) => new T.Vector3(x, y, z), trunk = [], radii = [], H = 6.5 + rnd() * 3.5;
  let x = 0, z = 0;
  for (let k = 0; k < 8; k++) { trunk.push(V(x, k / 7 * H - 0.1, z)); radii.push(k ? 0.25 * (1 - k / 8.5) + 0.02 : 0.42); x += (rnd() - 0.5) * 0.7; z += (rnd() - 0.5) * 0.7; }
  g.tube(trunk, radii, 7);
  for (let b = 0; b < 9; b++) {
    const k = 2 + rnd() * 5 | 0, a = rnd() * 6.28, L = 1.3 + rnd() * 2.2, path = [trunk[k].clone()];
    let dir = V(Math.cos(a), 0.25 + rnd() * 0.5, Math.sin(a));
    for (let s = 1; s < 4; s++) { dir.add(V((rnd() - 0.5) * 1.1, (rnd() - 0.35) * 0.9, (rnd() - 0.5) * 1.1)).normalize(); path.push(path[s - 1].clone().addScaledVector(dir, L / 3)); }
    g.tube(path, [radii[k] * 0.55, radii[k] * 0.36, 0.035, 0.008], 4);
    for (let t = 0; t < 2; t++) { const s = path[1 + t], e = s.clone().add(V((rnd() - 0.5) * 1.6, rnd() * 0.9 - 0.3, (rnd() - 0.5) * 1.6)); g.tube([s, s.clone().lerp(e, 0.5).add(V(0, 0.12, 0)), e], [0.03, 0.018, 0.005], 3); }
  }
  return g.build();
}

export function buildWorld(scene, quality) {
  const rnd = random(20260), time = { value: 0 }, boxes = [], circles = [], centre = (x, y) => [x * TILE, y * TILE];
  const shade = (o, receive = true) => { o.castShadow = true; o.receiveShadow = receive; scene.add(o); return o; };

  // sky and light
  const skyU = { time, dawn: { value: 0 }, rise: { value: 0 }, fog: { value: new T.Color() } };
  const sky = new T.Mesh(new T.SphereGeometry(150, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float time,dawn,rise;uniform vec3 fog;varying vec3 d;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float c(vec2 p){return n(p)*.5+n(p*2.1+3.)*.28+n(p*4.3+7.)*.14+n(p*9.)*.08;}
      void main(){vec3 r=normalize(d);float s=max(dot(r,vec3(${SUN.x},${SUN.y},${SUN.z})),0.);
        vec3 low=fog*(1.+vec3(2.3,1.15,.6)*pow(s,5.)),high=mix(vec3(.011,.0035,.004),vec3(.07,.07,.1),dawn);high=mix(high,vec3(.13,.2,.34),rise);
        vec3 col=mix(low,high,pow(clamp(r.y*1.9,0.,1.),.55));
        vec2 q=r.xz/(abs(r.y)+.16);float k=c(q*1.5+time*.012);
        col=mix(col,low*1.25+vec3(.05,.01,0.)*pow(s,3.),smoothstep(.48,.78,k)*smoothstep(.02,.3,r.y)*.75);
        col+=vec3(1.,.28,.07)*pow(s,42.)*.55*(1.-dawn);
        col+=vec3(.6,.5,.45)*step(.9976,h(floor(r.xz/(r.y+.4)*130.)))*smoothstep(.25,.6,r.y)*(1.-smoothstep(.4,.6,k))*.35;
        col=mix(col,col*vec3(.62,.66,.78),rise*pow(s,9.));col+=rise*(vec3(1.,.42,.12)*pow(s,40.)*.3+vec3(1.,.6,.26)*pow(s,420.)*.9+vec3(9.,6.2,3.2)*smoothstep(.9987,.9991,s)); // the sun itself
        gl_FragColor=vec4(col,1.);}` }));
  scene.add(sky);
  scene.fog = new T.FogExp2(0x000000, 0.034);
  const hemi = new T.HemisphereLight(0x8a3526, 0x1a0d0a, 0.85), sun = new T.DirectionalLight(0xff5a28, 2.1);
  sun.position.set(MID, 0, MID).addScaledVector(SUN, 60); sun.target.position.set(MID, 0, MID);
  scene.add(hemi, sun, sun.target);
  if (quality > 0) {
    sun.castShadow = true; sun.shadow.mapSize.setScalar(quality > 1 ? 2048 : 1024);
    Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 26, bottom: -26, near: 5, far: 120 }); sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.06;
  }

  // ground
  const gg = new T.PlaneGeometry(170, 170, 90, 90).rotateX(-Math.PI / 2).translate(MID, 0, MID), gp = gg.attributes.position, tint = [];
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), out = Math.max(MIN - x, x - MAX, MIN - z, z - MAX, 0), n = cloud(x / 64 + 3, z / 64 + 3, 8);
    gp.setY(i, out > 1.5 ? (out - 1.5) * 0.06 + (n - 0.5) * Math.min(out * 0.3, 2.4) : 0);
    const c = 0.6 + n * 0.9; tint.push(c, c * 0.97, c * 0.92);
  }
  gg.setAttribute('color', new T.Float32BufferAttribute(tint, 3)); gg.computeVertexNormals();
  const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 52, uv.getY(i) * 52);
  const ground = new T.Mesh(gg, new T.MeshStandardMaterial({ ...dirt(), vertexColors: true, roughness: 0.95, normalScale: new T.Vector2(1.1, 1.1) }));
  ground.receiveShadow = true; scene.add(ground);

  // ruins: one per wall tile of the original map
  const walls = new Solid(), beams = new Solid(), W = 0.325, N = 16;
  const windows = [], order = []; // for each ruin: the window in each wall, and its walls from lowest to tallest
  for (const [gx, gy] of WALLS) {
    const [cx, cz] = centre(gx, gy), tall = 2.6 + rnd() * 1.6, lean = rnd() * 6.28;
    boxes.push([cx, cz]); const win = [], tops = [];
    for (let side = 0; side < 4; side++) {
      const hole = 3 + rnd() * 7 | 0; let sum = 0;
      for (let k = 0; k < N; k++) {
        const a = -HALF + k * W, corner = Math.min(k, N - 1 - k), dir = Math.cos(side * Math.PI / 2 + (k / N - 0.5) * 1.5 - lean);
        const arch = k >= hole - 1 && k <= hole + 4 ? 3.1 + hash(k, side + cx) * 0.7 : 1.75, h = Math.max(arch, tall + dir * 1.5 + (corner < 3 ? 0.9 - corner * 0.3 : 0) + (rnd() - 0.5) * 0.75); // brick stays standing around each window
        const at = (y, t) => side === 0 ? walls.box(cx + a, y, cz - HALF, W, t, 0.42) : side === 1 ? walls.box(cx + HALF - 0.42, y, cz + a, 0.42, t, W) : side === 2 ? walls.box(cx + a, y, cz + HALF - 0.42, W, t, 0.42) : walls.box(cx - HALF, y, cz + a, 0.42, t, W);
        sum += h; if (k >= hole && k < hole + 4) { at(-0.1, SILL + 0.1); at(LINTEL, h - LINTEL); } else at(-0.1, h + 0.1);
      }
      const a = -HALF + hole * W, b = a + 4 * W, plank = (u, y, w, t) => side === 0 ? beams.box(cx + u, y, cz - HALF - 0.05, w, t, 0.52, 3.2) : side === 1 ? beams.box(cx + HALF - 0.47, y, cz + u, 0.52, t, w, 3.2) : side === 2 ? beams.box(cx + u, y, cz + HALF - 0.47, w, t, 0.52, 3.2) : beams.box(cx - HALF - 0.05, y, cz + u, 0.52, t, w, 3.2);
      plank(a - 0.12, SILL - 0.04, b - a + 0.24, 0.09); plank(a - 0.12, LINTEL - 0.1, b - a + 0.24, 0.12); plank(a - 0.06, SILL, 0.1, LINTEL - SILL); plank(b - 0.04, SILL, 0.1, LINTEL - SILL); win.push([a, b]); tops.push([sum, side]);
    }
    windows.push(win); order.push(tops.sort((p, q) => p[0] - q[0]).map(q => q[1]));
    for (let b = 0; b < 4; b++) { const s = new T.Vector3(cx + (rnd() - 0.5) * 4, 0, cz + (rnd() - 0.5) * 4), e = new T.Vector3(cx + (rnd() - 0.5) * 5, 3 + rnd() * 2.4, cz + (rnd() - 0.5) * 5); if (b < 2) beams.tube([s, s.clone().lerp(e, 0.5), e], [0.13, 0.12, 0.09], 4); }
  }
  const barkMaps = bark(), wood = new T.MeshStandardMaterial({ ...barkMaps, roughness: 0.9 });
  const wallMesh = shade(new T.Mesh(walls.build(), new T.MeshStandardMaterial({ ...brick(), roughness: 0.92, normalScale: new T.Vector2(1.2, 1.2), side: T.DoubleSide })));
  shade(new T.Mesh(beams.build(), wood));

  // trees: between the walkable lanes inside, a dense belt outside
  const spots = [[], [], []], near = (x, z) => boxes.some(b => Math.max(Math.abs(b[0] - x), Math.abs(b[1] - z)) < HALF + 0.9);
  for (let i = -1; i < SIZE; i++) for (let j = -1; j < SIZE; j++) {
    const x = i * TILE + TILE / 2 + (rnd() - 0.5) * 2, z = j * TILE + TILE / 2 + (rnd() - 0.5) * 2;
    if (rnd() < 0.3 || near(x, z) || x < MIN + 1 || z < MIN + 1 || x > MAX - 1 || z > MAX - 1) continue;
    circles.push([x, z, 0.42]); spots[rnd() * 3 | 0].push([x, z, 0.8 + rnd() * 0.4]);
  }
  for (let k = 0; k < (quality ? 210 : 120); k++) {
    const a = rnd() * 6.283, out = 2 + rnd() * rnd() * 20, s = Math.sin(a), c = Math.cos(a), m = Math.max(Math.abs(s), Math.abs(c));
    spots[rnd() * 3 | 0].push([MID + c / m * (MAX - MID + out), MID + s / m * (MAX - MID + out), 0.9 + rnd() * 0.7]);
  }
  const put = new T.Object3D();
  spots.forEach(list => {
    const m = shade(new T.InstancedMesh(tree(rnd), wood, list.length));
    list.forEach(([x, z, s], i) => { put.position.set(x, 0, z); put.rotation.set((rnd() - 0.5) * 0.14, rnd() * 6.28, (rnd() - 0.5) * 0.14); put.scale.set(s, s * (0.9 + rnd() * 0.3), s); put.updateMatrix(); m.setMatrixAt(i, put.matrix); });
    m.frustumCulled = false;
  });

  // plank fence on the edge of the map
  const side = MAX - MIN, step = 0.42, count = side / step | 0, planks = shade(new T.InstancedMesh(new T.BoxGeometry(0.3, 2.6, 0.05), wood, count * 4));
  for (let s = 0, n = 0; s < 4; s++) for (let k = 0; k < count; k++, n++) {
    const a = MIN + (k + 0.5) * step, gone = rnd() < 0.07;
    put.position.set(s === 0 ? a : s === 1 ? MAX : s === 2 ? a : MIN, gone ? -3 : 1 + rnd() * 0.35, s === 0 ? MIN : s === 1 ? a : s === 2 ? MAX : a);
    put.rotation.set((rnd() - 0.5) * 0.1, (s % 2) * Math.PI / 2, (rnd() - 0.5) * (rnd() < 0.08 ? 0.7 : 0.08)); put.scale.set(0.8 + rnd() * 0.4, 1, 1); put.updateMatrix(); planks.setMatrixAt(n, put.matrix);
  }
  planks.frustumCulled = false;
  const rail = new Solid(); for (const y of [0.6, 1.7]) { rail.box(MIN, y, MIN + 0.05, side, 0.12, 0.08); rail.box(MIN, y, MAX - 0.13, side, 0.12, 0.08); rail.box(MIN + 0.05, y, MIN, 0.08, 0.12, side); rail.box(MAX - 0.13, y, MIN, 0.08, 0.12, side); }
  shade(new T.Mesh(rail.build(), wood));

  // loose bricks and dead grass
  const bits = shade(new T.InstancedMesh(new T.BoxGeometry(0.32, 0.14, 0.18), wallMesh.material, 260));
  for (let i = 0; i < 260; i++) { const b = boxes[i % 8], a = rnd() * 6.28, r = HALF + 0.1 + rnd() * rnd() * 2.2; put.position.set(b[0] + Math.cos(a) * r * 1.1, 0.05, b[1] + Math.sin(a) * r * 1.1); put.rotation.set(rnd() * 0.6, rnd() * 6, rnd() * 0.6); put.scale.setScalar(0.7 + rnd()); put.updateMatrix(); bits.setMatrixAt(i, put.matrix); }
  const blade = new T.BufferGeometry(), bp = [], bc = [];
  for (let k = 0; k < 7; k++) { const a = rnd() * 6.28, r = rnd() * 0.16, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.25 + rnd() * 0.45, t = a + 1.57, w = 0.018; bp.push(x - Math.cos(t) * w, 0, z - Math.sin(t) * w, x + Math.cos(t) * w, 0, z + Math.sin(t) * w, x + Math.cos(a) * h * 0.45, h, z + Math.sin(a) * h * 0.45); bc.push(0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 1, 1, 1); }
  blade.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); blade.setAttribute('color', new T.Float32BufferAttribute(bc, 3)); blade.setAttribute('normal', new T.Float32BufferAttribute(bp.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const grassMat = new T.MeshLambertMaterial({ color: 0x6b5538, vertexColors: true, side: T.DoubleSide });
  grassMat.onBeforeCompile = s => { s.uniforms.time = time; s.vertexShader = 'uniform float time;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec2 gw=instanceMatrix[3].xz;transformed.xz+=position.y*position.y*vec2(sin(time*1.7+gw.x*.4),cos(time*1.3+gw.y*.5))*.35;'); };
  const blades = [1800, 5200, 9000][quality], grass = new T.InstancedMesh(blade, grassMat, blades);
  for (let i = 0; i < blades; i++) {
    let x, z; do { x = MIN + rnd() * side; z = MIN + rnd() * side; } while (boxes.some(b => Math.max(Math.abs(b[0] - x), Math.abs(b[1] - z)) < HALF) || cloud(x / 64 + 3, z / 64 + 3, 8) + rnd() * 0.35 < 0.55);
    put.position.set(x, 0, z); put.rotation.set(0, rnd() * 6.28, 0); put.scale.setScalar(0.7 + rnd() * 0.9); put.updateMatrix(); grass.setMatrixAt(i, put.matrix);
  }
  grass.frustumCulled = false; grass.receiveShadow = true; scene.add(grass);

  // ash in the air, kept in a box around the camera
  const ashN = quality ? 260 : 120, ashP = new Float32Array(ashN * 3).map(() => rnd() * 16), ash = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(ashP, 3)), new T.PointsMaterial({ color: 0xb08a72, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false }));
  ash.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\ngl_PointSize=clamp(gl_PointSize,1.,3.5);'); };
  ash.frustumCulled = false; scene.add(ash);

  const dusk = new T.Color(0x3a0f06), night = new T.Color(0x1e0805), dawnC = new T.Color(0x8a5a48), sunA = new T.Color(0xff5a28), sunB = new T.Color(0xffb98a), gold = new T.Color(0xb9794c), sunC = new T.Color(0xffc68c), cool = new T.Color(0x8fa6c4), warm = hemi.color.clone();
  return {
    boxes, circles, windows, sky, sun, wood, brick: wallMesh.material, soil: ground.material, blade, grassMat,
    update(t, dt, part, cam, rise = 0) { // part = how much of the night has passed, 0 to 1; rise = the sun coming up in the ending
      time.value = t;
      const dark = Math.min(1, part * 3.2), dawn = T.MathUtils.smoothstep(part, 0.8, 1);
      scene.fog.color.copy(dusk).lerp(night, dark).lerp(dawnC, dawn); skyU.fog.value.copy(scene.fog.color); skyU.dawn.value = dawn;
      sun.color.copy(sunA).lerp(sunB, dawn); sun.intensity = T.MathUtils.lerp(T.MathUtils.lerp(2.1, 0.95, dark), 2.6, dawn); hemi.intensity = T.MathUtils.lerp(T.MathUtils.lerp(0.95, 0.72, dark), 1.5, dawn);
      scene.fog.color.lerp(gold, rise); skyU.fog.value.copy(scene.fog.color); skyU.rise.value = rise; scene.fog.density = 0.034 - rise * 0.019; sun.color.lerp(sunC, rise); sun.intensity += rise * 2.6; hemi.color.copy(warm).lerp(cool, rise); hemi.intensity += rise * 0.5;
      sky.position.copy(cam);
      for (let i = 0; i < ashN; i++) for (let k = 0; k < 3; k++) {
        let v = ashP[i * 3 + k] + dt * (k === 1 ? -0.16 : 0.25 * Math.sin(t * 0.5 + i * (k + 1)));
        const c = k ? k === 1 ? cam.y : cam.z : cam.x; v = c - 8 + (((v - c + 8) % 16) + 16) % 16; ashP[i * 3 + k] = v;
      }
      ash.geometry.attributes.position.needsUpdate = true;
    },
    clear(ax, az, bx, bz, pad = 0) { // straight line not blocked by a ruin?
      const dx = bx - ax, dz = bz - az, r = HALF + pad;
      return !boxes.some(([cx, cz]) => {
        let a = 0, b = 1;
        for (const [o, d, c] of [[ax, dx, cx], [az, dz, cz]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(o - c) > r) return false; continue; } const p = (c - r - o) / d, q = (c + r - o) / d; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); }
        return a < b;
      });
    },
    door(i) { // the free tile beside ruin i with the lowest wall between: where the monster leaps in
      const [gx, gy] = WALLS[i], out = [[0, -1], [1, 0], [0, 1], [-1, 0]]; for (const s of order[i]) { const x = gx + out[s][0], y = gy + out[s][1]; if (isFree(x, y)) return [x, y]; } return [gx, gy];
    },
    walk(p, r, y) { // the player: ruins are hollow, and a window lets you through once your feet clear the sill
      let floor = 0, inside = -1, near = false;
      boxes.forEach(([cx, cz], i) => {
        if (Math.max(Math.abs(p.x - cx), Math.abs(p.z - cz)) > HALF + 1.7) return;
        for (let s = 0; s < 4; s++) {
          const x = p.x - cx, z = p.z - cz, flip = s === 0 || s === 3 ? -1 : 1, [a, b] = windows[i][s]; let u = s % 2 ? z : x, v = (s % 2 ? x : z) * flip; const u0 = u, v0 = v; // u runs along the wall, v points out of it
          for (const [from, to, top] of [[-HALF, a, 99], [b, HALF, 99], [a, b, SILL]]) { if (y > top - 0.04) continue; const du = u - clampTo(u, from, to), dv = v - clampTo(v, HALF - THICK, HALF), d = Math.hypot(du, dv); if (d >= r) continue; if (d > 1e-4) { u += du / d * (r - d); v += dv / d * (r - d); } else v = v > HALF - THICK / 2 ? HALF + r : HALF - THICK - r; }
          if (s % 2) { p.z += u - u0; p.x += (v - v0) * flip; } else { p.x += u - u0; p.z += (v - v0) * flip; }
          const gap = u > a - 0.1 && u < b + 0.1, depth = Math.abs(v - HALF + THICK / 2); if (gap && depth < THICK / 2 + 0.16 && y > SILL - 0.1) floor = SILL; if (gap && depth < 1.5) near = true;
        }
        if (Math.max(Math.abs(p.x - cx), Math.abs(p.z - cz)) < HALF - THICK / 2) inside = i;
      });
      for (const [cx, cz, cr] of circles) { const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), o = cr + r - d; if (o > 0 && d > 0) { p.x += dx / d * o; p.z += dz / d * o; } }
      p.x = clampTo(p.x, MIN + r + 0.1, MAX - r - 0.1); p.z = clampTo(p.z, MIN + r + 0.1, MAX - r - 0.1); return { floor, inside, near };
    },
    push(p, r, trees = true) { // keep a body of radius r out of ruins, trees and the fence
      for (const [cx, cz] of boxes) { const dx = p.x - cx, dz = p.z - cz, ox = HALF + r - Math.abs(dx), oz = HALF + r - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx || 1) * ox; else p.z += Math.sign(dz || 1) * oz; } }
      if (trees) for (const [cx, cz, cr] of circles) { const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), o = cr + r - d; if (o > 0 && d > 0) { p.x += dx / d * o; p.z += dz / d * o; } }
      p.x = Math.max(MIN + r + 0.1, Math.min(MAX - r - 0.1, p.x)); p.z = Math.max(MIN + r + 0.1, Math.min(MAX - r - 0.1, p.z));
    }
  };
}

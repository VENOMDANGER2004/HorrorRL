// Vaibhav and his car. He is assembled from the public-domain (CC0) MakeHuman body, clothes and textures, then shaped, dressed and animated here.
import * as T from 'three';

const V = (x, y, z) => new T.Vector3(x, y, z), lerp = T.MathUtils.lerp, clamp = T.MathUtils.clamp, smooth = T.MathUtils.smoothstep;
const SRC = 'https://cdn.jsdelivr.net/npm/ara3d-data@1.4.0/assets/', KIND = { Uint32Array, Float32Array, Uint16Array, Uint8Array };
const LOOK = [['macrodetails_caucasian-male-young', 0.62], ['macrodetails_asian-male-young', 0.2], ['macrodetails_african-male-young', 0.18], ['macrodetails_universal-male-young-averagemuscle-minweight', 0.35], ['head_head-oval', 0.35], ['chin_chin-width-incr', 0.2], ['nose_nose-hump-incr', 0.25]];

async function pack(file) { // gzip, then a JSON header, then plain arrays
  const r = await fetch(SRC + file); if (!r.ok) throw Error(file); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), data = b.slice(8 + n), out = { meta: head.meta };
  for (const a of head.arrays) out[a.name] = new KIND[a.type](data, a.offset, a.length); return out;
}
const image = file => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(Error(file)); i.src = SRC + file; });
function texture(img, srgb = true) { const t = new T.Texture(img); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; }

let parts; // fetched once, ahead of time, so the ending starts without a wait
export const warmHero = quality => parts ||= (web => Promise.all([
  Promise.all(['base', 'proxies/outfit_male_casualsuit06', 'proxies/shoes_shoes02', 'proxies/hair_short01', 'proxies/eyes_high-poly', 'proxies/eyebrows_eyebrow001', 'proxies/eyelashes_eyelashes01', ...LOOK.map(l => 'web/targets/' + l[0])].map(f => pack(f + '.pack'))),
  Promise.all([web + 'skin_young_caucasian_male_bare.jpg', web + 'outfit_male_casualsuit06.jpg', web + 'outfit_male_casualsuit06_normal.jpg', 'textures/outfit_shoes02.jpg', web + 'hair_short01.png', 'textures/eyes_darkbrown.png', 'textures/eyebrows_eyebrow001.png', 'textures/eyelashes_eyelashes01.png'].map(image))
]))(quality > 1 ? 'textures/' : 'web/textures/').catch(e => { parts = null; throw e; });

export async function loadHero(quality) {
  const [[base, suit, shoes, hair, eyes, brows, lashes, ...shapes], [skinMap, suitMap, suitBump, shoeMap, hairMap, eyeMap, browMap, lashMap]] = await warmHero(quality);

  // body shape: add up small moves of every point
  const P = base.positions.slice(); shapes.forEach((s, k) => { const n = s.idx.length, w = LOOK[k][1] * 0.001; [[s.xlo, s.xhi], [s.ylo, s.yhi], [s.zlo, s.zhi]].forEach(([lo, hi], c) => { let at = 0, d = 0; for (let i = 0; i < n; i++) { at += s.idx[i]; d = d + (lo[i] | hi[i] << 8) & 65535; P[at * 3 + c] += (d << 16 >> 16) * w; } }); });
  const mid = ids => { const m = V(0, 0, 0); for (const i of ids) m.add(V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); return m.divideScalar(ids.length); }, joint = base.meta.joints, list = base.meta.bones, at = {}; list.forEach((b, i) => { at[b.name] = i; });
  let floor = 99; for (let i = 0; i < 13380; i++) floor = Math.min(floor, P[i * 3 + 1]); floor -= 0.14; const place = p => p.clone().setY(p.y - floor).multiplyScalar(0.1), heads = list.map(b => place(mid(joint[b.head])));
  const group = new T.Group(), bones = list.map((b, i) => { const o = new T.Bone(); o.position.copy(heads[i]); if (b.parent) o.position.sub(heads[at[b.parent]]); return o; }); list.forEach((b, i) => (b.parent ? bones[at[b.parent]] : group).add(bones[i])); group.updateMatrixWorld(true); const skeleton = new T.Skeleton(bones);

  const four = m => { const w = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((a, q) => a + q[1], 0) || 1; while (w.length < 4) w.push([0, 0]); return w.map(q => [q[0], q[1] / s]); };
  const owners = (v, k, m) => { for (let j = base.wOff[v]; j < base.wOff[v + 1]; j++) m.set(base.wBone[j], (m.get(base.wBone[j]) || 0) + base.wVal[j] * k); return m; };
  const hidden = new Uint8Array(19158); for (const c of [suit, shoes]) for (const v of c.deleteVerts) hidden[v] = 1;
  const wear = (points, weights, c, skip) => { // points and quads to a skinned mesh, splitting only where the texture is cut
    const n = points.length / 3, N = new Float32Array(n * 3), key = new Map(), pos = [], nor = [], uv = [], si = [], sw = [], idx = [], a = V(0, 0, 0), b = V(0, 0, 0), get = i => V(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]), F = c.faceVerts;
    for (let f = 0; f < F.length; f += 4) { const q = [F[f], F[f + 1], F[f + 2], F[f + 3]], o = get(q[0]); a.copy(get(q[2])).sub(o); b.copy(get(q[3])).sub(get(q[1])); a.cross(b); for (const i of new Set(q)) { N[i * 3] += a.x; N[i * 3 + 1] += a.y; N[i * 3 + 2] += a.z; } }
    for (let f = 0; f < F.length; f += 4) {
      const q = [0, 1, 2, 3].map(k => F[f + k]); if (skip && q.every(v => skip[v])) continue;
      const id = q.map((v, k) => { const t = c.faceUVs[f + k], h = v * 65536 + t; if (key.has(h)) return key.get(h); const i = pos.length / 3, p = place(get(v)), l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1, w = weights(v); key.set(h, i); pos.push(p.x, p.y, p.z); nor.push(N[v * 3] / l, N[v * 3 + 1] / l, N[v * 3 + 2] / l); uv.push(c.uvs[t * 2], c.uvs[t * 2 + 1]); si.push(...w.map(x => x[0])); sw.push(...w.map(x => x[1])); return i; });
      idx.push(id[0], id[1], id[2]); if (q[3] !== q[2] && q[3] !== q[0]) idx.push(id[0], id[2], id[3]);
    }
    const g = new T.BufferGeometry(); g.setIndex(idx); for (const [m, d, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['skinWeight', sw, 4]]) g.setAttribute(m, new T.Float32BufferAttribute(d, s)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); return g;
  };
  const fit = c => { // clothes and hair ride on three points of the body each
    const s = c.meta.scale.map(([i, j, d], k) => Math.abs(P[i * 3 + k] - P[j * 3 + k]) / d), n = c.refs.length / 3, out = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { let p = c.offsets[i * 3 + k] * s[k]; for (let r = 0; r < 3; r++) p += P[c.refs[i * 3 + r] * 3 + k] * c.weights[i * 3 + r]; out[i * 3 + k] = p; }
    return wear(out, v => { const m = new Map(); for (let r = 0; r < 3; r++) owners(c.refs[v * 3 + r], Math.max(0, c.weights[v * 3 + r]), m); return four(m); }, c);
  };
  const add = (g, m, cast = true) => { const o = new T.SkinnedMesh(g, m); o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = true; group.add(o); o.bind(skeleton, new T.Matrix4()); return o; }, mat = o => new T.MeshStandardMaterial(o), rest = 'varying vec3 vRest;varying float vFront;\n', NOISE = `float hh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
    float nn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}\n`;
  const patch = (m, code, tee) => { const after = '#include <map_fragment>'; m.onBeforeCompile = s => { s.uniforms.tee = { value: tee || null }; s.vertexShader = rest + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;vFront=normal.z;'); s.fragmentShader = 'uniform sampler2D tee;' + rest + NOISE + s.fragmentShader.replace(after, after + '\n' + code).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (m.userData.glow || '')); }; return m; };
  const mouth = place(mid([...base.meta.joints.jaw____tail || joint.head____head])), eyeAt = heads[at['eye.L']], F = n => n.toFixed(4);

  const skin = mat({ map: texture(skinMap), roughness: 0.52, color: 0xffffff }); skin.userData.glow = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.1,.025,.012)*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);'; // light bleeding through skin at the edges
  add(wear(P, v => four(owners(v, 1, new Map())), base, hidden), patch(skin, `
    diffuseColor.rgb=pow(diffuseColor.rgb,vec3(1.12))*vec3(.6,.455,.36);float pore=nn(vRest*900.)*.5+nn(vRest*420.)*.5;diffuseColor.rgb*=.9+.2*pore;float grey=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(vec3(grey),diffuseColor.rgb,.88);
    vec3 fa=vRest-vec3(0.,${F(eyeAt.y)},${F(eyeAt.z)});float jaw=smoothstep(-.028,-.05,fa.y)*smoothstep(-.17,-.1,fa.y)*smoothstep(-.085,-.03,fa.z+abs(fa.x)*.35),lip=smoothstep(.03,.022,length(vec2(fa.x,(fa.y+.0705)*2.4)));
    float hair=smoothstep(.45,.75,nn(vRest*vec3(2300.,900.,2300.)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.026,.022),jaw*(1.-lip)*(.4+.3*hair)*(.8+.4*nn(vRest*60.)));
    float soot=smoothstep(.55,.74,nn(vRest*36.+3.)*.45+nn(vRest*95.)*.3+nn(vRest*330.)*.25);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.05,.038),soot*.42);
    float line=fa.y-.064+max(0.,abs(fa.x)-.028)*.55+(nn(vRest*vec3(900.,70.,900.))-.5)*.026;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.013,.011),smoothstep(0.,.011,line)*step(-.05,fa.y)*.93);`));
  const c = document.createElement('canvas'), W = c.width = c.height = suitMap.width, p = c.getContext('2d'); p.drawImage(suitMap, 0, 0); // the shirt half of the texture is repainted black
  p.fillStyle = '#17181b'; p.fillRect(0, 0, W, W * 0.432); for (let i = 0; i < W * 14; i++) { p.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.12)'; p.fillRect(Math.random() * W, Math.random() * W * 0.43, 2, 2); }
  const d = document.createElement('canvas'); d.width = 1024; d.height = 256; const t = d.getContext('2d'); t.fillRect(0, 0, 1024, 256); t.fillStyle = '#fff'; t.textAlign = 'center'; t.textBaseline = 'middle'; t.font = '900 210px "Arial Black",Arial,Roboto,sans-serif'; t.fillText('VAIBHAV', 512, 134, 990); const name = texture(d, false), chest = heads[at['upperarm01.L']].y - 0.125;
  add(fit(suit), patch(mat({ map: texture(c), normalMap: texture(suitBump, false), normalScale: new T.Vector2(1.3, 1.3), roughness: 0.9, side: T.DoubleSide }), `float dirt=nn(vRest*9.+5.)*.6+nn(vRest*31.)*.4;diffuseColor.rgb*=.7+.45*dirt;float stain=smoothstep(.56,.72,nn(vRest*vec3(13.,8.,13.)+1.7)*.7+nn(vRest*47.)*.3);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.006,.005),stain*.8);
    vec2 at=vec2(vRest.x*(vFront>0.?1.:-1.)/.3+.5,(vRest.y-${F(chest)})/.075+.5);float ink=at.x>0.&&at.x<1.&&at.y>0.&&at.y<1.&&abs(vRest.x)<.18?smoothstep(.3,.6,texture2D(tee,at).r):0.; // his name, printed on the chest and the back
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.77,.69)*(.75+.3*dirt)*(1.-stain*.55*vec3(.3,.9,.9)),ink*(.86+.14*step(.3,nn(vRest*260.))));`, name));
  add(fit(shoes), mat({ map: texture(shoeMap), roughness: 0.7 }));
  const cap = fit(hair), hp = cap.attributes.position, hn = cap.attributes.normal, hi = cap.index, sp = [], sn = [], sc = [], si = [], sw = [], sx = [], base2 = V(0, 0, 0), nor = V(0, 0, 0), flow = V(0, 0, 0), wide = V(0, 0, 0), headY = eyeAt.y; // loose strands over the top, so it reads as hair and not a cap
  for (let n = 0; n < [1800, 4200, 7500][quality]; n++) {
    const t = (Math.random() * hi.count / 3 | 0) * 3, w = [Math.random(), Math.random()]; if (w[0] + w[1] > 1) { w[0] = 1 - w[0]; w[1] = 1 - w[1]; } const v = [hi.getX(t), hi.getX(t + 1), hi.getX(t + 2)], mixAt = (o, a) => o.set(0, 0, 0).addScaledVector(V().fromBufferAttribute(a, v[0]), 1 - w[0] - w[1]).addScaledVector(V().fromBufferAttribute(a, v[1]), w[0]).addScaledVector(V().fromBufferAttribute(a, v[2]), w[1]); mixAt(base2, hp); mixAt(nor, hn).normalize();
    const up = clamp((base2.y - headY - 0.03) / 0.09, 0, 1), long = (0.016 + 0.03 * up) * (0.6 + Math.random() * 0.8); flow.set(base2.x * 5 + (Math.random() - 0.5) * 0.9, -0.95 + up * 0.75, 0.2 + up * 0.9 + (Math.random() - 0.5) * 0.7); flow.addScaledVector(nor, -flow.dot(nor)).normalize().addScaledVector(nor, 0.16 + 0.42 * up * Math.random()).normalize(); wide.crossVectors(flow, nor).normalize().multiplyScalar(0.0006 + Math.random() * 0.0008);
    const o = sp.length / 3, tone = 0.55 + Math.random() * 0.9; for (let k = 0; k < 4; k++) { const u = k / 3, p = base2.clone().addScaledVector(nor, 0.001 - u * u * long * 0.42).addScaledVector(flow, long * u); for (const m of [-1, 1]) { const r = p.clone().addScaledVector(wide, m * (1 - u * 0.92)); sp.push(r.x, r.y, r.z); sn.push(nor.x, nor.y, nor.z); sc.push(0.03 * tone, 0.021 * tone, 0.016 * tone); for (let j = 0; j < 4; j++) { si.push(cap.attributes.skinIndex.getComponent(v[0], j)); sw.push(cap.attributes.skinWeight.getComponent(v[0], j)); } } if (k) { const q = o + k * 2; sx.push(q - 2, q - 1, q, q, q - 1, q + 1); } }
  }
  const loose = new T.BufferGeometry(); loose.setIndex(sx); for (const [m, d, s] of [['position', sp, 3], ['normal', sn, 3], ['color', sc, 3], ['skinWeight', sw, 4]]) loose.setAttribute(m, new T.Float32BufferAttribute(d, s)); loose.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); add(loose, mat({ vertexColors: true, roughness: 0.72, side: T.DoubleSide }));
  add(cap, mat({ map: texture(hairMap), color: 0x8a7466, roughness: 0.62, side: T.DoubleSide, alphaTest: 0.35 }));
  add(fit(brows), mat({ map: texture(browMap), color: 0x2a1d16, roughness: 0.8, transparent: true, depthWrite: false, side: T.DoubleSide }), false); add(fit(lashes), mat({ map: texture(lashMap), color: 0x1a120e, transparent: true, depthWrite: false, side: T.DoubleSide }), false);
  add(fit(eyes), mat({ map: texture(eyeMap), roughness: 0.1, color: 0xd8d2cc, alphaTest: 0.5 }), false);
  return new Hero(group, bones, at, heads);
}

// One walking cycle from heel strike to heel strike, in degrees, sampled every tenth: hip, knee, ankle.
const GAIT = [[28, 25, 17, 8, -1, -9, -4, 14, 27, 31], [4, 16, 17, 9, 5, 11, 37, 61, 48, 16], [0, -5, 3, 8, 11, 6, -17, -8, 1, 2]], curve = (t, u) => { u = (u % 1 + 1) % 1 * 10; const i = u | 0, f = u - i, a = t[(i + 9) % 10], b = t[i], c = t[(i + 1) % 10], d = t[(i + 2) % 10]; return (b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))) * Math.PI / 180; };
export class Hero {
  constructor(group, bones, at, H) { this.group = group; const h = n => H[at[n]], q = (a, r) => new T.Quaternion().setFromAxisAngle(a, r); this.arm = {};
    for (const [L, m] of [['L', 1], ['R', -1]]) { const along = h('wrist.' + L).clone().sub(h('lowerarm01.' + L)).normalize(), palm = h('finger5-1.' + L).clone().sub(h('finger2-1.' + L)).cross(h('finger3-1.' + L).clone().sub(h('wrist.' + L))).normalize(); if (palm.y > 0) palm.negate(); this.arm[L] = { along, bend: along.clone().cross(V(0, 0, 1)).normalize(), roll: q(along, m * 0.85), curl: [1, 2, 3, 4, 5].map(f => h(`finger${f}-2.${L}`).clone().sub(h(`finger${f}-1.${L}`)).normalize().cross(palm).normalize()) }; }
    this.rest = bones.map(b => b.position.clone()); this.b = n => bones[at[n]]; this.at = at; this.phase = 0; this.t = 0; this.go = 0; this.onStep = () => {}; this.pose(0.001, 0); }
  pose(dt, speed, { bow = 0, turn = 0, reach = 0, limp = 0.12, sit = 0 } = {}) { // bow: head down; turn: head to the side; reach: right hand out to the car door
    const was = this.phase, b = this.b, k = this.go += (clamp(speed / 1.15, 0, 1) - this.go) * (1 - Math.exp(-dt * 6)); this.t += dt; this.phase += dt * speed / 1.36; const u = this.phase, s = Math.sin(u * 6.2832), c = Math.cos(u * 6.2832), air = Math.sin(this.t * 2.1), set = (n, x, y = 0, z = 0) => b(n)?.rotation.set(x, y, z); if (Math.floor(was * 2) !== Math.floor(u * 2)) this.onStep();
    for (const [L, o] of [['L', 0], ['R', 0.5]]) { const q = L === 'R' ? 1 - limp : 1, m = L === 'L' ? 1 : -1; set('upperleg01.' + L, -curve(GAIT[0], u + o) * k * q - 0.02, 0, m * -0.075); set('lowerleg01.' + L, curve(GAIT[1], u + o) * k * q + 0.03); set('foot.' + L, -curve(GAIT[2], u + o) * k - 0.01, m * 0.08, m * 0.07); }
    const root = b('root'); root.position.copy(this.rest[this.at.root]); root.position.y += (Math.cos(u * 12.566 + 2.6) * 0.016 - 0.022) * k; root.position.x += Math.sin(u * 6.2832 + 0.5) * 0.018 * k; root.rotation.set(0.02 * k, c * 0.07 * k, s * 0.03 * k);
    set('spine05', 0.01); set('spine04', 0.02 + bow * 0.04, -c * 0.05 * k, -s * 0.02 * k); set('spine03', 0.02 + air * 0.004, -c * 0.05 * k); set('spine02', 0.03 + bow * 0.05 + air * 0.007, -c * 0.04 * k); set('neck01', 0.06 + bow * 0.2, turn * 0.3); set('neck02', bow * 0.14, turn * 0.3); set('head', -0.05 + bow * 0.2 + air * 0.006, turn * 0.5 + s * 0.02 * k);
    if (sit) { root.rotation.x = -0.26; for (const [L, m] of [['L', 1], ['R', -1]]) { set('upperleg01.' + L, -1.36, 0, m * 0.05); set('lowerleg01.' + L, 1.15); } set('neck01', 0.2 + bow * 0.2, turn * 0.4); }
    for (const [L, m, o] of [['L', 1, 0.5], ['R', -1, 0]]) { const a = this.arm[L], w = Math.sin((u + o) * 6.2832 + 1.45), r = m < 0 ? reach : 0; set('clavicle.' + L, 0, 0, m * (-0.05 + air * 0.01)); set('upperarm01.' + L, lerp(-w * 0.25 * k + 0.1, -0.85, r), 0, m * lerp(-0.62, -0.42, r)); b('lowerarm01.' + L).quaternion.setFromAxisAngle(a.bend, lerp(0.1 + (0.2 * Math.max(0, w) - 0.04) * k, 0.3, r)); b('lowerarm02.' + L).quaternion.copy(a.roll);
    if (sit) { b('upperarm01.' + L).rotation.set(-0.72, 0, m * -0.62); b('lowerarm01.' + L).quaternion.setFromAxisAngle(a.bend, 0.62); }
    for (let f = 1; f < 6; f++) for (let j = 1; j < 4; j++) b(`finger${f}-${j}.${L}`).quaternion.setFromAxisAngle(a.curl[f - 1], (f === 1 ? 0.1 : 0.24 + f * 0.04 - (j > 2 ? 0.1 : 0)) * (1 - r * 0.7)); }
  }
}

// An old hatchback, nose towards +z, driver on the right.
export function buildCar() {
  const car = new T.Group(), std = (color, roughness, metalness = 0, more) => new T.MeshStandardMaterial({ color, roughness, metalness, ...more }), paint = std(0x1f5560, 0.32, 0.35), dark = std(0x0c0c0d, 0.6), chrome = std(0xa8a49c, 0.25, 0.9), glass = std(0x0b1214, 0.08, 0.2, { transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false }), red = std(0x5a0604, 0.3, 0, { emissive: 0xff1804, emissiveIntensity: 0.05 }), lamp = std(0xcfc6b0, 0.2, 0, { emissive: 0xffdf9e, emissiveIntensity: 0.1 });
  const add = (g, m, x = 0, y = 0, z = 0, to = car) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = m !== glass; to.add(o); return o; }, box = (w, h, d, m, x, y, z, to) => add(new T.BoxGeometry(w, h, d), m, x, y, z, to);
  const side = new T.Shape(); side.moveTo(-1.98, 0.34); side.lineTo(-2.02, 0.6); side.quadraticCurveTo(-2, 0.9, -1.86, 0.92); side.lineTo(0.72, 0.9); side.quadraticCurveTo(1.5, 0.87, 1.88, 0.74); side.quadraticCurveTo(2.03, 0.66, 2.02, 0.5); side.lineTo(1.99, 0.3); side.lineTo(1.63, 0.28); side.absarc(1.26, 0.3, 0.37, 0, Math.PI, false); side.lineTo(-0.88, 0.25); side.absarc(-1.25, 0.3, 0.37, 0, Math.PI, false); side.lineTo(-1.98, 0.34);
  const slab = (s, w, b, m) => { const g = new T.ExtrudeGeometry(s, { depth: w - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 14 }); g.translate(0, 0, -(w - b * 2) / 2); g.rotateY(-Math.PI / 2); return add(g, m); };
  slab(side, 1.66, 0.045, paint); box(1.5, 0.3, 2.9, dark, 0, 0.45, 0);
  // the cabin: glass all round, held by painted pillars under a rounded roof
  const A = [[0.74, 0.9, 0.92], [0.57, 1.36, 0.2], [0.57, 1.37, -1.3], [0.72, 0.91, -1.82]], B = [[0.755, 0.9, -0.34], [0.6, 1.37, -0.42]], quad = (p, m) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); add(g, m); }, m = p => [-p[0], p[1], p[2]];
  quad([A[0], A[1], A[2], A[3]], glass); quad([m(A[0]), m(A[1]), m(A[2]), m(A[3])], glass); quad([A[0], m(A[0]), m(A[1]), A[1]], glass); quad([A[3], m(A[3]), m(A[2]), A[2]], glass);
  const post = (p, q, r) => { const a = V(...p), b = V(...q), o = add(new T.CylinderGeometry(r, r * 1.25, a.distanceTo(b), 6), paint); o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize()); }; for (const f of [p => p, m]) { post(f(A[0]), f(A[1]), 0.03); post(f(A[3]), f(A[2]), 0.06); post(f(B[0]), f(B[1]), 0.032); post(f(A[0]), f(A[3]), 0.022); }
  const roof = new T.Shape(); roof.moveTo(-1.36, 1.335); roof.quadraticCurveTo(-1.3, 1.395, -0.9, 1.41); roof.quadraticCurveTo(-0.2, 1.43, 0.24, 1.345); roof.lineTo(-1.36, 1.335); slab(roof, 1.2, 0.03, paint);
  for (const x of [0.37, -0.37]) { box(0.46, 0.5, 0.12, dark, x, 0.98, -0.55); box(0.24, 0.16, 0.09, dark, x, 1.24, -0.58); } box(1.2, 0.34, 0.12, dark, 0, 0.92, -1.35); const wheel = add(new T.TorusGeometry(0.17, 0.018, 6, 20), dark, -0.37, 0.98, 0.16); wheel.rotation.x = -0.5;
  box(1.68, 0.12, 0.1, dark, 0, 0.42, 2.03); box(1.68, 0.12, 0.1, dark, 0, 0.45, -2.03); box(1.1, 0.14, 0.02, dark, 0, 0.62, 2.045); for (const x of [0.66, -0.66]) { box(0.3, 0.16, 0.04, lamp, x, 0.63, 2.03); box(0.25, 0.2, 0.04, red, x, 0.68, -2.04); box(0.012, 0.03, 2.5, chrome, x * 1.27, 0.66, -0.1); box(0.1, 0.1, 0.07, dark, x * 1.34, 0.98, 0.72); box(0.02, 0.03, 0.14, chrome, x * 1.285, 0.79, -0.2); for (const z of [0.74, -0.34]) box(0.008, 0.52, 0.012, dark, x * 1.262, 0.62, z); }
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const p = c.getContext('2d'); p.fillStyle = '#d9c26a'; p.fillRect(0, 0, 256, 64); p.fillStyle = '#16120c'; p.font = '700 50px Arial,sans-serif'; p.textAlign = 'center'; p.fillText('HK 06 AM', 128, 50, 240); const plate = add(new T.PlaneGeometry(0.46, 0.115), new T.MeshStandardMaterial({ map: new T.CanvasTexture(c), roughness: 0.5 }), 0, 0.64, -2.072); plate.rotation.y = Math.PI;
  const wheels = [[0.72, 1.26], [-0.72, 1.26], [0.72, -1.25], [-0.72, -1.25]].map(([x, z]) => { const w = new T.Group(); w.position.set(x, 0.31, z); car.add(w); const tyre = add(new T.CylinderGeometry(0.31, 0.31, 0.19, 22), dark, 0, 0, 0, w), hub = add(new T.CylinderGeometry(0.19, 0.19, 0.2, 10), chrome, 0, 0, 0, w); tyre.rotation.z = hub.rotation.z = Math.PI / 2; for (let i = 0; i < 5; i++) { const s = box(0.205, 0.05, 0.14, dark, 0, Math.cos(i * 1.2566) * 0.11, Math.sin(i * 1.2566) * 0.11, w); s.rotation.x = -i * 1.2566; } return w; });
  const hinge = new T.Group(); hinge.position.set(-0.838, 0, 0.74); car.add(hinge); box(0.03, 0.56, 1.06, paint, 0, 0.62, -0.53, hinge); box(0.02, 0.3, 0.8, dark, 0.03, 0.6, -0.53, hinge); box(0.01, 0.5, 1, dark, 0.012, 0.62, -0.53); // driver's door, and the dark gap behind it
  const sill = box(0.012, 0.5, 0.98, dark, -0.834, 0.63, 0.21);
  return { group: car, wheels, red, lamp, door: a => { hinge.rotation.y = -a; sill.visible = a > 0.02; }, roll: d => { for (const w of wheels) w.rotation.x += d / 0.31; } };
}

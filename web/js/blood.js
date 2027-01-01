// Flying droplets that stretch as they fall and leave wet spots on the ground.
import * as T from 'three';

const N = 220, put = new T.Object3D(), up = new T.Vector3(0, 1, 0), v = new T.Vector3();
export class Blood {
  constructor(scene) {
    this.mesh = new T.InstancedMesh(new T.IcosahedronGeometry(0.5, 1), new T.MeshStandardMaterial({ color: 0x5c0403, roughness: 0.12, metalness: 0.1 }), N);
    this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.next = 0; this.drops = Array.from({ length: N }, () => ({ on: false, p: new T.Vector3(), v: new T.Vector3(), s: 0, flat: 0 })); this.clear();
  }
  clear() { for (const d of this.drops) { d.on = false; d.s = 0; } this.mesh.visible = false; this.update(0); }
  spray(at, dir, count, force) {
    this.mesh.visible = true;
    for (let i = 0; i < count; i++) {
      const d = this.drops[this.next = (this.next + 1) % N]; d.on = true; d.flat = 0; d.s = 0.012 + Math.random() ** 3 * 0.06;
      d.p.copy(at).addScalar((Math.random() - 0.5) * 0.12); d.v.copy(dir).multiplyScalar(force * (0.4 + Math.random())).add(v.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(force * 0.9));
    }
  }
  update(dt) {
    if (!this.mesh.visible && dt) return;
    this.drops.forEach((d, i) => {
      if (d.on) { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < 0.012) { d.on = false; d.p.y = 0.012; d.flat = 1.6 + Math.random() * 2.4; } }
      put.position.copy(d.p);
      if (d.flat) { put.quaternion.identity(); put.scale.set(d.s * d.flat, 0.008, d.s * d.flat * 0.8); }
      else { const l = d.v.length(); put.quaternion.setFromUnitVectors(up, l > 0.01 ? v.copy(d.v).divideScalar(l) : up); put.scale.set(d.s, d.s * (1 + l * 0.35), d.s); }
      put.updateMatrix(); this.mesh.setMatrixAt(i, put.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

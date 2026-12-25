import * as THREE from 'three';
import * as T from './textures';
import {fairyLights, mesh, rbox} from './room';
import {lerp, rng, v} from './util';

// Christmas morning: tree, presents, snow-bright window. Sits 30 m away from the house so neither set lights the other.
export const X0 = 30;

export class Xmas {
  readonly group = new THREE.Group();
  readonly lid = new THREE.Group();
  readonly box = new THREE.Group();
  readonly lights: ReturnType<typeof fairyLights>;
  readonly fire: THREE.MeshBasicMaterial;

  constructor(env: THREE.Texture | null) {
    const g = this.group;
    g.position.x = X0;
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.85, ...o});
    const floorT = T.planks([146, 98, 60], 51, [2, 2]);
    mesh(new THREE.BoxGeometry(6, 0.1, 6), std({map: floorT, bumpMap: floorT, bumpScale: 1, roughness: 0.5, envMap: env, envMapIntensity: 0.15}), g, [0, -0.05, 0]);
    const wall = std({map: T.wallpaper('#b9a58a', '#ae9a80', [3, 1]), bumpMap: T.grime(16, 2, [3, 2]), bumpScale: 0.5});
    mesh(new THREE.BoxGeometry(6, 2.7, 0.1), wall, g, [0, 1.35, -2.4]);
    mesh(new THREE.BoxGeometry(0.1, 2.7, 6), wall, g, [-2.6, 1.35, 0]);
    mesh(new THREE.BoxGeometry(0.1, 2.7, 6), wall, g, [2.6, 1.35, 0]);
    mesh(rbox(6, 0.14, 0.03, 0.006), std({color: '#ded6c6', roughness: 0.5}), g, [0, 0.07, -2.33]);
    const carpet = mesh(new THREE.CircleGeometry(1.5, 72), std({map: T.rug(), bumpMap: T.weave([40, 40]), bumpScale: 1.4, roughness: 1}), g, [0, 0.012, 0]);
    carpet.rotation.x = -Math.PI / 2;

    // fireplace glow on the left wall
    this.fire = new THREE.MeshBasicMaterial({color: '#ff7a2a'});
    const brick = std({color: '#6d4536', roughness: 0.95, bumpMap: T.grime(30, 9, [2, 2]), bumpScale: 1.4});
    mesh(rbox(0.34, 1.15, 0.26, 0.015), brick, g, [-2.4, 0.57, -1.02]);
    mesh(rbox(0.34, 1.15, 0.26, 0.015), brick, g, [-2.4, 0.57, 0.02]);
    mesh(rbox(0.34, 0.36, 1.3, 0.015), brick, g, [-2.4, 0.98, -0.5]);
    mesh(rbox(0.46, 0.07, 1.6, 0.01), std({color: '#4a2f1d', roughness: 0.6}), g, [-2.36, 1.2, -0.5]);
    const hearth = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.66), this.fire);
    hearth.position.set(-2.44, 0.4, -0.5);
    hearth.rotation.y = Math.PI / 2;
    g.add(hearth);

    // tree
    const tree = new THREE.Group();
    tree.position.set(1.15, 0, -1.45);
    g.add(tree);
    mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.5, 14), std({color: '#4b3221'}), tree, [0, 0.25, 0]);
    mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.22, 24), std({color: '#7a2420', roughness: 0.6}), tree, [0, 0.11, 0]);
    const R = rng(77);
    const N = 5200;
    const needles = new THREE.InstancedMesh(new THREE.ConeGeometry(0.0075, 0.085, 4, 1), std({color: '#ffffff', roughness: 0.8}), N);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = v(0, 1, 0);
    const col = new THREE.Color();
    const tips: THREE.Vector3[] = [];
    let i = 0;
    while (i < N) {
      const h = Math.pow(R(), 1.25);
      const y = 0.36 + h * 1.72;
      const reach = lerp(0.78, 0.04, h) * (0.84 + 0.16 * Math.sin(h * 46));
      const a = R() * Math.PI * 2;
      const tip = v(Math.cos(a) * reach, y - reach * 0.32, Math.sin(a) * reach);
      const root = v(0, y, 0);
      if (R() > 0.8) tips.push(tip.clone());
      for (let k = 0; k < 13 && i < N; k++, i++) {
        const f = 0.34 + 0.66 * (k / 12);
        const p = root.clone().lerp(tip, f);
        const d = tip.clone().sub(root).normalize().add(v(R() - 0.5, R() - 0.42, R() - 0.5).multiplyScalar(1.7)).normalize();
        q.setFromUnitVectors(up, d);
        const s = 0.75 + R() * 0.6;
        needles.setMatrixAt(i, m.compose(p, q, v(s, s, s)));
        needles.setColorAt(i, col.setHSL(0.36 + R() * 0.05, 0.42, 0.1 + 0.13 * f * R()));
      }
    }
    needles.castShadow = needles.receiveShadow = true;
    tree.add(needles);
    const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.036, 20, 14), new THREE.MeshStandardMaterial({color: '#fff', roughness: 0.16, metalness: 0.75, envMap: env, envMapIntensity: 1.1}), 44);
    for (let k = 0; k < 44; k++) {
      const p = tips[Math.floor(R() * tips.length)];
      balls.setMatrixAt(k, m.makeTranslation(p.x * 0.98, p.y - 0.04, p.z * 0.98));
      balls.setColorAt(k, col.set(['#c9302c', '#d6a23c', '#d9d4c8', '#2f5f96'][k % 4]));
    }
    balls.castShadow = true;
    tree.add(balls);
    const spiral: THREE.Vector3[] = [];
    for (let k = 0; k <= 60; k++) {
      const h = k / 60;
      const a = h * Math.PI * 13;
      const r = lerp(0.76, 0.05, h);
      spiral.push(v(Math.cos(a) * r, 0.28 + h * 1.72 - r * 0.18, Math.sin(a) * r));
    }
    this.lights = fairyLights(spiral, 130, 9, 0.0125);
    tree.add(this.lights.group);
    const star = mesh(new THREE.OctahedronGeometry(0.085, 0), new THREE.MeshBasicMaterial({color: new THREE.Color('#ffcf7a').multiplyScalar(2.2)}), tree, [0, 2.14, 0], false);
    star.scale.z = 0.5;

    // presents
    const gift = (w: number, h: number, d: number, paper: string, ribbon: string, at: [number, number, number], ry: number) => {
      const o = new THREE.Group();
      o.position.set(...at);
      o.rotation.y = ry;
      mesh(rbox(w, h, d, 0.006), std({color: paper, roughness: 0.5}), o, [0, h / 2, 0]);
      const rib = std({color: ribbon, roughness: 0.35});
      mesh(rbox(w + 0.004, h + 0.004, 0.03, 0.002), rib, o, [0, h / 2, 0]);
      mesh(rbox(0.03, h + 0.004, d + 0.004, 0.002), rib, o, [0, h / 2, 0]);
      for (const s of [-1, 1]) {
        const loop = mesh(new THREE.TorusGeometry(0.036, 0.009, 8, 22), rib, o, [s * 0.032, h + 0.024, 0]);
        loop.scale.set(1.15, 0.7, 1.6);
        loop.rotation.z = s * 0.5;
      }
      g.add(o);
    };
    gift(0.42, 0.24, 0.32, '#8d2423', '#e6d6a4', [0.62, 0, -0.95], 0.3);
    gift(0.28, 0.3, 0.28, '#2d4a6b', '#e9e4d8', [1.62, 0, -0.78], -0.4);
    gift(0.36, 0.16, 0.24, '#3e5a3c', '#c9302c', [1.12, 0, -0.62], 0.1);
    gift(0.24, 0.18, 0.2, '#c7a24c', '#7a1f1d', [0.66, 0.24, -0.97], -0.2);

    // the one that matters: opens from the lid
    const b = this.box;
    g.add(b);
    const red = std({color: '#9c2523', roughness: 0.55, side: THREE.DoubleSide});
    const gold = std({color: '#e2cf97', roughness: 0.35});
    const [bw, bh, bd] = [0.2, 0.075, 0.3];
    mesh(new THREE.BoxGeometry(bw, 0.006, bd), red, b, [0, 0.003, 0]);
    for (const s of [-1, 1]) {
      mesh(new THREE.BoxGeometry(0.006, bh, bd), red, b, [(s * bw) / 2, bh / 2, 0]);
      mesh(new THREE.BoxGeometry(bw, bh, 0.006), red, b, [0, bh / 2, (s * bd) / 2]);
    }
    mesh(new THREE.BoxGeometry(bw - 0.01, 0.03, bd - 0.01), std({color: '#e9e4da', roughness: 1}), b, [0, 0.021, 0]);
    const lid = this.lid;
    b.add(lid);
    mesh(rbox(bw + 0.014, 0.008, bd + 0.014, 0.003), red, lid, [0, 0.004, 0]);
    for (const s of [-1, 1]) {
      mesh(new THREE.BoxGeometry(0.005, 0.035, bd + 0.014), red, lid, [s * (bw / 2 + 0.006), -0.014, 0]);
      mesh(new THREE.BoxGeometry(bw + 0.014, 0.035, 0.005), red, lid, [0, -0.014, s * (bd / 2 + 0.006)]);
    }
    mesh(new THREE.BoxGeometry(0.028, 0.01, bd + 0.02), gold, lid, [0, 0.006, 0]);
    mesh(new THREE.BoxGeometry(bw + 0.02, 0.01, 0.028), gold, lid, [0, 0.0062, 0]);
    for (const s of [-1, 1]) {
      const loop = mesh(new THREE.TorusGeometry(0.03, 0.008, 8, 24), gold, lid, [s * 0.028, 0.03, 0]);
      loop.scale.set(1.2, 0.75, 1.7);
      loop.rotation.z = s * 0.5;
    }
  }
}

import {staticFile} from 'remotion';
import * as THREE from 'three';
import {bend, Figure, Tube, type Build, type Pose} from '../three/figure';
import {mesh, std} from '../three/room';
import * as T from '../three/textures';
import {clamp, fbm, lerp, mix, n1, rng, ss, v, V3} from '../three/util';

// El Silbón: a dried-out man, two and a half metres tall, in a wet coat and a rotten hat.

/** Long enough that he has to stoop under a ceiling. */
const BUILD: Build = {color: '#857b6c', head: [0.142, 0.212, 0.152], neck: 0.12, torso: 0.7, hip: 1.34, thigh: 0.69, shin: 0.69, upper: 0.5, fore: 0.52, hand: 0.12, finger: 1, shoulder: 0.3, r: 0.024, eye: [0.34, 0.41, 0.1]};

type Grip = 'claw' | 'fist';
type Part = 'head' | Grip;
let parts: Record<Part, THREE.BufferGeometry> | null = null;

/** Fetches the head and hands that scripts/sculpt.py made. Has to finish before a stage with him in it is built. */
export const loadSilbon = async () => {
  if (parts) return;
  const b = await (await fetch(staticFile('models/silbon.bin'))).arrayBuffer();
  const top = new DataView(b).getUint32(0, true);
  const info: Record<Part, {at: number; verts: number; tris: number; lo: number[]; size: number}> = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, top)));
  const read = (name: Part) => {
    const m = info[name];
    let at = 4 + top + m.at;
    const n = m.verts * 4;
    const q = new Uint16Array(b, at, n);
    const pos = new Float32Array(m.verts * 3);
    const uv = new Float32Array(m.verts * 2);
    for (let i = 0; i < m.verts; i++) {
      const [x, y, z] = [0, 1, 2].map((j) => m.lo[j] + (q[i * 4 + j] / 65535) * m.size); // centimetres
      pos.set([x / 100, y / 100, z / 100], i * 3);
      uv.set(name === 'head' ? [(Math.atan2(x, z + 2) * 8.5) / 9, y / 9] : [(x + z * 0.7) / 9, y / 9], i * 2);
    }
    at += n * 2;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, at, n), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b, at + n, n), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, at + n * 2, m.tris * 3), 1));
    return g;
  };
  parts = {head: read('head'), claw: read('claw'), fist: read('fist')};
};

/** Dried skin: a coarse and a fine net of cracks. Tiles. */
const cracked = () =>
  T.tex(512, 512, (g, w, h) => {
    const net = (cells: number, seed: number) => {
      const R = rng(seed);
      const at = Array.from({length: cells * cells}, () => [R(), R()]);
      return (x: number, y: number) => {
        let [a, b] = [9, 9];
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const [cx, cy] = [Math.floor(x) + i, Math.floor(y) + j];
            const [px, py] = at[((cy + cells) % cells) * cells + ((cx + cells) % cells)];
            const d = Math.hypot(cx + px - x, cy + py - y);
            if (d < a) [a, b] = [d, a];
            else if (d < b) b = d;
          }
        return b - a;
      };
    };
    const [big, small] = [net(7, 5), net(23, 6)];
    T.pixels(g, w, h, (i, j) => {
      const [x, y] = [i / w, j / h];
      const wob = fbm(x * 8, y * 8, 3, 3, 8) - 0.5;
      const wrap = (n: number, cells: number) => ((n % cells) + cells) % cells;
      const wob2 = fbm(x * 30, y * 30, 4, 2, 30) - 0.5;
      const some = ss(0.36, 0.62, fbm(x * 5, y * 5, 8, 3, 5)); // it has not dried out everywhere alike
      const a = 1 - some * (1 - ss(0, 0.075, big(wrap(x * 7 + wob * 2.4 + wob2 * 0.35, 7), wrap(y * 7 - wob * 2.4 + wob2 * 0.35, 7))));
      const c = 1 - (0.3 + 0.7 * some) * (1 - ss(0, 0.14, small(wrap(x * 23 + wob * 3 + wob2, 23), wrap(y * 23 + wob * 3 - wob2, 23))));
      return (0.5 + 0.34 * a + 0.16 * c) * (0.74 + 0.26 * fbm(x * 40, y * 40, 9, 3, 40));
    });
  });

/** The sculpt carries its own paint, and how much open air each point sees. */
const fleshy = (skin: THREE.Texture, tint: THREE.ColorRepresentation, shade: THREE.IUniform<number>) => {
  const m = std({color: tint, vertexColors: true, roughness: 0.5, map: skin, bumpMap: skin, bumpScale: 1.6});
  m.onBeforeCompile = (s) => {
    s.uniforms.uShade = shade;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uShade;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= pow(vColor.rgb, vec3(2.2))*uShade; float open = vColor.a;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.9, roughness, open);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= open*open; reflectedLight.directDiffuse *= mix(0.35, 1.0, open); reflectedLight.directSpecular *= open*open;');
  };
  return m;
};

// ---------------------------------------------------------------- what he wears

/** A hat that has been under water. Sits on the cut edge of the sculpted head. */
const rotten = () => {
  const [hx, hz, brim, crown] = [0.077, 0.1, 0.34, 0.118];
  const shape: [number, number][] = [[0, crown], [hx * 0.5, crown * 1.02], [hx * 0.8, crown * 0.94], [hx * 0.95, crown * 0.6], [hx, 0.03], [hx * 1.08, 0.004], [lerp(hx, brim, 0.3), -0.003], [lerp(hx, brim, 0.65), -0.004], [brim * 0.98, 0.002], [brim, 0.006], [brim * 0.995, 0], [lerp(hx, brim, 0.65), -0.012], [lerp(hx, brim, 0.3), -0.011], [hx * 0.98, -0.006]];
  const geo = new THREE.LatheGeometry(new THREE.CatmullRomCurve3(shape.map(([a, b]) => v(a, b, 0)), false, 'centripetal').getPoints(90).map((p) => new THREE.Vector2(Math.max(p.x, 1e-4), p.y)), 220).rotateY(Math.PI); // the seam goes to the back
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const rad = Math.hypot(x, z);
    const a = Math.atan2(x, z);
    const [cs, sn] = [Math.cos(a), Math.sin(a)];
    const out = clamp((rad - hx * 1.08) / (brim - hx * 1.08));
    const round = (f: number, seed: number) => n1(f * (1 + sn) + 3, seed) * 0.5 + n1(f * (1 + cs) + 9, seed + 1) * 0.5; // the same at both ends of the circle
    const tear = out ** 3 * (0.3 * Math.max(0, round(3, 5)) + 0.26 * Math.max(0, round(9, 7)) + 0.07 * round(40, 9));
    x *= 1 - tear;
    z *= 1 - tear;
    // heavy and soft: hangs down at the sides and behind, with slow waves. Bent up in front, or nobody would ever see his eyes
    y += out ** 1.7 * (-0.05 - 0.035 * sn * sn + 0.07 * Math.max(0, cs) ** 2 + 0.05 * round(2.2, 11) + 0.02 * round(7, 13)) + 0.004 * round(20, 15) * (1 - out);
    if (y > crown * 0.55) {
      const up = ss(crown * 0.55, crown, y);
      y -= 0.02 * Math.exp(-((x / 0.026) ** 2)) * up; // the dent along the top
      x *= 1 - 0.1 * up * Math.exp(-(((z - 0.05) / 0.05) ** 2)); // and the pinch in front
      y += 0.008 * round(6, 17) * up;
    }
    p.setXYZ(i, x, y, z * lerp(hz / hx, 1, out));
  }
  geo.computeVertexNormals();
  const g = new THREE.Group();
  mesh(geo, std({color: '#3d3328', roughness: 0.78, bumpMap: T.grime(18, 3, [3, 2]), bumpScale: 2.4, side: THREE.DoubleSide}), g);
  const band = mesh(new THREE.CylinderGeometry(hx * 1.0, hx * 1.035, 0.03, 64, 1, true), std({color: '#15100c', roughness: 0.6, side: THREE.DoubleSide}), g, [0, 0.022, 0]);
  band.scale.z = hz / hx;
  g.position.set(0, 0.069, -0.008);
  g.rotation.x = 0.07;
  return g;
};

/** Long wet strands from under the hat. They always hang toward the floor, however he holds his head. */
class Hair {
  readonly mesh: THREE.Mesh;
  private static N = 15; // points per strand
  private locks: {root: V3; out: V3; long: number; seed: number; strands: {off: V3; r: number}[]}[] = [];
  private p: Float32Array;
  private n: Float32Array;

  constructor() {
    const R = rng(12);
    const lock = (a: number, long: number, thick: number) => {
      const y = lerp(0.055, 0.078, R());
      const k = Math.sqrt(1 - ((y - 0.05) / 0.082) ** 2);
      const root = v(Math.sin(a) * 0.07 * k, y, -0.01 + Math.cos(a) * 0.092 * k);
      this.locks.push({
        root,
        out: v(Math.sin(a), 0.1, Math.cos(a)),
        long,
        seed: R() * 100,
        strands: Array.from({length: 5}, () => ({off: v(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.02), r: thick * (0.6 + 0.8 * R())})),
      });
    };
    for (let i = 0; i < 46; i++) lock(lerp(0.72, 2 * Math.PI - 0.72, (i + R() * 0.8) / 46), 0.3 + 0.24 * R(), 0.0016);
    for (const a of [-0.64, -0.52, -0.3, 0.12, 0.42, 0.6, 0.67]) lock(a, 0.2 + 0.24 * R(), 0.0006); // a few across the face
    const strands = this.locks.length * 5;
    const {N} = Hair;
    this.p = new Float32Array(strands * N * 4 * 3);
    this.n = new Float32Array(strands * N * 4 * 3);
    const ix: number[] = [];
    for (let s = 0; s < strands; s++)
      for (let i = 0; i < N - 1; i++)
        for (let j = 0; j < 4; j++) {
          const a = (s * N + i) * 4;
          const [b, c, d] = [a + ((j + 1) % 4), a + 4 + j, a + 4 + ((j + 1) % 4)];
          ix.push(a + j, c, b, b, c, d);
        }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.n, 3));
    g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, std({color: '#1b1613', roughness: 0.34, side: THREE.DoubleSide}));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  /** `head` is where it grows; call it after the head has been placed. */
  fall(head: THREE.Object3D, t: number, sway: number) {
    const {N} = Hair;
    const inv = head.getWorldQuaternion(new THREE.Quaternion()).invert();
    const down = v(0, -1, 0).applyQuaternion(inv);
    const skull = [{c: v(0, 0.05, -0.01), r: v(0.073, 0.084, 0.095)}, {c: v(0, -0.018, 0.023), r: v(0.062, 0.096, 0.07)}];
    const at = Array.from({length: N}, () => v());
    const [T_, A, B, q, d] = [v(), v(), v(), v(), v()];
    let k = 0;
    for (const l of this.locks) {
      const step = l.long / (N - 1);
      at[0].copy(l.root);
      for (let i = 1; i < N; i++) {
        const u = i / (N - 1);
        d.copy(l.out).multiplyScalar(0.9 * Math.exp(-u * 9)).add(down);
        // the ends are never quite still
        d.x += sway * u * 0.5 * n1(t * 0.55 + l.seed, 3) + 0.24 * n1(u * 4 + l.seed, 5);
        d.z += sway * u * 0.5 * n1(t * 0.48 + l.seed, 7) + 0.24 * n1(u * 4 + l.seed, 9);
        at[i].copy(at[i - 1]).addScaledVector(d.normalize(), step);
        for (const e of skull) {
          q.copy(at[i]).sub(e.c).divide(e.r);
          const m = q.length();
          if (m < 1.04) at[i].copy(e.c).add(q.multiplyScalar(1.04 / m).multiply(e.r));
        }
      }
      for (const s of l.strands)
        for (let i = 0; i < N; i++) {
          const u = i / (N - 1);
          T_.subVectors(at[Math.min(i + 1, N - 1)], at[Math.max(i - 1, 0)]).normalize();
          A.set(0.31, 0.11, 0.94).addScaledVector(T_, -(0.31 * T_.x + 0.11 * T_.y + 0.94 * T_.z)).normalize();
          B.crossVectors(T_, A);
          const r = s.r * (1 - 0.9 * u ** 1.5);
          const gather = (1 - 0.85 * ss(0, 0.9, u)) * ss(-0.1, 0.25, u);
          for (let j = 0; j < 4; j++) {
            const [x, y] = [[1, 0], [0, 1], [-1, 0], [0, -1]][j];
            const o = k * 3;
            for (const [n, c] of [[0, 'x'], [1, 'y'], [2, 'z']] as const) {
              const w = A[c] * x + B[c] * y;
              this.n[o + n] = w;
              this.p[o + n] = at[i][c] + s.off[c] * gather + w * r;
            }
            k++;
          }
        }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
}

const wool = () => std({color: '#241f1b', roughness: 0.72, bumpMap: T.weave([26, 34]), bumpScale: 1.1, side: THREE.DoubleSide});

/** A wet rag round his neck. It hides where the sculpture ends. */
const rag = () => {
  const g = new THREE.CylinderGeometry(1, 1, 1, 180, 70, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = 0.5 - p.getY(i); // 0 at the top
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const ring = (q: number, seed: number) => n1(q * (1 + Math.sin(a)) + u * 1.6, seed) * 0.5 + n1(q * (1 + Math.cos(a)) - u * 1.3, seed + 1) * 0.5;
    const end = ss(0.55, 1, u);
    const r = lerp(0.058, 0.098, ss(0, 0.3, u)) * (1 - 0.45 * end) + 0.013 * Math.sin(u * 21 + a + 4 * ring(1.6, 41)) * (1 - end) + 0.016 * ring(5, 43) + 0.006 * ring(17, 45);
    const y = -0.128 + 0.012 * ring(3, 47) - 0.15 * u - 0.14 * end * Math.max(0, ring(6, 49) + 0.5 * ring(15, 51) + 0.25);
    p.setXYZ(i, Math.sin(a) * r, y, -0.02 - 0.11 * u * 0.3 + Math.cos(a) * r * 1.05);
  }
  g.computeVertexNormals();
  return mesh(g, wool(), new THREE.Group());
};

/** A long ragged coat that follows his back, then hangs from his hips. Redrawn for every pose. */
class Coat {
  readonly group = new THREE.Group();
  private static NX = 110;
  private static NY = 46;
  private geo = new THREE.BufferGeometry();
  private sleeves = [new Tube(120, 64), new Tube(120, 64)];

  constructor() {
    const {NX, NY} = Coat;
    const uv: number[] = [];
    const ix: number[] = [];
    for (let j = 0; j <= NY; j++)
      for (let i = 0; i <= NX; i++) {
        uv.push(i / NX, j / NY);
        const q = j * (NX + 1) + i;
        if (i < NX && j < NY) ix.push(q, q + NX + 1, q + 1, q + 1, q + NX + 1, q + NX + 2);
      }
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NX + 1) * (NY + 1) * 3), 3));
    this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.geo.setIndex(ix);
    const arm = wool();
    arm.color.multiplyScalar(0.45); // the hand should come out of the dark, not out of a sleeve
    mesh(this.geo, wool(), this.group).frustumCulled = false;
    for (const s of this.sleeves) mesh(s.geo, arm, this.group).frustumCulled = false;
  }

  /** `hem` is how far above the floor it ends. */
  drape(f: Figure, hem: number) {
    const {NX, NY} = Coat;
    const {top, mid, hip, up, S, E, H} = f.bones;
    const low = v(hip.x, hem, hip.z - 0.02);
    const neck = v(0, -0.2, -0.045).applyQuaternion(f.head.quaternion).add(f.head.position); // where the sculpted neck ends
    const spine = new THREE.CatmullRomCurve3([neck, top.clone().addScaledVector(up, 0.02), mix(top, mid, 0.5), mid, mix(mid, hip, 0.55).add(v(0, 0.03, -0.02)), v(hip.x, hip.y - 0.16, hip.z - 0.02), mix(hip, low, 0.5), low], false, 'centripetal');
    const bow = 1 - clamp(up.y); // 0 upright, 1 bent level
    const p = this.geo.attributes.position as THREE.BufferAttribute;
    const X = v(1, 0, 0);
    for (let j = 0; j <= NY; j++) {
      const k = j / NY;
      const c = spine.getPoint(k);
      const tan = spine.getTangent(k);
      const front = v().crossVectors(tan, X).normalize();
      const collar = 1 - ss(0, 0.075, k);
      const wide = lerp(lerp(0.064, 0.2, ss(0.05, 0.17, k)), 0.155, ss(0.2, 0.55, k)) + 0.13 * ss(0.5, 1, k) + 0.034 * collar;
      const deep = lerp(lerp(0.066, 0.105, ss(0.05, 0.25, k)), 0.12, ss(0.3, 0.6, k)) + 0.12 * ss(0.5, 1, k) + 0.03 * collar;
      const fold = 0.015 + 0.13 * ss(0.3, 1, k);
      for (let i = 0; i <= NX; i++) {
        const a = (i / NX) * 6.45 - 0.05; // a little more than once round, so that the front overlaps
        const [sn, cs] = [Math.sin(a), Math.cos(a)];
        const ring = (q: number, seed: number) => n1(q * (1 + sn) + k * 1.3, seed) * 0.5 + n1(q * (1 + cs) - k * 1.1, seed + 1) * 0.5;
        const r = 1 + fold * (1.1 * ring(4, 21) + 0.55 * Math.sin(a * 11 + 2 * ring(2, 23))) + 0.05 * ring(9, 25);
        const slack = bow * Math.max(0, cs) ** 1.5 * (0.1 + 0.05 * ring(5, 33)) * Math.exp(-(((k - 0.32) / 0.2) ** 2)); // the front falls away from his chest
        const torn = ss(0.9, 1, k) * (0.16 * Math.max(0, ring(13, 27)) + 0.07 * Math.max(0, ring(37, 29)));
        const lap = i < 5 ? 0.016 : 0;
        p.setXYZ(j * (NX + 1) + i, c.x + X.x * sn * wide * r, c.y + front.y * cs * (deep * r + lap) - slack + torn - collar * (0.035 * Math.max(0, ring(6, 35)) + 0.03 * Math.max(0, cs)), c.z + front.z * cs * (deep * r + lap));
      }
    }
    p.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.sleeves.forEach((s, i) => {
      const end = mix(E[i], H[i], 1.0);
      s.set(bend(S[i].clone().add(v(0, 0.012, 0)), E[i], end, 120), (u) => (u > 0.985 ? 0.03 : (0.066 - 0.022 * ss(0.1, 0.7, u) + 0.022 * ss(0.78, 0.97, u)) * (1 + 0.1 * n1(u * 15, 31 + i))));
      // wet folds, and a cuff that hangs in rags
      const {position: q, normal: n, uv} = s.geo.attributes;
      for (let j = 0; j < q.count; j++) {
        const [a, u] = [uv.getX(j) * 2 * Math.PI, uv.getY(j)];
        const ring = (w: number, along: number, seed: number) => n1(w * (1 + Math.sin(a)) + u * along, seed + i) * 0.5 + n1(w * (1 + Math.cos(a)) - u * along, seed + 9 + i) * 0.5;
        const crease = 1 - Math.abs(Math.sin(u * 30 + 1.3 * Math.sin(a) + 5 * ring(1.4, 5, 61)));
        const d = 0.016 * ring(1.8, 7, 63) + 0.011 * crease ** 3 + 0.006 * ring(6, 22, 65) + 0.02 * ss(0.84, 0.95, u) * ring(3.4, 3, 67);
        q.setXYZ(j, q.getX(j) + n.getX(j) * d, q.getY(j) + n.getY(j) * d, q.getZ(j) + n.getZ(j) * d);
      }
      q.needsUpdate = true;
      s.geo.computeVertexNormals();
    });
  }
}

// ---------------------------------------------------------------- what he carries

const bone = (long: number, r: number, mat: THREE.Material) => {
  const l = long / 2;
  const half: [number, number][] = [[0, l], [r * 1.1, l - r * 0.25], [r * 1.75, l - r * 1.1], [r * 1.6, l - r * 2], [r * 1.05, l - r * 3.4], [r * 0.82, l * 0.45], [r * 0.78, 0]];
  const shape = [...half, ...half.slice(0, -1).reverse().map(([a, b]): [number, number] => [a, -b])];
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(shape.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(44).map((p) => new THREE.Vector2(Math.max(1e-4, p.x), p.y)), 20);
  const p = g.attributes.position;
  // two knuckles at each end
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + 0.5 * ss(l * 0.7, l, Math.abs(p.getY(i)))), p.getY(i) - Math.sign(p.getY(i)) * 0.7 * r * Math.exp(-((p.getX(i) / (r * 0.7)) ** 2)) * ss(l * 0.8, l, Math.abs(p.getY(i))), p.getZ(i));
  g.computeVertexNormals();
  return mesh(g, mat, new THREE.Group());
};

/** His father. The origin is the neck of the sack, where the hand closes round it. */
const sack = (skin: THREE.Texture) => {
  const o = new THREE.Group();
  const cloth = std({color: '#97805a', roughness: 0.92, map: T.grime(5, 21, [2, 2]), bumpMap: T.weave([30, 26]), bumpScale: 2.4, side: THREE.DoubleSide});
  const g = new THREE.SphereGeometry(1, 160, 120);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(x, z);
    const ring = (q: number, seed: number, dy = 0) => n1(q * (1 + Math.sin(a)) + y * dy, seed) * 0.5 + n1(q * (1 + Math.cos(a)) - y * dy, seed + 1) * 0.5;
    const neck = ss(0.3, 0.96, y);
    const fat = (1 - 0.7 * neck) * (1.08 - 0.12 * y);
    const pleat = 0.11 * neck * Math.sin(a * 15 + 3 * ring(2, 2));
    const knob = 0.2 * (1 - neck) * Math.max(0, ring(3.4, 3, 3.1)) + 0.1 * (1 - neck) * Math.max(0, ring(7, 6, 6)); // bones press against it from inside
    const rad = fat * (1 + pleat + knob + 0.05 * ring(5, 8, 2));
    p.setXYZ(i, x * 0.19 * rad, Math.max(y * 0.25 - 0.245, -0.45) + 0.006 * ring(6, 9, 4), z * 0.165 * rad);
  }
  g.computeVertexNormals();
  mesh(g, cloth, o);
  const ruff = new THREE.CylinderGeometry(0.105, 0.05, 0.12, 120, 14, true);
  const q = ruff.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)];
    const a = Math.atan2(x, z);
    const open = ss(-0.06, 0.06, y);
    const k = 1 + 0.2 * Math.sin(a * 9 + Math.sin(a * 2) * 2) * (0.25 + open) + 0.07 * Math.sin(a * 23) * open;
    q.setXYZ(i, x * k, y + 0.026 * Math.sin(a * 3 + 1) * open + 0.012 * Math.sin(a * 13) * open, z * k);
  }
  ruff.computeVertexNormals();
  mesh(ruff, cloth, o, [0, 0.052, 0]);

  const ivory = fleshy(skin, '#dcc79c', {value: 1.15});
  const dry = std({color: '#8d7a55', roughness: 0.72, map: T.grime(7, 8, [1, 3]), bumpMap: T.grime(7, 8, [1, 3]), bumpScale: 1.6});
  // a hand that reached for the opening, and two long bones
  const dead = mesh(parts!.claw, ivory, o, [0.012, -0.015, 0.028]);
  dead.rotation.set(0.55, 0.5, -0.22);
  dead.scale.setScalar(0.92);
  for (const [l, r, x, y, z, rx, rz] of [[0.36, 0.0125, -0.03, 0.06, -0.02, -0.25, 0.42], [0.3, 0.011, 0.02, 0.045, -0.035, -0.5, -0.3]]) {
    const b = bone(l, r, dry);
    b.position.set(x, y, z);
    b.rotation.set(rx, 0, rz);
    o.add(b);
  }
  return o;
};

// ---------------------------------------------------------------- him

const PALE = new THREE.Color('#e9f2ff');

export interface Act {
  t: number;
  /** left hand, right hand */
  grip?: [Grip, Grip];
  /** What he looks at, in the world. */
  look?: V3;
  /** 0 two black holes, 1 two pale points in them */
  pupils?: number;
  sack?: {at: V3; yaw: number; tip?: number} | null;
  hem?: number;
  sway?: number;
  /** Darkens his skin, to keep him a shape in the dark. */
  shade?: number;
}

export class Silbon {
  readonly f = new Figure(BUILD);
  readonly sack: THREE.Group;
  private hair = new Hair();
  private coat = new Coat();
  private eyes: {ball: THREE.Group; dot: THREE.MeshBasicMaterial}[];
  private hands: Record<Grip, THREE.Mesh>[];
  private shade = {value: 1};

  constructor() {
    if (!parts) throw new Error('Load the sculpt first: loadSilbon()');
    const {f} = this;
    f.glasses.visible = f.crack.visible = f.hat.visible = false;
    const skin = cracked();
    const flesh = fleshy(skin, '#d6cfc2', this.shade);
    f.head.children[0].visible = false; // the egg every stick person has
    mesh(parts.head, flesh, f.head);
    f.head.add(rotten(), rag(), this.hair.mesh);
    const wet = new THREE.MeshStandardMaterial({color: '#060505', roughness: 0.1});
    const soft = T.tex(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, '#fff');
      r.addColorStop(0.45, '#fff');
      r.addColorStop(1, '#000');
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    });
    this.eyes = [-1, 1].map((k) => {
      const ball = new THREE.Group();
      ball.position.set(k * 0.031, 0.0148, 0.0705);
      mesh(new THREE.SphereGeometry(0.0126, 32, 24), wet, ball);
      const dot = new THREE.MeshBasicMaterial({map: soft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false});
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.0026, 24), dot);
      d.position.z = 0.0128;
      ball.add(d);
      f.head.add(ball);
      return {ball, dot};
    });
    this.hands = f.grips.map((g, i) => {
      for (const c of g.children) c.visible = false;
      const one = (k: Grip) => {
        const m = mesh(parts![k], flesh, g);
        m.scale.x = i ? 1 : -1; // sculpted once, as a right hand
        return m;
      };
      return {claw: one('claw'), fist: one('fist')};
    });
    this.sack = sack(skin);
    f.group.add(this.coat.group);
  }

  pose(p: Pose, o: Act) {
    const {f} = this;
    f.pose(p);
    this.shade.value = o.shade ?? 1;
    this.coat.drape(f, o.hem ?? 0.16);
    f.group.updateMatrixWorld(true);
    this.hair.fall(f.head, o.t, o.sway ?? 0.35);
    for (const {ball, dot} of this.eyes) {
      ball.lookAt(o.look ?? f.head.localToWorld(v(0, 0, 3)));
      dot.color.copy(PALE).multiplyScalar(3.2 * (o.pupils ?? 0));
    }
    this.hands.forEach((h, i) => {
      const g = o.grip?.[i] ?? 'claw';
      h.claw.visible = g === 'claw';
      h.fist.visible = g === 'fist';
    });
    this.sack.visible = Boolean(o.sack);
    if (o.sack) {
      this.sack.position.copy(o.sack.at);
      this.sack.rotation.set(0, o.sack.yaw, o.sack.tip ?? 0);
    }
  }
}

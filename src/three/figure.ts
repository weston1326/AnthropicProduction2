import * as THREE from 'three';
import {clamp, lerp, v, V3} from './util';

// The stick people: tapered clay tubes for limbs, a carved head with hollow sockets and glowing pupils.

/** A tapered round tube through a list of points, rebuilt in place each frame. */
export class Tube {
  readonly geo = new THREE.BufferGeometry();
  private p: Float32Array;
  private n: Float32Array;
  constructor(readonly rings: number, private sides: number, private cap = 4) {
    const R = rings + cap * 2;
    const W = sides + 1;
    this.p = new Float32Array(R * W * 3);
    this.n = new Float32Array(R * W * 3);
    const uv = new Float32Array(R * W * 2);
    const ix: number[] = [];
    for (let i = 0; i < R; i++)
      for (let j = 0; j < W; j++) {
        uv[(i * W + j) * 2] = j / sides;
        uv[(i * W + j) * 2 + 1] = i / R;
        if (i < R - 1 && j < sides) {
          const a = i * W + j;
          ix.push(a, a + 1, a + W, a + 1, a + W + 1, a + W);
        }
      }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(this.n, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.geo.setIndex(ix);
    this.geo.boundingSphere = new THREE.Sphere(v(), 1e4);
  }

  set(pts: V3[], rad: (t: number) => number) {
    const {rings, sides, cap, p, n} = this;
    const W = sides + 1;
    const T = v();
    const N = v();
    const B = v();
    const prev = v();
    let row = 0;
    const put = (c: V3, r: number, along: number, out: number) => {
      for (let j = 0; j < W; j++) {
        const a = (j / sides) * Math.PI * 2;
        const x = Math.cos(a);
        const y = Math.sin(a);
        const k = (row * W + j) * 3;
        const dx = N.x * x + B.x * y;
        const dy = N.y * x + B.y * y;
        const dz = N.z * x + B.z * y;
        p[k] = c.x + dx * r;
        p[k + 1] = c.y + dy * r;
        p[k + 2] = c.z + dz * r;
        n[k] = dx * out + T.x * along;
        n[k + 1] = dy * out + T.y * along;
        n[k + 2] = dz * out + T.z * along;
      }
      row++;
    };
    const tan = (i: number) => T.subVectors(pts[Math.min(i + 1, rings - 1)], pts[Math.max(i - 1, 0)]).normalize();
    tan(0);
    N.set(Math.abs(T.y) < 0.9 ? 0 : 1, Math.abs(T.y) < 0.9 ? 1 : 0, 0);
    N.addScaledVector(T, -N.dot(T)).normalize();
    B.crossVectors(T, N);
    const c = v();
    const r0 = rad(0);
    for (let k = 0; k < cap; k++) {
      const f = ((k + 0.001) / cap) * Math.PI * 0.5;
      put(c.copy(pts[0]).addScaledVector(T, -r0 * Math.cos(f)), r0 * Math.sin(f), -Math.cos(f), Math.sin(f));
    }
    for (let i = 0; i < rings; i++) {
      prev.copy(T);
      tan(i);
      N.addScaledVector(T, -N.dot(T)).normalize();
      B.crossVectors(T, N);
      put(pts[i], rad(i / (rings - 1)), 0, 1);
    }
    const r1 = rad(1);
    for (let k = cap - 1; k >= 0; k--) {
      const f = ((k + 0.001) / cap) * Math.PI * 0.5;
      put(c.copy(pts[rings - 1]).addScaledVector(T, r1 * Math.cos(f)), r1 * Math.sin(f), Math.cos(f), Math.sin(f));
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
  }
}

/** Points along a-b-c with the corner at b rounded off. */
export const bend = (a: V3, b: V3, c: V3, n: number, k = 0.34) => {
  const p = b.clone().lerp(a, k);
  const q = b.clone().lerp(c, k);
  const out: V3[] = [];
  const m = Math.round(n * 0.3);
  for (let i = 0; i < m; i++) out.push(a.clone().lerp(p, i / m));
  const mid = n - 2 * m;
  for (let i = 0; i < mid; i++) {
    const t = i / (mid - 1);
    out.push(p.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(q, t * t));
  }
  for (let i = 1; i <= m; i++) out.push(q.clone().lerp(c, i / m));
  return out;
};

/** Two-bone reach: returns the middle joint and the (possibly shortened) end. */
export const reach = (a: V3, target: V3, l1: number, l2: number, pole: V3): [V3, V3] => {
  const d = target.clone().sub(a);
  const L = clamp(d.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999);
  d.normalize();
  const end = a.clone().addScaledVector(d, L);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const side = pole.clone().addScaledVector(d, -pole.dot(d));
  if (side.lengthSq() < 1e-8) side.set(0.01, 0, 1);
  return [a.clone().addScaledVector(d, x).addScaledVector(side.normalize(), h), end];
};

export interface Eyes {
  x: number; // gaze, -1..1
  y: number;
  open: number; // 0 shut, 1 open
  size: number; // pupil size
  tall: number; // pupil height / width
  happy: number;
  tilt: number; // angry lid slope
  cut: number; // lid height, 1 = off
  glow: number;
}
export const EYES: Eyes = {x: 0, y: 0, open: 1, size: 0.34, tall: 1, happy: 0, tilt: 0, cut: 1.5, glow: 1};

const EYE_FN = /* glsl */ `
uniform vec4 uEyeA; uniform vec4 uEyeB; uniform vec4 uEyeC; uniform vec4 uEyeD;
vec3 eyeCoord(vec3 d){ vec3 m = vec3(abs(d.x), d.y, d.z); vec3 e = normalize(vec3(uEyeC.y, uEyeC.z, 1.0));
  vec3 t = normalize(vec3(e.z, 0.0, -e.x)); vec3 b = cross(e, t); float w = dot(m, e); return vec3(dot(m,t), dot(m,b), w)/max(w, 0.05); }
float sock(vec3 q, float w){ if (w < 0.2) return 9.0; float R = uEyeC.x; float op = clamp(uEyeB.x, 0.0, 1.4); float sh = 1.0 - min(op, 1.0);
  float y = q.y + sh*(0.30*R - 0.42*q.x*q.x/R); return length(vec2(q.x/(R*(1.0-0.2*sh)), y/(R*max(op, 0.075)))); }
`;

/** Pale clay that carves its own eye sockets. */
const faceMaterial = (color: THREE.ColorRepresentation, u: Record<string, THREE.IUniform>) => {
  const m = new THREE.MeshStandardMaterial({color, roughness: 0.62});
  m.userData.carved = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${EYE_FN}
varying vec3 vObj; varying vec3 vEyeV;
vec3 carve(vec3 d){ vec3 q = eyeCoord(d); float w = dot(vec3(abs(d.x),d.yz), normalize(vec3(uEyeC.y,uEyeC.z,1.0))); float l = sock(q, w);
  float op1 = min(uEyeB.x,1.0); float k = (1.0 - smoothstep(0.35, 1.08, l))*uEyeD.x*op1; float rim = exp(-pow((l-1.22)/0.16, 2.0))*0.014*op1; return d*(1.0 - k + rim); }`)
      .replace('#include <beginnormal_vertex>', `
vec3 dir0 = normalize(position); vec3 tu = normalize(abs(dir0.y) < 0.9 ? cross(vec3(0,1,0), dir0) : cross(vec3(1,0,0), dir0)); vec3 tv = cross(dir0, tu);
vec3 c0 = carve(dir0); vec3 cu = carve(normalize(dir0 + tu*0.012)); vec3 cv = carve(normalize(dir0 + tv*0.012));
vec3 objectNormal = normalize(cross(cu - c0, cv - c0)); if (dot(objectNormal, dir0) < 0.0) objectNormal = -objectNormal;`)
      .replace('#include <begin_vertex>', `vec3 transformed = c0; vObj = dir0;
vEyeV = (inverse(modelMatrix)*vec4(cameraPosition, 1.0)).xyz - c0;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${EYE_FN}
varying vec3 vObj; varying vec3 vEyeV; uniform vec3 uRim;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 D = normalize(vObj); float eSide = D.x < 0.0 ? -1.0 : 1.0; vec3 eAxis = normalize(vec3(uEyeC.y, uEyeC.z, 1.0)); vec3 Q = eyeCoord(D);
float eW = dot(vec3(abs(D.x), D.yz), eAxis); float eL = sock(Q, eW); float eAA = clamp(fwidth(eL), 0.004, 0.2);
float eIn = 1.0 - smoothstep(1.0 - eAA*1.5 - 0.03, 1.0 + eAA*0.5, eL);
diffuseColor.rgb *= mix(1.0, 0.42, (1.0 - smoothstep(0.98, 1.34, eL)));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004), eIn);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(roughness, 0.46, eIn);`)
      .replace('#include <emissivemap_fragment>', `
{ vec3 vv = normalize(vEyeV); vec3 et = normalize(vec3(eAxis.z, 0.0, -eAxis.x)); vec3 eb = cross(eAxis, et); vec3 mv = vec3(vv.x*eSide, vv.yz);
  vec2 par = vec2(dot(mv, et), dot(mv, eb))/max(dot(mv, eAxis), 0.35); float R = uEyeC.x;
  vec2 g = vec2(uEyeA.x*eSide, uEyeA.y)*0.42; vec2 p = (Q.xy - par*0.10)/R - g; vec2 rr = vec2(uEyeA.z, uEyeA.w);
  float dd = length(p/rr); float aa = clamp(fwidth(dd), 0.01, 0.6); float core = 1.0 - smoothstep(0.9 - aa, 1.0 + aa*0.4, dd);
  float halo = exp(-dd*dd*0.35)*0.10;
  core *= smoothstep(-0.03, 0.03, uEyeB.w*0.5 - (p.y - p.x*uEyeB.z));
  vec2 h = p - vec2(0.0, -0.26); float ring = abs(length(h) - 0.50); float ra = clamp(fwidth(ring), 0.004, 0.2);
  float arc = (1.0 - smoothstep(0.105 - ra, 0.115 + ra, ring))*smoothstep(0.02, 0.10, h.y - 0.06);
  core = mix(core, arc, uEyeB.y); halo = mix(halo, exp(-ring*ring*26.0)*0.10*smoothstep(-0.2, 0.4, h.y), uEyeB.y);
  totalEmissiveRadiance += vec3(0.93, 0.97, 1.0)*(core*4.6 + halo)*eIn*smoothstep(0.12, 0.4, uEyeB.x)*uEyeC.w; }
totalEmissiveRadiance += uRim*pow(1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 3.2)*(1.0 - eIn);`);
  };
  return m;
};

export const limbMaterial = (color: THREE.ColorRepresentation, uRim: THREE.IUniform) => {
  const m = new THREE.MeshStandardMaterial({color, roughness: 0.62});
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = uRim;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uRim*pow(1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 3.2);');
  };
  return m;
};

export interface Build {
  color: THREE.ColorRepresentation;
  head: [number, number, number];
  neck: number;
  torso: number;
  hip: number;
  thigh: number;
  shin: number;
  upper: number;
  fore: number;
  hand: number;
  finger: number;
  shoulder: number;
  r: number;
  eye: [number, number, number]; // socket radius, spacing, height
}

export const KID: Build = {color: '#e9e6df', head: [0.172, 0.178, 0.168], neck: 0.035, torso: 0.34, hip: 0.6, thigh: 0.3, shin: 0.3, upper: 0.2, fore: 0.19, hand: 0.075, finger: 0.9, shoulder: 0.07, r: 0.0255, eye: [0.32, 0.41, 0.02]};
export const DAD: Build = {color: '#e4e0d8', head: [0.158, 0.176, 0.16], neck: 0.07, torso: 0.52, hip: 0.98, thigh: 0.49, shin: 0.49, upper: 0.33, fore: 0.31, hand: 0.1, finger: 1, shoulder: 0.1, r: 0.031, eye: [0.28, 0.38, 0.06]};
export const UNKNOWN: Build = {color: '#77747a', head: [0.134, 0.214, 0.15], neck: 0.17, torso: 0.68, hip: 1.42, thigh: 0.72, shin: 0.72, upper: 0.6, fore: 0.64, hand: 0.12, finger: 2.3, shoulder: 0.12, r: 0.027, eye: [0.34, 0.4, 0.05]};

type P3 = [number, number, number];
export interface Hand {
  /** target in figure space, or in the world when `world` is set */
  to: P3;
  world?: boolean;
  /** which way the elbow points */
  pole?: P3;
  /** finger direction and palm normal; default follows the forearm */
  dir?: P3;
  palm?: P3;
  curl?: number | number[];
  spread?: number;
}
export interface Pose {
  at: P3;
  yaw: number;
  quat?: THREE.Quaternion;
  hip?: P3;
  lean?: number;
  side?: number;
  curve?: number;
  head?: P3; // yaw, pitch (+ = down), roll
  L?: Hand;
  R?: Hand;
  foot?: [P3, P3];
  knee?: P3;
  eyes?: Partial<Eyes>;
}

export class Figure {
  readonly group = new THREE.Group();
  readonly head = new THREE.Group();
  readonly rim: THREE.IUniform<THREE.Color> = {value: new THREE.Color(0, 0, 0)};
  readonly skin: THREE.MeshStandardMaterial;
  readonly glasses = new THREE.Group();
  /** A crack across one lens, and a screen's reflection on both (black = none). */
  readonly crack = new THREE.Group();
  readonly glint = new THREE.MeshBasicMaterial({color: '#000', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false});
  readonly hat = new THREE.Group();
  /** Where the joints ended up in the last pose, in figure space, so that clothes can follow. Pairs are left, right. */
  readonly bones = {hip: v(), mid: v(), top: v(), up: v(), S: [v(), v()], E: [v(), v()], H: [v(), v()], K: [v(), v()], F: [v(), v()]};
  private skull: THREE.Mesh;
  private face: THREE.MeshStandardMaterial;
  private torso = new Tube(26, 20);
  private neck = new Tube(8, 14);
  private arm = [new Tube(26, 14), new Tube(26, 14)];
  private leg = [new Tube(28, 14), new Tube(28, 14)];
  readonly feet: THREE.Mesh[] = [];
  private hands: {g: THREE.Group; f: Tube[]; key: string}[] = [];
  private root = 0; // how far a straight finger runs on into the palm
  private u = {
    uEyeA: {value: new THREE.Vector4()},
    uEyeB: {value: new THREE.Vector4()},
    uEyeC: {value: new THREE.Vector4()},
    uEyeD: {value: new THREE.Vector4(0.2, 0, 0, 0)},
  };

  /** `detail` below 1 saves work on people in the background. */
  constructor(readonly b: Build, detail = 1) {
    this.skin = limbMaterial(b.color, this.rim);
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = this.group) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      parent.add(m);
      return m;
    };
    [this.torso, this.neck, ...this.arm, ...this.leg].forEach((t) => add(t.geo, this.skin));
    this.face = faceMaterial(b.color, {...this.u, uRim: this.rim});
    this.skull = add(new THREE.SphereGeometry(1, Math.round(160 * detail), Math.round(112 * detail)), this.face, this.head);
    this.skull.scale.set(...b.head);
    this.group.add(this.head);
    for (let i = 0; i < 2; i++) {
      const foot = add(new THREE.SphereGeometry(1, 20, 14), this.skin);
      foot.scale.set(b.r * 1.35, b.r * 1.0, b.r * 2.9);
      this.feet.push(foot);
      const g = new THREE.Group();
      const palm = add(new THREE.SphereGeometry(1, 18, 14), this.skin, g);
      palm.scale.set(b.hand * 0.42, b.hand * 0.52, b.hand * 0.24);
      palm.position.y = b.hand * 0.42;
      const f = Array.from({length: 5}, () => new Tube(9, 8));
      f.forEach((t) => add(t.geo, this.skin, g));
      this.hands.push({g, f, key: ''});
      this.group.add(g);
    }
    this.makeProps(add);
  }

  private makeProps(add: (g: THREE.BufferGeometry, m: THREE.Material, p?: THREE.Object3D) => THREE.Mesh) {
    const [hx, hy, hz] = this.b.head;
    const wire = new THREE.MeshStandardMaterial({color: '#17130f', roughness: 0.28, metalness: 0.7});
    for (const s of [-1, 1]) {
      const ring = add(new THREE.TorusGeometry(hx * 0.43, 0.0084, 10, 44), wire, this.glasses);
      ring.position.set(s * hx * 0.45, hy * 0.06, hz * 1.03);
      ring.rotation.y = s * 0.3;
      const arm = add(new THREE.CylinderGeometry(0.0045, 0.0045, hz * 1.15, 6), wire, this.glasses);
      arm.position.set(s * hx * 0.98, hy * 0.1, hz * 0.42);
      arm.rotation.set(Math.PI / 2, 0, -s * 0.16);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(hx * 0.41, 28), new THREE.MeshStandardMaterial({color: '#9fc0ff', transparent: true, opacity: 0.1, roughness: 0.02, metalness: 0.3, depthWrite: false}));
      lens.position.copy(ring.position);
      lens.rotation.copy(ring.rotation);
      this.glasses.add(lens);
      const shine = new THREE.Mesh(new THREE.PlaneGeometry(hx * 0.17, hx * 0.34), this.glint);
      shine.position.set(hx * 0.12, hx * 0.1, 0.003);
      shine.rotation.z = -0.14;
      lens.add(shine);
      if (s < 0) lens.add(this.crack);
    }
    const chip = new THREE.MeshStandardMaterial({color: '#e8f0fa', roughness: 0.2, emissive: '#5d7ea8', emissiveIntensity: 0.5});
    for (const [x0, y0, x1, y1] of [[0.02, 0.05, 0.36, 0.2], [0.02, 0.05, -0.1, 0.38], [0.02, 0.05, -0.38, 0.06], [0.02, 0.05, -0.14, -0.36], [0.02, 0.05, 0.24, -0.3], [0.2, 0.13, 0.13, 0.36], [-0.06, -0.15, 0.13, -0.13]]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0) * hx, 0.0013, 0.0005), chip);
      c.position.set(((x0 + x1) / 2) * hx, ((y0 + y1) / 2) * hx, 0.002);
      c.rotation.z = Math.atan2(y1 - y0, x1 - x0);
      this.crack.add(c);
    }
    const bridge = add(new THREE.TorusGeometry(hx * 0.1, 0.006, 8, 14, Math.PI), wire, this.glasses);
    bridge.position.set(0, hy * 0.08, hz * 1.12);
    this.head.add(this.glasses);

    const red = new THREE.MeshStandardMaterial({color: '#a8191c', roughness: 0.95});
    const fur = new THREE.MeshStandardMaterial({color: '#f4efe6', roughness: 1});
    const cone = new Tube(18, 20);
    cone.set(bend(v(0, hy * 0.5, -0.01), v(0.01, hy * 1.75, -0.02), v(hx * 1.0, hy * 1.75, 0.03), 18, 0.45), (t) => lerp(hx * 0.93, 0.02, Math.pow(t, 0.85)));
    add(cone.geo, red, this.hat);
    const brim = add(new THREE.TorusGeometry(hx * 0.93, 0.03, 12, 40), fur, this.hat);
    brim.rotation.x = Math.PI / 2;
    brim.position.set(0, hy * 0.52, -0.01);
    const pom = add(new THREE.SphereGeometry(0.036, 16, 12), fur, this.hat);
    pom.position.set(hx * 1.1, hy * 1.74, 0.03);
    this.hat.rotation.x = -0.12;
    this.head.add(this.hat);
  }

  /** Darkens the clay so a backlit figure reads as a clean silhouette. */
  shade(k: number) {
    for (const m of [this.skin, this.face]) m.color.set(this.b.color).multiplyScalar(k);
  }

  /** `eyes` left out keeps the default calm look. */
  pose(p: Pose) {
    const {b, group} = this;
    group.visible = true;
    group.position.set(...p.at);
    if (p.quat) group.quaternion.copy(p.quat);
    else group.rotation.set(0, p.yaw, 0);
    group.updateMatrixWorld(true);
    const inv = group.matrixWorld.clone().invert();
    const hip = v(...(p.hip ?? [0, b.hip, 0]));
    const lean = p.lean ?? 0;
    const side = p.side ?? 0;
    const tilt = (l: number, k: number) => v(Math.sin(side) * l, Math.cos(lean * k) * Math.cos(side) * l, Math.sin(lean * k) * l);
    const mid = hip.clone().add(tilt(b.torso * 0.5, 1 - (p.curve ?? 0.25)));
    const top = mid.clone().add(tilt(b.torso * 0.5, 1 + (p.curve ?? 0.25)));
    const up = top.clone().sub(mid).normalize();
    const {bones} = this;
    bones.hip.copy(hip);
    bones.mid.copy(mid);
    bones.top.copy(top);
    bones.up.copy(up);
    this.torso.set(bend(hip.clone().addScaledVector(up, -b.r * 0.2), mid, top, 26, 0.9), (t) => b.r * (1.42 + 0.22 * Math.sin(t * Math.PI) + 0.42 * Math.exp(-Math.pow((t - 0.78) / 0.22, 2)) - 0.98 * Math.pow(t, 7)));

    const [hy, hp, hr] = p.head ?? [0, 0, 0];
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(hp, hy, hr, 'YXZ'));
    const neckEnd = top.clone().addScaledVector(up, b.neck);
    const hc = neckEnd.clone().add(v(0, b.head[1] * 0.9, b.head[2] * 0.1).applyQuaternion(q));
    this.neck.set(bend(top.clone().addScaledVector(up, -b.r * 1.5), neckEnd, hc.clone().lerp(neckEnd, 0.35), 8, 0.5), () => b.r * 0.92);
    this.head.position.copy(hc);
    this.head.quaternion.copy(q);

    const sh = top.clone().addScaledVector(up, -b.r * 1.1);
    [p.L, p.R].forEach((h, i) => {
      const s = i ? -1 : 1;
      const S = sh.clone().add(v(s * b.shoulder * 0.45, 0, 0));
      const spec = h ?? {to: [s * (b.shoulder + 0.09), sh.y - (b.upper + b.fore) * 0.95, 0.04]};
      const to = v(...spec.to);
      if (spec.world) to.applyMatrix4(inv);
      const pole = spec.pole ? v(...spec.pole) : v(s * 0.7, -0.4, -0.8);
      const [E, H] = reach(S, to, b.upper, b.fore, pole);
      bones.S[i].copy(S);
      bones.E[i].copy(E);
      bones.H[i].copy(H);
      this.arm[i].set(bend(S, E, H, 26), (t) => b.r * (1.0 - 0.24 * t));
      const fd = H.clone().sub(E).normalize();
      const dir = spec.dir ? v(...spec.dir).normalize() : fd;
      const palm = spec.palm ? v(...spec.palm) : v(-s, 0, 0.2);
      if (spec.world) {
        const m3 = new THREE.Matrix3().setFromMatrix4(inv);
        if (spec.dir) dir.applyMatrix3(m3).normalize();
        if (spec.palm) palm.applyMatrix3(m3);
      }
      palm.addScaledVector(dir, -palm.dot(dir)).normalize();
      const X = v().crossVectors(dir, palm);
      const hand = this.hands[i];
      hand.g.position.copy(H);
      hand.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, dir, palm));
      this.fingers(i, spec.curl ?? 0.35, spec.spread ?? 0.12);
    });

    const feet = p.foot ?? [[0.075, 0, 0.03], [-0.075, 0, 0.0]];
    feet.forEach((f, i) => {
      const s = i ? -1 : 1;
      const A = v(f[0], f[1] + b.r * 1.0, f[2]);
      const [K, F] = reach(hip.clone().add(v(s * b.r * 0.8, 0, 0)), A, b.thigh, b.shin, v(...(p.knee ?? [s * 0.12, 0, 1])));
      bones.K[i].copy(K);
      bones.F[i].copy(F);
      this.leg[i].set(bend(hip.clone().add(v(s * b.r * 0.8, 0, 0)), K, F, 28), (t) => b.r * (1.16 - 0.32 * t));
      this.feet[i].position.set(F.x, F.y, F.z + b.r * 1.5);
    });

    const e = {...EYES, ...p.eyes};
    this.u.uEyeA.value.set(e.x, e.y, e.size, e.size * e.tall);
    this.u.uEyeB.value.set(e.open, e.happy, e.tilt, e.cut);
    this.u.uEyeC.value.set(...b.eye, e.glow);
  }

  /** Hand space: fingers along +y, palm faces +z, thumb toward the body side. */
  private fingers(i: number, curl: number | number[], spread: number) {
    const h = this.hands[i];
    const key = `${curl}|${spread}`;
    if (h.key === key) return;
    h.key = key;
    const {hand: L, finger: F, r} = this.b;
    const s = i ? 1 : -1; // thumb side
    const len = [0.62, 0.72, 0.68, 0.54];
    for (let k = 0; k < 5; k++) {
      const c = Array.isArray(curl) ? curl[k] : curl;
      const thumb = k === 0;
      const base = thumb ? v(s * L * 0.3, L * 0.25, L * 0.06) : v(s * L * (0.32 - 0.215 * (k - 1)), L * 0.78, 0);
      const l = L * (thumb ? 0.52 : len[k - 1]) * F;
      const a = thumb ? 0.95 - Math.max(0, c - 1) * 2.6 : spread * (1.5 - (k - 1)) * 1.2; // past 1 the thumb folds across the palm
      const d = (ang: number) => (thumb ? v(s * Math.sin(a) * Math.cos(ang * 0.5), Math.cos(a), Math.sin(ang * 0.9)) : v(s * Math.sin(a) * Math.cos(ang), Math.cos(a) * Math.cos(ang), Math.sin(ang))).normalize();
      const root = thumb ? 0 : this.root * Math.max(0, 1 - c * 4);
      const A = base.clone().addScaledVector(d(c * 0.9), -L * root);
      const B = base.clone().addScaledVector(d(c * 0.9), l * 0.5);
      const C = B.clone().addScaledVector(d(c * 2.0), l * 0.5);
      const rr = Math.min(r * 0.36, L * 0.13) * (thumb ? 1.15 : 1);
      h.f[k].set(bend(A, B, C, h.f[k].rings, 0.5), (t) => rr * (1.05 - (F > 1.5 ? 0.6 : 0.2) * t) * (1 - 1.3 * root * Math.max(0, 1 - t * 5.3)));
    }
  }

  /** A smoother skull, rounder fingers and a fuller palm, for close-ups. */
  refine() {
    this.skull.geometry = new THREE.SphereGeometry(1, 320, 224);
    const palm = new THREE.SphereGeometry(1, 40, 30);
    const {position: p, normal: n} = palm.attributes;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const e = y > 0 ? 3.2 : 2; // square where the fingers start, round at the wrist
      const flat = Math.pow(Math.abs(x), e) + Math.pow(Math.abs(y), e);
      const k = 1 / Math.sqrt(Math.pow(flat, 2 / e) + z * z);
      p.setXYZ(i, x * k, y * k, z * k);
      const g = Math.pow(Math.max(flat * Math.pow(k, e), 1e-9), 2 / e - 1);
      const out = v(g * Math.sign(x) * Math.pow(Math.abs(x * k), e - 1), g * Math.sign(y) * Math.pow(Math.abs(y * k), e - 1), z * k).normalize();
      n.setXYZ(i, out.x, out.y, out.z);
    }
    this.arm.forEach((t, i) => {
      const m = this.group.children.find((o) => (o as THREE.Mesh).geometry === t.geo) as THREE.Mesh;
      m.geometry = (this.arm[i] = new Tube(26, 32)).geo;
    });
    this.root = 0.4;
    for (const h of this.hands) {
      h.key = '';
      const [first, ...rest] = h.g.children as THREE.Mesh[];
      first.geometry = palm;
      rest.forEach((m, k) => (m.geometry = (h.f[k] = new Tube(17, 28, 8)).geo));
    }
  }

  /** The two hands, left first: fingers along +y, palm toward +z. */
  get grips() {
    return this.hands.map((h) => h.g);
  }

  headWorld() {
    return this.head.getWorldPosition(v());
  }
}

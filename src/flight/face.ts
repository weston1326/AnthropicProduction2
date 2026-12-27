import * as THREE from 'three';
import type {Build, Eyes, Figure} from '../three/figure';
import {mesh, std} from '../three/room';
import * as T from '../three/textures';
import {clamp, lerp, n1, rng, ss, v, V3} from '../three/util';

// Her face. Everyone else on board is a clay stickman. She is nearly a person: skin, wet eyes, and no mouth.
// Places on the face are angles: `a` round the head (0 in front, + is her left), `b` up and down (0 at eye height).

const G = (x: number, w: number) => Math.exp(-(x * x) / (w * w));
/** Smooth line through (position, value) points. */
export const keys = (...k: [number, number][]) => (t: number) => {
  let i = 0;
  while (i < k.length - 2 && t > k[i + 1][0]) i++;
  return lerp(k[i][1], k[i + 1][1], ss(k[i][0], k[i + 1][0], t));
};

const nose = keys([-0.43, 0], [-0.345, 0.034], [-0.285, 0.098], [-0.215, 0.146], [-0.15, 0.124], [-0.04, 0.076], [0.08, 0.044], [0.3, 0.012], [0.5, 0]);
const noseWidth = keys([-0.33, 0.11], [-0.24, 0.1], [-0.12, 0.072], [0.06, 0.066], [0.24, 0.12]);
/** Where her skin is in the direction (a, b), in metres from the middle of the head. `lift` is a share of the radius. */
export const skinAt = ([hx, hy, hz]: Build['head'], a: number, b: number, lift = 0): V3 => {
  const m = Math.abs(a);
  let r = 1 + lift;
  r += 0.05 * G(b - 0.29, 0.1) * G(m - 0.36, 0.3); // brow
  r -= 0.145 * G(m - 0.41, 0.2) * G(b - 0.055, 0.15); // the eyes sit deep
  r += 0.04 * G(m - 0.68, 0.19) * G(b + 0.1, 0.12); // cheekbones
  r -= 0.075 * G(m - 0.66, 0.2) * G(b + 0.46, 0.2); // and nothing under them
  r -= 0.045 * G(m - 1.08, 0.22) * G(b - 0.3, 0.26); // temples
  r += 0.03 * G(m, 0.32) * G(b + 0.58, 0.17); // skin where lips would be
  r -= 0.02 * G(m, 0.3) * G(b + 0.82, 0.08);
  r += 0.05 * G(m, 0.26) * G(b + 1.02, 0.17); // chin
  r += 0.03 * G(m - 1.02, 0.24) * G(b + 0.62, 0.17); // corner of the jaw
  const w = noseWidth(b);
  r += nose(b) * (0.65 * G(a, w) + 0.35 * Math.exp(-Math.pow(a / w, 4)));
  r += 0.036 * G(m - 0.1, 0.042) * G(b + 0.275, 0.05); // nostrils
  const jaw = 1 - 0.33 * ss(-0.05, -1.2, b);
  const c = Math.cos(b);
  return v(Math.sin(a) * c * hx * r * jaw, Math.sin(b) * hy * r, Math.cos(a) * c * hz * r * lerp(1, 0.93, ss(-0.4, -1.2, b)));
};

/** A sheet of skin over a patch of (a, b), with smooth normals. `at` turns a point of the unit square into angles. */
export const sheet = (nx: number, ny: number, at: (x: number, y: number) => V3) => {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const ix: number[] = [];
  const e = 0.0012;
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const [x, y] = [i / nx, j / ny];
      const p = at(x, y);
      const n = at(x + e, y).sub(at(x - e, y)).cross(at(x, y + e).sub(at(x, y - e)));
      if (n.lengthSq() < 1e-16) n.copy(p);
      n.normalize();
      if (n.dot(p) < 0) n.negate();
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      uv.push(x, y);
      if (i < nx && j < ny) {
        const k = j * (nx + 1) + i;
        ix.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  return g;
};

// the mesh and its picture spend most of their detail on the front of the face
const around = (x: number) => Math.PI * (0.42 * (2 * x - 1) + 0.58 * Math.pow(2 * x - 1, 3));
const upright = (y: number) => (Math.PI / 2) * (0.62 * (2 * y - 1) + 0.38 * Math.pow(2 * y - 1, 3));
const undo = (f: (x: number) => number) => (want: number) => {
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < want) lo = mid;
    else hi = mid;
  }
  return lo;
};
const across = undo(around);
const height = undo(upright);

/** Where her hair starts, for an angle round the head. */
export const hairline = keys([0, 0.64], [0.16, 0.7], [0.5, 0.66], [0.85, 0.44], [1.1, 0.2], [1.32, -0.06], [1.7, -0.3], [2.25, -0.86], [3.15, -1.0]);

/** Skin, painted by hand. */
const complexion = () =>
  T.tex(4096, 2048, (g, w, h) => {
    const at = (a: number, b: number): [number, number] => [across(a) * w, (1 - height(b)) * h];
    const R = rng(21);
    g.fillStyle = '#d0d3da';
    g.fillRect(0, 0, w, h);
    const dab = (a: number, b: number, r: number, c: string, k: number, squash = 1) => {
      const [x, y] = at(a, b);
      g.save();
      g.translate(x, y);
      g.scale(1, squash);
      const f = g.createRadialGradient(0, 0, 0, 0, 0, r);
      f.addColorStop(0, `rgba(${c},${k})`);
      f.addColorStop(0.55, `rgba(${c},${k * 0.45})`);
      f.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = f;
      g.fillRect(-r, -r, r * 2, r * 2);
      g.restore();
    };
    for (let i = 0; i < 1500; i++) dab(lerp(-1.6, 1.6, R()), lerp(-1.3, 1.2, R()), 14 + 90 * R(), ['190,150,156', '232,232,234', '136,148,182', '188,186,184'][Math.floor(R() * 4)], 0.05 + 0.06 * R());
    for (const s of [-1, 1]) {
      dab(s * 0.7, -0.16, 300, '198,92,98', 0.27, 0.85); // rouge, too round
      for (const [a, b, r, k] of [[0.41, -0.02, 270, 0.5], [0.3, -0.05, 160, 0.36], [0.42, 0.16, 240, 0.34]]) dab(s * a, b, r, '104,62,84', k, 0.6);
      dab(s * 0.062, -0.335, 34, '20,4,6', 0.85, 0.5);
      dab(s * 0.062, -0.33, 20, '6,1,2', 0.9, 0.55);
      dab(s * 0.14, -0.3, 50, '150,74,74', 0.3);
    }
    dab(0, -0.24, 100, '206,120,118', 0.2);
    // veins, where the skin is thinnest
    g.lineCap = 'round';
    const vein = (a: number, b: number, dir: number, len: number, wide: number, depth: number) => {
      let [x, y] = at(a, b);
      let d = dir;
      for (let i = 0; i < len; i++) {
        const k = 1 - i / len;
        const [x0, y0] = [x, y];
        d += (R() - 0.5) * 0.7;
        x += Math.cos(d) * 9;
        y += Math.sin(d) * 9;
        for (const [w1, a1] of [[3.2, 0.045], [2, 0.055], [1.1, 0.06]]) {
          g.strokeStyle = `rgba(74,92,158,${a1 * (0.35 + 0.65 * k)})`;
          g.lineWidth = w1 * (1 + wide * k);
          g.beginPath();
          g.moveTo(x0, y0);
          g.lineTo(x, y);
          g.stroke();
        }
        if (depth && R() < 0.06) vein(around(x / w), upright(1 - y / h), d + (R() > 0.5 ? 0.8 : -0.8), len * 0.5, wide * 0.55, depth - 1);
      }
    };
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) vein(s * lerp(0.72, 1.05, R()), lerp(0.18, 0.42, R()), -Math.PI / 2 + s * lerp(-0.3, 0.9, R()), 34, 6, 2);
      vein(s * 0.95, -0.3, Math.PI / 2 - s * 0.4, 44, 6, 2);
      vein(s * 0.2, 0.36, -Math.PI / 2 + s * 0.3, 36, 7, 2);
      // the bun pulls at the corners of her eyes
      for (let i = 0; i < 9; i++) {
        const b = lerp(-0.02, 0.2, i / 8);
        const [x0, y0] = at(s * 0.66, b);
        const [x1, y1] = at(s * lerp(0.92, 1.02, R()), b + lerp(0.12, 0.24, R()));
        g.strokeStyle = `rgba(122,74,74,${0.12 + 0.12 * R()})`;
        g.lineWidth = 2 + 2 * R();
        g.beginPath();
        g.moveTo(x0, y0);
        g.quadraticCurveTo((x0 + x1) / 2, y0 - 6, x1, y1);
        g.stroke();
      }
    }
    // pores
    for (let i = 0; i < 26000; i++) {
      const [x, y] = at(lerp(-1.3, 1.3, R()), lerp(-1.1, 0.7, R()));
      g.fillStyle = `rgba(${R() > 0.35 ? '120,70,62' : '255,240,228'},${0.05 + 0.11 * R()})`;
      g.fillRect(x, y, 1 + 2 * R(), 1 + 2 * R());
    }
    // pencilled brows, a little too high, and one higher than the other
    for (const s of [-1, 1])
      for (let i = 0; i < 520; i++) {
        const k = R();
        const b = 0.335 + 0.125 * Math.sin(Math.PI * Math.pow(k, 0.8) * 0.86) + (s > 0 ? 0.022 : 0) + (R() - 0.5) * 0.026 * (1 - 0.75 * k);
        const [x, y] = at(s * lerp(0.17, 0.66, k), b);
        g.strokeStyle = `rgba(${30 + 24 * R()},${16 + 12 * R()},14,${0.4 + 0.4 * R()})`;
        g.lineWidth = 1.2 + 1.8 * R();
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + s * (12 + 20 * R()), y - lerp(16, -10, k) * R());
        g.stroke();
      }
    // the roots of her hair
    for (let i = 0; i < 5200; i++) {
      const a = lerp(-1.75, 1.75, R());
      const [x, y] = at(a, hairline(Math.abs(a)) + 0.012 * n1(a * 9, 3) - 0.045 * R() * R());
      g.strokeStyle = `rgba(14,8,10,${0.25 + 0.5 * R()})`;
      g.lineWidth = 0.8 + 1.4 * R();
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.sign(a) * Math.min(1, Math.abs(a)) * 26 * R(), y - 16 - 46 * R());
      g.stroke();
    }
  });

/** Eyes in the shader: a lid cut into the skin, and behind it a wet ball that the light really runs over. */
const EYES = /* glsl */ `
varying vec3 vP; varying vec3 vCam; uniform vec3 uLook; uniform vec3 uLid; uniform vec3 uE0, uEA, uET, uEB; uniform mat3 normalMatrix;
float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); return mix(mix(hs(i), hs(i + vec2(1,0)), f.x), mix(hs(i + vec2(0,1)), hs(i + vec2(1,1)), f.x), f.y); }
`;
const LOOK = /* glsl */ `
#include <color_fragment>
float sd = vP.x < 0.0 ? -1.0 : 1.0; vec3 P = vec3(vP.x*sd, vP.yz); vec3 q = P - uE0;
float eu = dot(q, uET)/0.0275, eh = dot(q, uEB) - 0.0042*eu, k2 = max(0.0, 1.0 - eu*eu), fr = step(-0.05, dot(q, uEA));
float top = 0.0158*uLid.x*pow(k2, 0.6)*(1.0 - 0.16*eu), low = -0.0125*uLid.x*pow(k2, 0.75)*(1.0 + 0.12*eu);
float dT = top - eh, dL = eh - low, dIn = abs(eu) < 1.0 ? min(dT, dL) : -length(vec2((abs(eu) - 1.0)*0.0275, eh));
float ea = clamp(fwidth(eh), 1e-5, 0.004), eIn = smoothstep(-0.7*ea, 0.7*ea, dIn)*fr;
// make-up on the lids
float deep = exp(-pow(max(0.0, -dIn)/0.013, 2.0))*fr; diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.42, 0.47), deep*0.8);
diffuseColor.rgb *= 1.0 - 0.5*fr*k2*(1.0 - smoothstep(0.0, 0.0022, abs(dT + 0.0082)));
float wing = eu > 0.86 ? 1.0 - smoothstep(0.0, 0.0011 + ea, abs(eh - 0.0052*(eu - 0.86)/0.5) - 0.0021*max(0.0, 1.0 - (eu - 0.86)/0.62)) : 0.0;
float line = max((1.0 - smoothstep(0.0012, 0.0024 + ea, abs(dT + 0.0010)))*step(abs(eu), 1.0), wing*step(eu, 1.48));
line = max(line, 0.55*(1.0 - smoothstep(0.0004, 0.0013 + ea, abs(dL + 0.0006)))*step(abs(eu), 1.0));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.008, 0.005, 0.007), line*fr);
// the ball
vec3 C = uE0 - vec3(0.0, 0.001, 0.0332), rd = normalize(P - vec3(vCam.x*sd, vCam.yz)), oc = P - C; float eB = dot(oc, rd), eD = eB*eB - dot(oc, oc) + 0.001156;
vec3 eN = normalize(oc + rd*(-eB - sqrt(max(eD, 0.0)))), lk = normalize(vec3(uLook.x*sd - 0.075, uLook.yz));
vec3 lt = normalize(cross(vec3(0.0, 1.0, 0.0), lk)), lu = cross(lk, lt);
float ang = acos(clamp(dot(eN, lk), -1.0, 1.0)), pa = atan(dot(eN, lu), dot(eN, lt)), an = clamp(fwidth(ang), 0.002, 0.15);
vec3 ball = mix(vec3(0.80, 0.77, 0.70), vec3(0.50, 0.20, 0.17), 0.7*smoothstep(0.45, 1.05, abs(eu)));
float wob = 0.5*ns(vec2(ang*7.0, pa*2.0)); float r1 = 1.0 - abs(2.0*ns(vec2(pa*5.0 + wob, ang*3.0 + 7.0)) - 1.0), r2 = 1.0 - abs(2.0*ns(vec2(pa*11.0 - wob*2.0, ang*4.0)) - 1.0);
ball = mix(ball, vec3(0.56, 0.05, 0.05), smoothstep(0.38, 0.8, ang)*(0.8*smoothstep(0.90, 0.99, r1) + 0.5*smoothstep(0.90, 0.99, r2)));
float fib = 0.6*ns(vec2(pa*17.0, ang*11.0)) + 0.4*ns(vec2(pa*43.0, ang*6.0));
vec3 iris = mix(vec3(0.17, 0.22, 0.25), vec3(0.66, 0.74, 0.76), fib)*mix(1.0, 0.06, smoothstep(0.235, 0.31, ang));
ball = mix(ball, iris, 1.0 - smoothstep(0.31 - an, 0.31 + an, ang));
ball = mix(ball, vec3(0.001), 1.0 - smoothstep(-an, an, ang - uLid.z*(1.0 - 0.32*step(sd, 0.0))));
ball *= mix(0.16, 1.0, smoothstep(0.0, 0.0085, dT))*mix(0.55, 1.0, smoothstep(0.0, 0.0035, dL))*mix(0.4, 1.0, smoothstep(0.0, 0.3, 1.0 - abs(eu)));
ball = mix(ball, vec3(0.62, 0.27, 0.25), 0.75*(1.0 - smoothstep(0.0009, 0.0019, dL)));
// past the edge of the ball there is only the pink corner of the lids
float has = smoothstep(0.0, 0.00009, eD); diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb*0.34, vec3(0.16, 0.055, 0.055), 0.4), eIn*(1.0 - has));
eIn *= has; diffuseColor.rgb = mix(diffuseColor.rgb, ball*mix(0.35, 1.0, smoothstep(0.0, 0.00035, eD)), eIn);`;

export class Face {
  private u = {uLook: {value: v(0, 0, 1)}, uLid: {value: v(1, 1, 0.065)}, uE0: {value: v()}, uEA: {value: v()}, uET: {value: v()}, uEB: {value: v()}};
  constructor(f: Figure, env: THREE.Texture | null) {
    const {head} = f.b;
    const skull = f.head.children[0] as THREE.Mesh;
    skull.geometry = sheet(380, 280, (x, y) => skinAt(head, around(x), upright(y)));
    skull.scale.setScalar(1);
    const m = std({map: complexion(), roughness: 0.46, bumpMap: T.grime(90, 12, [3, 3]), bumpScale: 0.35, envMap: env, envMapIntensity: 0.16});
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, {uRim: f.rim});
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vCam;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vCam = (inverse(modelMatrix)*vec4(cameraPosition, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform vec3 uRim;\n${EYES}`)
        .replace('#include <color_fragment>', LOOK)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.09, eIn);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec3 nE = normalize(normalMatrix*vec3(eN.x*sd, eN.yz)); normal = normalize(mix(normal, nE, eIn));')
        .replace('#include <emissivemap_fragment>', `
vec3 vv = normalize(vViewPosition); float gl = smoothstep(0.962, 0.978, dot(reflect(-vv, nE), normalize(vec3(-0.42, 0.72, 0.56)))) + 0.35*smoothstep(0.985, 0.992, dot(reflect(-vv, nE), normalize(vec3(0.5, -0.1, 0.85))));
totalEmissiveRadiance += (vec3(0.9, 0.96, 1.0)*gl*1.5 + ball*0.05)*eIn*uLid.y;
totalEmissiveRadiance += uRim*pow(1.0 - saturate(dot(normalize(vNormal), vv)), 3.2)*(1.0 - eIn);`)
        // light that went into the skin comes back out red
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 dd = reflectedLight.directDiffuse; reflectedLight.directDiffuse = dd*mix(mix(vec3(1.25, 0.62, 0.52), vec3(1.0), smoothstep(0.0, 0.2, max(dd.r, max(dd.g, dd.b)))), vec3(1.0), eIn); }`);
    };
    skull.material = m;
    // the lids are cut where the socket is deepest
    const [a, b] = [0.405, 0.05];
    this.u.uE0.value.copy(skinAt(head, a, b));
    const axis = this.u.uEA.value.set(Math.sin(0.3), 0.03, Math.cos(0.3)).normalize();
    this.u.uET.value.crossVectors(v(0, 1, 0), axis).normalize();
    this.u.uEB.value.crossVectors(axis, this.u.uET.value);
  }

  /** Same eye settings as everybody else, but `size` is her pupil and she does not blink. */
  look(e: Partial<Eyes> = {}) {
    const [x, y] = [(e.x ?? 0) * 0.5, (e.y ?? 0) * 0.42];
    this.u.uLook.value.set(Math.sin(x) * Math.cos(y), Math.sin(y), Math.cos(x) * Math.cos(y));
    this.u.uLid.value.set(e.open ?? 1, e.glow ?? 1, clamp((e.size ?? 0.13) * 0.5, 0.035, 0.25));
  }
}

/** Black hair, pulled back so hard that every strand runs to the bun. It dips under the skin at the hairline. */
export const tightHair = (f: Figure, env: THREE.Texture | null) => {
  const {head} = f.b;
  const strands = T.tex(2048, 256, (g, w, h) => {
    g.fillStyle = '#777';
    g.fillRect(0, 0, w, h);
    const R = rng(8);
    for (let i = 0; i < 3400; i++) {
      g.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '0,0,0'},${0.1 + 0.4 * R()})`;
      g.fillRect(R() * w, 0, 0.6 + 2 * R(), h);
    }
  }, false);
  const m = std({color: '#0b090c', roughness: 0.34, bumpMap: strands, bumpScale: 1.5, envMap: env, envMapIntensity: 0.55});
  const back = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), v(0, 0.86, -0.5).normalize());
  const at = (x: number, y: number) => {
    const [th, ph] = [x * Math.PI * 2, (1 - y) * Math.PI];
    const d = v(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)).applyQuaternion(back);
    const a = Math.atan2(d.x, d.z);
    const b = Math.asin(clamp(d.y, -1, 1));
    const over = b - hairline(Math.abs(a)) - 0.012 * n1(a * 9, 3);
    return {p: skinAt(head, a, b, lerp(-0.03, 0.006, ss(-0.03, 0.02, over)) + 0.032 * ss(0, 0.3, over)), k: ss(-0.03, 0.02, over)};
  };
  const [nx, ny] = [220, 150];
  const geo = sheet(nx, ny, (x, y) => at(x, y).p);
  // the rest would show through her eyes
  const seen = Array.from({length: (nx + 1) * (ny + 1)}, (_, i) => at((i % (nx + 1)) / nx, Math.floor(i / (nx + 1)) / ny).k > 0);
  const ix = Array.from(geo.index!.array);
  geo.setIndex(ix.filter((_, i) => [0, 1, 2].some((j) => seen[ix[i - (i % 3) + j]])));
  m.side = THREE.DoubleSide;
  mesh(geo, m, f.head);
  const top = skinAt(head, Math.PI, 1.02, 0.02);
  const bun = mesh(new THREE.SphereGeometry(0.058, 48, 32), m, f.head, [0, top.y + 0.03, top.z - 0.026]);
  bun.scale.set(1, 0.86, 1);
  bun.rotation.x = -0.62;
  const band = mesh(new THREE.TorusGeometry(0.036, 0.0105, 12, 40), std({color: '#8e0f18', roughness: 0.5}), f.head, [0, top.y + 0.003, top.z - 0.006]);
  band.rotation.x = Math.PI / 2 - 0.62;
};

import * as THREE from 'three';
import {mesh, rbox, std} from '../three/room';
import * as T from '../three/textures';
import {n1, rng, v, V3} from '../three/util';
import {Candles} from './candles';
import {shoe} from './her';
import {glazed, tiles} from './pane';
import {Water} from './water';

// The bathroom behind the door: a tiled tub across the room, and her behind it. The door is at z = 0, the back wall at z = BACK.

const X = 1.15;
const H = 2.45;
const BACK = -2.9;
/** Top of the tub and of the water, and the middle of the basin. */
export const RIM = 0.56;
export const LEVEL = 0.505;
export const TUB = -1.6;
const FRONT = -1.2;
const DEEP = 0.8; // front to back, with both ledges
export const LAMP = v(0, 1.6, BACK + 0.11);

const round = (w: number, h: number, r: number, s: THREE.Shape | THREE.Path = new THREE.Shape()) => {
  const [a, b] = [w / 2, h / 2];
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b);
  return s;
};

/** One hand-painted tile: cobalt flower on cream, quarter rings that close around every corner where four of them meet. */
const talavera = (R: () => number) => (g: CanvasRenderingContext2D, _x: number, _y: number, q: number, i: number, j: number) => {
  const [cream, blue, pale, gold, clay] = ['#e9e1cc', '#1d3c8c', '#6f97cc', '#e2a428', '#b9502a'];
  const dot = (c: string, x: number, y: number, a: number, b = a, turn = 0) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x * q, y * q, a * q, b * q, turn, 0, 7);
    g.fill();
  };
  g.fillStyle = cream;
  g.fillRect(0, 0, q, q);
  const wob = () => (R() - 0.5) * 0.012; // painted by hand
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    dot(blue, a + wob(), b + wob(), 0.335);
    dot(cream, a, b, 0.27);
    dot(gold, a + wob(), b + wob(), 0.215);
    dot(blue, a, b, 0.12);
  }
  for (let k = 0; k < 8; k++) {
    const t = (k * Math.PI) / 4;
    const long = k % 2 ? 0.1 : 0.145;
    dot(k % 2 ? pale : blue, 0.5 + Math.cos(t) * long * 1.25 + wob(), 0.5 + Math.sin(t) * long * 1.25 + wob(), long, 0.05, t);
  }
  dot((i + j) % 2 ? gold : clay, 0.5, 0.5, 0.062);
  dot(cream, 0.5, 0.5, 0.022);
  for (let k = 0; k < 24; k++) {
    g.globalAlpha = 0.05 + 0.08 * R();
    dot(R() > 0.5 ? '#fff' : '#5b4a33', R(), R(), 0.02 + 0.1 * R(), 0.01 + 0.05 * R(), R() * 3);
  }
  g.globalAlpha = 1;
};

/** Warm steam over the water. */
const steam = () =>
  new THREE.ShaderMaterial({
    uniforms: {uT: {value: 0}, uK: {value: 1}},
    vertexShader: 'varying vec3 vP; varying vec2 vU; void main(){ vP = (modelMatrix*vec4(position, 1.0)).xyz; vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `varying vec3 vP; varying vec2 vU; uniform float uT, uK;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
      void main(){ vec2 p = vec2(vP.x*2.3 + vP.z*7.0, vP.y*1.6 - uT*0.30 + vP.z*3.0); p.x += 0.6*n(p*0.9 + uT*0.08);
        float a = 0.55*n(p) + 0.3*n(p*2.2 - vec2(0.0, uT*0.22)) + 0.15*n(p*4.6 - vec2(0.0, uT*0.5));
        float fade = smoothstep(0.0, 0.12, vU.y)*pow(1.0 - vU.y, 1.3)*smoothstep(0.0, 0.18, vU.x)*smoothstep(1.0, 0.82, vU.x);
        gl_FragColor = vec4(vec3(0.20, 0.15, 0.105)*uK*fade*smoothstep(0.36, 0.86, a), 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });

const CANDLES: [number, number, number][] = [[-0.47, 0.13, FRONT - 0.07], [-0.37, 0.09, FRONT - 0.06], [0.35, 0.1, FRONT - 0.065], [0.45, 0.14, FRONT - 0.07], [0.56, 0.08, FRONT - 0.06]];

export class Bath {
  readonly group = new THREE.Group();
  readonly candles: Candles;
  /** two small pairs, set down side by side in front of the tub, with room for one more */
  readonly shoes = new THREE.Group();
  readonly bulb: THREE.MeshBasicMaterial;
  private water: Water;
  private steam = steam();
  private floats: {o: THREE.Object3D; x: number; z: number; seed: number; y: number}[] = [];

  constructor(env: THREE.Texture | null, clay: [THREE.CanvasTexture, THREE.CanvasTexture]) {
    const g = this.group;
    const size = (pair: [THREE.CanvasTexture, THREE.CanvasTexture], w: number, h: number, per: number) =>
      pair.map((t) => {
        const c = t.clone();
        c.repeat.set(w / per, h / per);
        c.needsUpdate = true;
        return c;
      }) as [THREE.CanvasTexture, THREE.CanvasTexture];
    const R = rng(5);
    const white = tiles(6, 1536, '#3a3a36', (c, x, y, q) => {
      const l = 0.84 + 0.16 * R();
      c.fillStyle = `rgb(${168 * l},${176 * l},${170 * l})`;
      c.fillRect(x, y, q, q);
      for (let i = 0; i < 9; i++) {
        c.fillStyle = `rgba(90,80,60,${0.03 + R() * 0.05})`;
        c.beginPath();
        c.ellipse(R() * q, q * (0.6 + 0.5 * R()), q * (0.05 + 0.3 * R()), q * (0.05 + 0.2 * R()), R() * 3, 0, 7);
        c.fill();
      }
    }, 0.02);
    const painted = tiles(4, 1024, '#4a463c', talavera(rng(8)), 0.012);
    const wall = (w: number, h: number) => glazed(size(white, w, h, 0.9), {roughness: 0.2, bumpScale: 2, envMap: env, envMapIntensity: 0.05});
    const pattern = (w: number, h: number) => glazed(size(painted, w, h, 0.6), {roughness: 0.18, bumpScale: 1.6, envMap: env, envMapIntensity: 0.06});

    // walls with one painted row, floor, ceiling
    mesh(new THREE.PlaneGeometry(2 * X, H), wall(2 * X, H), g, [0, H / 2, BACK]);
    mesh(new THREE.PlaneGeometry(2 * X, 0.15), pattern(2 * X, 0.15), g, [0, 1.275, BACK + 0.002]);
    for (const s of [-1, 1]) {
      mesh(new THREE.PlaneGeometry(-BACK, H), wall(-BACK, H), g, [s * X, H / 2, BACK / 2]).rotation.y = (-s * Math.PI) / 2;
      mesh(new THREE.PlaneGeometry(-BACK, 0.15), pattern(-BACK, 0.15), g, [s * (X - 0.002), 1.275, BACK / 2]).rotation.y = (-s * Math.PI) / 2;
    }
    mesh(new THREE.PlaneGeometry(2 * X, -BACK), std({color: '#55564f', roughness: 1}), g, [0, H, BACK / 2]).rotation.x = Math.PI / 2;
    mesh(new THREE.PlaneGeometry(2 * X, -BACK), glazed(size(clay, 2 * X, -BACK, 1.24), {roughness: 0.16, bumpScale: 1, envMap: env, envMapIntensity: 0.08}), g, [0, 0, BACK / 2]).rotation.x = -Math.PI / 2;

    // the tub: a tiled block from wall to wall with a white basin in it
    mesh(new THREE.PlaneGeometry(2 * X, RIM - 0.02), pattern(2 * X, RIM - 0.02), g, [0, (RIM - 0.02) / 2, FRONT]);
    const basin = [1.5, DEEP - 0.27, 0.16] as const;
    const top = round(2 * X + 0.1, DEEP + 0.03, 0.01) as THREE.Shape;
    top.holes.push(round(...basin, new THREE.Path()) as THREE.Path);
    const ledge = glazed(size(white, 1, 1, 0.9), {roughness: 0.16, bumpScale: 1.4, envMap: env, envMapIntensity: 0.08});
    mesh(new THREE.ExtrudeGeometry(top, {depth: 0.03, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 4, curveSegments: 10}), ledge, g, [0, RIM - 0.038, TUB]).rotation.x = -Math.PI / 2;
    const ring = round(basin[0] + 0.03, basin[1] + 0.03, 0.17) as THREE.Shape;
    ring.holes.push(round(...basin, new THREE.Path()) as THREE.Path);
    mesh(new THREE.ExtrudeGeometry(ring, {depth: 0.3, bevelEnabled: false, curveSegments: 10}), std({color: '#cfccc0', roughness: 0.25, side: THREE.DoubleSide}), g, [0, RIM - 0.32, TUB]).rotation.x = -Math.PI / 2;
    this.water = new Water(new THREE.ShapeGeometry(round(...basin) as THREE.Shape, 10), {scale: 9, bend: 0.055, deep: '#050806', mirror: 1.25, size: [540, 960]});
    this.water.mesh.position.set(0, LEVEL, TUB);
    g.add(this.water.mesh);

    // what floats on it: marigold petals and a rubber duck
    const petal = new THREE.SphereGeometry(1, 8, 6).scale(0.011, 0.0022, 0.0075);
    const gold = ['#f5a31a', '#f08a12', '#ffbf3a'].map((color) => std({color, roughness: 0.8}));
    const Q = rng(77);
    for (let i = 0; i < 74; i++) {
      const o = mesh(petal, gold[i % 3], g, [0, 0, 0]);
      o.rotation.y = Q() * 6;
      o.scale.setScalar(0.7 + 0.6 * Q());
      this.floats.push({o, x: (Q() - 0.5) * 1.34, z: (Q() - 0.5) * 0.4, seed: Q() * 90, y: 0.001});
    }
    const duck = new THREE.Group();
    const [yellow, beak, black] = [std({color: '#f2c01d', roughness: 0.3}), std({color: '#e0581a', roughness: 0.4}), std({color: '#0a0a0a', roughness: 0.2})];
    const ball = (m: THREE.Material, at: [number, number, number], r: [number, number, number]) => mesh(new THREE.SphereGeometry(1, 24, 18), m, duck, at).scale.set(...r);
    ball(yellow, [0, 0.014, 0], [0.032, 0.022, 0.043]);
    ball(yellow, [0, 0.03, -0.036], [0.012, 0.012, 0.016]);
    ball(yellow, [0, 0.05, 0.022], [0.0235, 0.0235, 0.0235]);
    ball(beak, [0, 0.045, 0.047], [0.0115, 0.0045, 0.011]);
    for (const s of [-1, 1]) ball(black, [s * 0.0115, 0.056, 0.0405], [0.0032, 0.0042, 0.003]);
    for (const s of [-1, 1]) ball(yellow, [s * 0.03, 0.02, -0.006], [0.007, 0.012, 0.022]);
    g.add(duck);
    this.floats.push({o: duck, x: 0.2, z: 0.06, seed: 4, y: 0});

    this.candles = new Candles(CANDLES, RIM, env);
    g.add(this.candles.group);

    // a folded towel, ready for you
    const cloth = std({color: '#b9aa92', roughness: 1, bumpMap: T.weave([5, 4]), bumpScale: 2.2});
    [0, 1, 2].forEach((i) => mesh(rbox(0.27 - i * 0.012, 0.034, 0.12, 0.016), cloth, g, [-0.72 + i * 0.004, RIM + 0.018 + i * 0.033, FRONT - 0.065]));

    for (const [x, turn] of [[-0.3, 0.12], [-0.05, -0.08]])
      for (const s of [-1, 1]) {
        const o = shoe(env, s < 0);
        o.position.set(x + s * 0.034, 0, FRONT + 0.15);
        o.rotation.y = Math.PI + turn + s * 0.07;
        this.shoes.add(o);
      }
    g.add(this.shoes);

    // the lamp behind her
    const brass = std({color: '#8f6a34', metalness: 0.9, roughness: 0.34, envMap: env, envMapIntensity: 0.35});
    this.bulb = new THREE.MeshBasicMaterial();
    mesh(new THREE.SphereGeometry(0.068, 32, 24), this.bulb, g, LAMP.toArray() as [number, number, number], false);
    mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.035, 30), brass, g, [LAMP.x, LAMP.y, BACK + 0.02], false).rotation.x = Math.PI / 2;

    // none of them may cut through her: what stood before it would be black, the rest brown
    for (const [z, k] of [[-1.2, 0.8], [-1.32, 1], [-1.44, 1], [-2.22, 1.1], [-2.35, 1.2]]) {
      const o = mesh(new THREE.PlaneGeometry(2.2, 1.35 * k), this.steam, g, [0, LEVEL + 0.01 + 0.675 * k, z], false);
      o.receiveShadow = false;
    }
  }

  /** `hand` is where her fingers touch the water, `mist` how thick the steam is. Returns how much candle light there is. */
  show(t: number, eye: V3, o: {hand?: V3; stir?: number; mist?: number; lamp?: number} = {}) {
    this.group.visible = true;
    const k = o.stir ?? 1;
    this.water.move(t, o.hand ? [[o.hand.x, o.hand.z, 95, 0.55 * k]] : []);
    this.steam.uniforms.uT.value = t;
    this.steam.uniforms.uK.value = o.mist ?? 1;
    this.bulb.color.setRGB(3.2, 1.9, 0.82).multiplyScalar(o.lamp ?? 1);
    for (const f of this.floats) {
      // they drift, and the waves from her hand push them away
      const x = f.x + 0.03 * n1(t * 0.17 + f.seed, 1);
      const z = f.z + 0.02 * n1(t * 0.15 + f.seed, 2);
      f.o.position.set(x, LEVEL + f.y + 0.0016 * n1(t * 1.6 + f.seed, 3), TUB + z);
      if (f.y === 0) f.o.rotation.set(0.05 * n1(t * 1.2, 11), 0.5 + 0.35 * n1(t * 0.22, 12), 0.06 * n1(t * 1.1, 13));
    }
    return this.candles.burn(t, eye);
  }
}

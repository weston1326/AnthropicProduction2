import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Figure, type Build} from '../three/figure';
import {duvet, mesh, pillowGeo, rbox, std, swingDoor} from '../three/room';
import type {Stage} from '../three/stage';
import * as T from '../three/textures';
import {lerp, n1, n2, rng, v, V3} from '../three/util';

// Three places, far apart so that they never light each other. In each, +x is right and y = 0 is the floor he walks on.
/** His bedroom, with the room nobody told him about right under its floorboards. */
export const IN = 120;
/** The front of the house: the wall stands at z = 0 and the street is at +z. */
export const OUT = 150;
/** The hall: the front door is at z = -4.3, the bedroom doorway at z = 0. */
export const HALL = 180;
export const inside = (x: number, y: number, z: number) => v(IN + x, y, z);
export const outside = (x: number, y: number, z: number) => v(OUT + x, y, z);
export const hall = (x: number, y: number, z: number) => v(HALL + x, y, z);

export const MAN: Build = {color: '#e9e4da', head: [0.152, 0.17, 0.156], neck: 0.06, torso: 0.5, hip: 0.94, thigh: 0.47, shin: 0.47, upper: 0.32, fore: 0.3, hand: 0.098, finger: 1, shoulder: 0.1, r: 0.03, eye: [0.29, 0.39, 0.05]};
export const IT: Build = {color: '#97928b', head: [0.148, 0.205, 0.16], neck: 0.13, torso: 0.62, hip: 1.08, thigh: 0.55, shin: 0.55, upper: 0.52, fore: 0.56, hand: 0.115, finger: 2.1, shoulder: 0.115, r: 0.0265, eye: [0.35, 0.4, 0.06]};

/** How far down the hidden room goes. */
export const DEEP = -2.35;
const PITCH = 0.156;
const boardX = (i: number) => -2.028 + (i + 0.5) * PITCH + (i > 15 ? 0.014 : 0);
/** The widest gap in the floor. You can see through this one. */
export const GAP = 0.475;
/** The loose boards under the bed: they swing down. */
const HATCH = {i0: 2, i1: 6, z0: -1.55, z1: -0.65, x: -1.708};
export const LAMP = inside(-0.62, 0.86, -1.92);
export const SEAT = inside(0.44, DEEP, -0.45);
export const HOOK = inside(1.31, 1.68, -2.13);
/** The window you see from the street. */
export const WINDOW = {x: -0.1, w: 1.25, y0: 1.0, y1: 2.3};

const concrete = (repeat: [number, number], bump: boolean) =>
  T.tex(1024, 1024, (g, w, h) => {
    g.fillStyle = bump ? '#808080' : '#85837f';
    g.fillRect(0, 0, w, h);
    const R = rng(5);
    const rows = 5;
    for (let r = 0; r < rows; r++)
      for (let c = -1; c < 4; c++) {
        const x = (c + (r % 2) / 2) * (w / 3);
        const k = R();
        g.fillStyle = bump ? `rgba(${k > 0.5 ? 255 : 0},${k > 0.5 ? 255 : 0},${k > 0.5 ? 255 : 0},${0.08 * R()})` : `rgba(${k > 0.5 ? '190,184,172' : '40,42,46'},${0.24 * R()})`;
        g.fillRect(x, (r * h) / rows, w / 3, h / rows);
      }
    if (!bump)
      for (let i = 0; i < 26; i++) {
        const [x, y, q] = [R() * w, R() * h, 60 + R() * 260];
        for (const dx of [-w, 0, w]) {
          const s = g.createRadialGradient(x + dx, y, 0, x + dx, y, q);
          s.addColorStop(0, `rgba(22,22,20,${0.12 + 0.2 * R()})`);
          s.addColorStop(1, 'rgba(22,22,20,0)');
          g.fillStyle = s;
          g.fillRect(0, 0, w, h);
        }
      }
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = `rgba(${R() > 0.5 ? '255,250,240' : '0,0,0'},${R() * (bump ? 0.2 : 0.1)})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 4, 1 + R() * 4);
    }
    // the joints between the blocks
    g.strokeStyle = bump ? '#1c1c1c' : 'rgba(30,30,32,.62)';
    g.lineWidth = 7;
    for (let r = 0; r < rows; r++) {
      const y = (r * h) / rows;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      for (let c = 0; c < 4; c++) {
        const x = (c + (r % 2) / 2) * (w / 3);
        g.moveTo(x, y);
        g.lineTo(x, y + h / rows);
      }
      g.stroke();
    }
  }, !bump, repeat);

/** Its own rules, in chalk. Rule 3 is scratched out in red. The words "about you" are a drawing: a man with a red tie. */
const writing = () =>
  T.tex(2048, 1280, (g, w, h) => {
    const R = rng(9);
    const line = (s: string, x: number, y: number, px: number, alpha = 1) => {
      g.save();
      g.font = `${px}px "Gochi Hand"`;
      g.fillStyle = `rgba(236,236,228,${0.42 * alpha})`;
      let cx = x;
      for (const ch of s) {
        const dy = (R() - 0.5) * px * 0.09;
        const a = (R() - 0.5) * 0.1;
        for (let k = 0; k < 4; k++) {
          g.save();
          g.translate(cx + (R() - 0.5) * 5, y + dy + (R() - 0.5) * 5);
          g.rotate(a);
          g.fillText(ch, 0, 0);
          g.restore();
        }
        cx += g.measureText(ch).width * 0.98;
      }
      g.restore();
      return cx;
    };
    const stroke = (pts: [number, number][], width: number, color: string) => {
      g.strokeStyle = color;
      g.lineCap = g.lineJoin = 'round';
      for (let k = 0; k < 3; k++) {
        g.lineWidth = width * (0.5 + R() * 0.5);
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, x + (R() - 0.5) * 7, y + (R() - 0.5) * 7));
        g.stroke();
      }
    };
    const chalk = 'rgba(236,236,228,.6)';
    line('WHEN HE IS HOME', 90, 190, 190);
    stroke([[96, 232], [520, 222], [1130, 238]], 10, chalk);
    line('1. only walk', 96, 440, 178);
    line('when HE walks', 250, 590, 178);
    line('2. hide before 12:40', 96, 790, 178);
    line('3. never touch him', 96, 1010, 178);
    // days, counted in fives
    for (let i = 0; i < 62; i++) {
      const [x, y] = i < 34 ? [110 + (i % 17) * 74, 1090 + Math.floor(i / 17) * 88] : [1450 + ((i - 34) % 7) * 78, 960 + Math.floor((i - 34) / 7) * 80];
      for (let k = 0; k < 4; k++) stroke([[x + k * 12, y], [x + k * 12 - 3, y + 58]], 5, 'rgba(236,236,228,.42)');
      stroke([[x - 8, y + 46], [x + 48, y + 12]], 5, 'rgba(236,236,228,.42)');
    }
    // the house, him in it, and the one below
    const c = 1660;
    stroke([[1400, 520], [1400, 250], [1660, 80], [1920, 250], [1920, 520]], 10, chalk);
    stroke([[1360, 524], [1960, 520]], 14, chalk);
    const man = (x: number, y: number, k: number) => {
      const ring: [number, number][] = Array.from({length: 13}, (_, i) => [x + Math.cos(i / 1.9) * 40 * k, y + Math.sin(i / 1.9) * 40 * k]);
      stroke(ring, 8, chalk);
    };
    man(c, 300, 1);
    stroke([[c, 342], [c, 440], [c - 36, 512]], 8, chalk);
    stroke([[c, 440], [c + 36, 512]], 8, chalk);
    stroke([[c - 60, 420], [c, 366], [c + 60, 420]], 8, chalk);
    stroke([[c, 350], [c - 9, 410], [c, 428], [c + 9, 410], [c, 350]], 9, 'rgba(214,30,22,.9)');
    man(c, 640, 1.1);
    for (const s of [-1, 1]) {
      stroke([[c, 700], [c + s * 70, 650], [c + s * 92, 548]], 8, chalk);
      stroke([[c, 850], [c + s * 70, 870], [c + s * 60, 925]], 8, chalk);
      for (const f of [-22, 0, 22]) stroke([[c + s * 92, 548], [c + s * 92 + f, 526]], 5, chalk);
      g.fillStyle = '#0c0c0c';
      g.beginPath();
      g.arc(c + s * 16, 622, 11, 0, 7);
      g.fill();
    }
    stroke([[c, 686], [c, 850]], 8, chalk);
    // chalk skips over the pits in the wall
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 52000; i++) {
      g.globalAlpha = 0.25 + R() * 0.7;
      g.fillRect(R() * w, R() * h, 1 + R() * 3.4, 1 + R() * 3.4);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  });
/** The scratch through rule 3, on its own sheet so that it can be uncovered late. */
const scratch = () =>
  T.tex(1536, 256, (g, w, h) => {
    const R = rng(12);
    g.lineCap = 'round';
    for (let k = 0; k < 11; k++) {
      g.strokeStyle = `rgba(${205 + 40 * R()},${22 + 18 * R()},${16 + 10 * R()},${0.55 + 0.45 * R()})`;
      g.lineWidth = 3 + R() * 9;
      const y0 = h * (0.34 + 0.34 * R());
      g.beginPath();
      g.moveTo(24 + R() * 60, y0);
      for (let i = 1; i <= 9; i++) g.lineTo(24 + (i / 9) * (w - 60) + (R() - 0.5) * 26, y0 + Math.sin(i * 1.1 + k) * 13 + (R() - 0.5) * 17);
      g.stroke();
    }
  });

/** A lit room behind a window: a doorway to the hall, soft at the edges. */
const glowRoom = () =>
  T.tex(512, 512, (g, w, h) => {
    g.fillStyle = '#4a2c12';
    g.fillRect(0, 0, w, h);
    const s = g.createRadialGradient(w * 0.54, h * 0.5, 10, w * 0.54, h * 0.5, w * 0.62);
    s.addColorStop(0, '#f0b064');
    s.addColorStop(0.4, '#b87434');
    s.addColorStop(1, 'rgba(60,34,14,0)');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,214,150,.75)';
    g.filter = 'blur(7px)';
    g.fillRect(w * 0.42, h * 0.16, w * 0.24, h * 0.84);
    g.filter = 'none';
  });
/** The other side of the street. */
const street = () =>
  T.tex(1024, 768, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#060b16');
    s.addColorStop(0.55, '#15233a');
    s.addColorStop(1, '#2c3d56');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    const R = rng(4);
    g.fillStyle = '#070c16';
    for (const [x, y, ww] of [[60, 400, 300], [640, 380, 330]]) {
      g.fillRect(x, y, ww, h);
      g.beginPath();
      g.moveTo(x - 34, y);
      g.lineTo(x + ww / 2, y - 112);
      g.lineTo(x + ww + 34, y);
      g.fill();
    }
    for (const x of [420, 505, 590]) {
      const r = 60 + R() * 60;
      for (let i = 0; i < 90; i++) {
        g.beginPath();
        g.arc(x + (R() - 0.5) * r * 1.3, 330 + (R() - 0.5) * r * 2.4, 8 + R() * 24, 0, 7);
        g.fill();
      }
      g.fillRect(x - 6, 360, 12, h);
    }
    g.fillStyle = '#b9843f';
    g.fillRect(730, 450, 40, 56);
  });
/** Warm light smeared down a wet path. */
const smear = () =>
  T.tex(256, 512, (g, w, h) => {
    const R = rng(6);
    for (let i = 0; i < 150; i++) {
      const y = Math.pow(R(), 1.5) * h;
      const ww = (0.25 + 0.6 * R()) * w * (1 - 0.35 * (y / h));
      g.fillStyle = `rgba(255,178,96,${(0.05 + 0.16 * R()) * (1 - y / h)})`;
      g.filter = 'blur(3px)';
      g.fillRect(w / 2 - ww / 2 + (R() - 0.5) * 50, y, ww, 2 + R() * 9);
    }
  });

/** One half of a curtain, hanging from its top edge at the origin. */
class Curtain {
  readonly mesh: THREE.Mesh;
  private g = new THREE.PlaneGeometry(1, 1, 72, 14);
  private o = (this.g.attributes.position.array as Float32Array).slice();
  constructor(mat: THREE.Material, parent: THREE.Object3D, at: [number, number, number], private side: number, private h: number) {
    this.mesh = mesh(this.g, mat, parent, at);
  }
  /** `w` is how far it is drawn, `swing` how far its lower edge hangs away from straight down. */
  set(w: number, swing = 0, lift = 0) {
    const p = this.g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = this.o[i * 3] + 0.5;
      const y = 0.5 - this.o[i * 3 + 1];
      const deep = 0.02 + 0.022 * (0.7 / Math.max(w, 0.2));
      p.setXYZ(i, this.side * x * w + swing * y * y * (0.5 + 0.5 * x), -y * this.h, deep * Math.sin(x * 47 + y * 1.6) + 0.008 * Math.sin(x * 101) + lift * y * y * x);
    }
    p.needsUpdate = true;
    this.g.computeVertexNormals();
  }
}

/** A red tie. It is worn, hung up, and worn again by somebody else. */
class Tie {
  readonly group = new THREE.Group();
  readonly collar = new THREE.Group();
  readonly loop: THREE.Mesh;
  private blade = new THREE.Group();
  constructor(parent: THREE.Object3D, env: THREE.Texture | null) {
    const silk = std({color: '#b3121a', roughness: 0.42, envMap: env, envMapIntensity: 0.35, bumpMap: T.weave([3, 3]), bumpScale: 0.25});
    const s = new THREE.Shape();
    s.moveTo(-0.011, 0.004);
    s.lineTo(0.011, 0.004);
    s.quadraticCurveTo(0.018, -0.14, 0.031, -0.335);
    s.lineTo(0, -0.385);
    s.lineTo(-0.031, -0.335);
    s.quadraticCurveTo(-0.018, -0.14, -0.011, 0.004);
    const g = new THREE.ExtrudeGeometry(s, {depth: 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 14});
    mesh(g, silk, this.blade);
    this.blade.position.set(0, -0.012, 0.004);
    const k = mesh(new THREE.CylinderGeometry(0.0195, 0.0125, 0.034, 20), silk, this.group, [0, 0.004, 0.004]);
    k.scale.z = 0.72;
    // the loosened loop, pinched where the hook holds it
    const ring = [[0, 0.012], [0.04, 0.05], [0.047, 0.1], [0.022, 0.158], [0, 0.172], [-0.022, 0.158], [-0.047, 0.1], [-0.04, 0.05]].map(([x, y]) => v(x, y, 0.006 * Math.sin(y * 40)));
    this.loop = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 72, 0.011, 8, true), silk, this.group, [0, 0, -0.002]);
    this.loop.scale.z = 0.35;
    this.group.add(this.blade);
    const linen = std({color: '#f1eee6', roughness: 0.8, side: THREE.DoubleSide});
    for (const x of [-1, 1]) {
      const f = new THREE.Shape();
      f.moveTo(0, 0.022);
      f.lineTo(x * 0.052, 0.034);
      f.lineTo(x * 0.05, -0.012);
      f.lineTo(x * 0.02, -0.028);
      f.lineTo(0, 0.022);
      const flap = mesh(new THREE.ExtrudeGeometry(f, {depth: 0.003, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2}), linen, this.collar, [0, 0.008, 0.001]);
      flap.rotation.y = x * 0.62;
    }
    const band = mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.036, 32, 1, true), linen, this.collar, [0, 0.018, -0.04]);
    band.rotation.x = 0.12;
    this.group.add(this.collar);
    parent.add(this.group);
  }
  /** Puts it round somebody's neck. Call after posing them. */
  on(f: Figure, swing = 0, collar = true) {
    const {top, up} = f.bones;
    const fwd = v(0, -up.z, up.y).normalize();
    this.group.visible = true;
    this.loop.visible = false;
    this.collar.visible = collar;
    f.group.add(this.group);
    this.group.position.copy(top).addScaledVector(up, 0.004).addScaledVector(fwd, f.b.r * 1.5);
    this.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v().crossVectors(up, fwd), up, fwd));
    // the blade hangs straight down, but not into the chest
    this.blade.rotation.set(Math.min(0.02, -Math.atan2(up.z, up.y)) - 0.06, 0, swing);
  }
  hang(at: V3, parent: THREE.Object3D, swing: number, twist = 0) {
    this.group.visible = true;
    this.loop.visible = true;
    this.collar.visible = false;
    parent.add(this.group);
    parent.worldToLocal(this.group.position.copy(at));
    this.group.rotation.set(0, twist, swing);
    this.blade.rotation.set(0, 0, 0);
  }
}

/** What a security camera shows, on a flat piece of screen. */
const feedMaterial = (map: THREE.Texture) =>
  new THREE.ShaderMaterial({
    userData: {carved: true}, // its own shader rounds depth differently from the depth-first pass
    uniforms: {map: {value: map}, uGain: {value: 1}, uSeed: {value: 0}, uGlitch: {value: 0}, uMono: {value: 1}, uLines: {value: 0}, uFit: {value: new THREE.Vector4(1, 1, 0, 0)}},
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform float uGain, uSeed, uGlitch, uMono, uLines; uniform vec4 uFit;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
      void main(){
        vec2 uv = vUv; float row = floor(uv.y*34.0);
        uv.x += uGlitch*step(0.55, h(vec2(row, uSeed)))*(h(vec2(row*1.7, uSeed + 3.0)) - 0.5)*0.5;
        vec3 c = texture2D(map, clamp(uv, 0.0, 1.0)*uFit.xy + uFit.zw).rgb*uGain; float l = dot(c, vec3(0.3, 0.59, 0.11));
        c = mix(c, l*vec3(0.82, 1.0, 0.95), uMono); c = c/(1.0 + 0.55*max(c.r, max(c.g, c.b)));
        if (uLines > 0.0) c *= 0.93 + 0.07*sin(vUv.y*uLines*6.2831853); c += (h(vUv*vec2(413.0, 731.0) + uSeed) - 0.5)*0.035;
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q)*0.9; gl_FragColor = vec4(max(c, 0.0), 1.0); }`,
  });

export class House {
  readonly man = new Figure(MAN);
  readonly it = new Figure(IT);
  readonly tie: Tie;

  readonly room = new THREE.Group();
  readonly cellar = new THREE.Group();
  readonly front = new THREE.Group();
  readonly bed = new THREE.Group();
  readonly hatch = new THREE.Group();
  readonly things = new THREE.Group();
  readonly radio = new THREE.Group();
  readonly red: THREE.Mesh;
  readonly lampGlow = new THREE.MeshBasicMaterial({color: '#000'});
  private shade: THREE.MeshStandardMaterial;
  private clock: CanvasRenderingContext2D;
  private clockMap: THREE.CanvasTexture;
  private pane = new THREE.MeshBasicMaterial({map: street()});
  readonly glass = new THREE.Group();
  readonly water: THREE.Mesh;
  private water0: Float32Array;
  readonly prints: THREE.WebGLRenderTarget[] = [];

  readonly yard = new THREE.Group();
  readonly lit = new THREE.MeshBasicMaterial({map: glowRoom()});
  readonly wet: THREE.MeshBasicMaterial;
  readonly drapes: Curtain[];
  readonly sash = new THREE.Group();
  readonly far = new THREE.Group();
  readonly lights: THREE.MeshBasicMaterial;
  readonly bag = new THREE.Group();

  readonly corridor = new THREE.Group();
  readonly thumb: THREE.Mesh;
  readonly ceilingLight = new THREE.MeshBasicMaterial({color: '#000'});

  private drops: THREE.InstancedMesh;
  private splash: THREE.InstancedMesh;
  private specks: THREE.InstancedMesh;
  private shafts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  /** Live picture of whatever camera a shot films, and the three cameras he does own. */
  readonly live = new THREE.WebGLRenderTarget(540, 960, {type: THREE.HalfFloatType, samples: 4});
  readonly owned: THREE.WebGLRenderTarget[] = [];
  readonly tiles: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  readonly big: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(readonly s: Stage) {
    const {env} = s.room;
    const x = s.extra;
    for (const f of [this.man, this.it]) {
      f.glasses.visible = f.hat.visible = f.crack.visible = false;
      f.refine();
      x.add(f.group);
    }
    this.tie = new Tie(this.man.group, env);

    const grit = T.grime(16, 2, [3, 2]);
    const paint = std({color: '#6d7672', bumpMap: grit, bumpScale: 0.7, roughness: 0.92});
    const trim = std({color: '#cfcabd', roughness: 0.5});
    const white = std({color: '#c9c5ba', roughness: 0.45, bumpMap: T.grime(24, 6, [1, 2]), bumpScale: 0.25});
    const brass = std({color: '#b08a4a', roughness: 0.28, metalness: 0.9, envMap: env, envMapIntensity: 0.7});
    const dark = std({map: T.planks([84, 56, 38], 31, [0.5, 1], 3), roughness: 0.5});
    const linen = std({color: '#d9d5cb', bumpMap: T.weave([5, 5]), bumpScale: 0.12, roughness: 0.95});
    const wood = T.planks([126, 90, 60], 23, [1, 1]);
    const boards = std({map: wood, bumpMap: wood, bumpScale: 1.4, roughness: 0.5, envMap: env, envMapIntensity: 0.14});
    const box = (w: number, h: number, d: number, at: [number, number, number], m: THREE.Material, parent: THREE.Object3D) => mesh(new THREE.BoxGeometry(w, h, d), m, parent, at);

    // ---------------------------------------------------------------- the bedroom
    const r = this.room;
    r.position.x = IN;
    x.add(r);
    const R = rng(17);
    const board = (i: number, z0: number, z1: number, x0 = boardX(i)) => {
      const g = rbox(PITCH - 0.014, 0.022, z1 - z0, 0.003);
      const {position: p, uv} = g.attributes;
      const b = (i * 5) % 8;
      const off = R();
      for (let k = 0; k < p.count; k++) uv.setXY(k, (b + 0.5 + (p.getX(k) / PITCH) * 0.97) / 8, p.getZ(k) / 1.3 + off);
      return g.translate(x0, -0.011 - 0.0025 * R(), (z0 + z1) / 2);
    };
    const floor: THREE.BufferGeometry[] = [];
    const loose: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 26; i++)
      if (i < HATCH.i0 || i > HATCH.i1) floor.push(board(i, -2.2, 2.2));
      else {
        floor.push(board(i, -2.2, HATCH.z0 - 0.004), board(i, HATCH.z1 + 0.004, 2.2));
        loose.push(board(i, HATCH.z0, HATCH.z1, boardX(i) - HATCH.x));
      }
    mesh(mergeGeometries(floor), boards, r);
    mesh(mergeGeometries(loose), boards, this.hatch);
    for (const z of [-1.4, -0.8]) mesh(rbox(0.74, 0.03, 0.09, 0.004), boards, this.hatch, [0.39, -0.038, z]);
    this.hatch.position.x = HATCH.x;
    r.add(this.hatch);
    for (let z = -2; z < 2.1; z += 0.5) {
      const cut = z > HATCH.z0 - 0.03 && z < HATCH.z1 + 0.03;
      mesh(rbox(cut ? 2.92 : 4.1, 0.13, 0.045, 0.003), dark, r, [cut ? 0.56 : 0, -0.088, z]);
    }

    const H = 2.5;
    box(4.3, H, 0.1, [0, H / 2, -2.25], paint, r);
    box(0.1, H, 4.5, [2.1, H / 2, 0], paint, r);
    for (const [y, h, z, d] of [[H / 2, H, -1.0, 2.5], [H / 2, H, 1.875, 0.65], [0.475, 0.95, 0.9, 1.3], [2.3, 0.4, 0.9, 1.3]]) box(0.1, h, d, [-2.1, y, z], paint, r);
    box(4.3, 0.06, 4.5, [0, H + 0.03, 0], std({color: '#8d8b85', roughness: 0.95}), r);
    box(4.3, H, 0.1, [0, H / 2, 2.25], paint, this.front);
    r.add(this.front);
    mesh(rbox(4.2, 0.11, 0.02, 0.005), trim, r, [0, 0.055, -2.19]);
    for (const xx of [-2.04, 2.04]) mesh(rbox(0.02, 0.11, 4.4, 0.005), trim, r, [xx, 0.055, 0]);
    // the bedroom door, shut, with a hook on it
    const door = swingDoor(white, brass, 0.82, 2.0);
    door.position.set(1.72, 0.01, -2.18);
    r.add(door);
    for (const xx of [0.86, 1.76]) mesh(rbox(0.08, 2.1, 0.03, 0.006), trim, r, [xx, 1.05, -2.185]);
    mesh(rbox(0.98, 0.08, 0.03, 0.006), trim, r, [1.31, 2.07, -2.185]);
    const hook = new THREE.Group();
    hook.position.set(HOOK.x - IN, HOOK.y, HOOK.z);
    mesh(rbox(0.045, 0.07, 0.008, 0.003), brass, hook, [0, 0, -0.012]);
    const bent = mesh(new THREE.TorusGeometry(0.022, 0.0052, 10, 24, Math.PI * 1.1), brass, hook, [0, -0.004, 0.014]);
    bent.rotation.set(0, Math.PI / 2, Math.PI);
    r.add(hook);
    // window, with rain light in it
    for (const z of [0.25, 0.9, 1.55]) mesh(rbox(0.06, 1.16, z === 0.9 ? 0.035 : 0.07, 0.006), trim, r, [-2.06, 1.52, z]);
    for (const y of [0.95, 1.52, 2.1]) mesh(rbox(0.06, y === 1.52 ? 0.035 : 0.07, 1.36, 0.006), trim, r, [-2.06, y, 0.9]);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.95), this.pane);
    pane.position.set(-3.0, 1.55, 0.9);
    pane.rotation.y = Math.PI / 2;
    r.add(pane);
    const drape = std({color: '#59616b', roughness: 0.95, side: THREE.DoubleSide, bumpMap: T.weave([6, 14]), bumpScale: 0.4});
    for (const s1 of [-1, 1]) {
      const c = new Curtain(drape, r, [-1.98, 2.18, 0.9 - s1 * 0.8], 1, 1.5);
      c.mesh.rotation.y = s1 > 0 ? -Math.PI / 2 : Math.PI / 2;
      c.set(0.3);
    }
    const rod = mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.9, 10), brass, r, [-1.98, 2.19, 0.9]);
    rod.rotation.x = Math.PI / 2;

    // bed: high enough for someone to come out from under it
    const {bed} = this;
    r.add(bed);
    const [bx, bz] = [-1.42, -1.13];
    mesh(rbox(1.16, 0.15, 2.04, 0.02), dark, bed, [bx, 0.385, bz]);
    for (const lx of [-0.53, 0.53]) for (const lz of [-0.96, 0.96]) mesh(rbox(0.07, 0.32, 0.07, 0.01), dark, bed, [bx + lx, 0.16, bz + lz]);
    mesh(rbox(1.2, 0.72, 0.05, 0.03), dark, bed, [bx, 0.86, -2.17]);
    mesh(rbox(1.1, 0.2, 2.0, 0.06), linen, bed, [bx, 0.56, bz]);
    const pillow = mesh(pillowGeo(), linen, bed, [bx, 0.745, -1.86]);
    pillow.scale.set(1.12, 1.1, 1);
    const cover = mesh(duvet(1.62, 0, 4), std({color: '#45566b', bumpMap: T.weave([5, 5]), bumpScale: 0.5, roughness: 0.96, side: THREE.DoubleSide}), bed, [-2.07, 0.14, 0.02]);
    cover.rotation.y = Math.PI;

    // nightstand: lamp, clock, a glass of water
    const st = this.things;
    st.position.set(-0.6, 0, -1.94);
    r.add(st);
    mesh(rbox(0.44, 0.42, 0.4, 0.012), dark, st, [0, 0.27, 0]);
    mesh(rbox(0.48, 0.028, 0.44, 0.01), dark, st, [0, 0.494, 0]);
    mesh(rbox(0.38, 0.15, 0.02, 0.006), dark, st, [0, 0.37, 0.202]);
    mesh(new THREE.SphereGeometry(0.014, 12, 10), brass, st, [0, 0.37, 0.22]);
    mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.022, 32), brass, st, [-0.12, 0.519, -0.06]);
    mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 12), brass, st, [-0.12, 0.62, -0.06]);
    this.shade = std({color: '#e8d9bd', roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffb765', emissiveIntensity: 0});
    const cone = mesh(new THREE.LatheGeometry([[0.115, 0], [0.075, 0.17]].map(([a, b]) => new THREE.Vector2(a, b)), 48), this.shade, st, [-0.12, 0.69, -0.06]);
    cone.castShadow = false;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), this.lampGlow);
    bulb.position.set(-0.12, 0.75, -0.06);
    st.add(bulb);
    const cc = document.createElement('canvas');
    cc.width = 640;
    cc.height = 280;
    this.clock = cc.getContext('2d')!;
    this.clockMap = new THREE.CanvasTexture(cc);
    this.clockMap.colorSpace = THREE.SRGBColorSpace;
    this.clockMap.anisotropy = 8;
    const {radio} = this;
    mesh(rbox(0.17, 0.078, 0.06, 0.012), std({color: '#0c0c0e', roughness: 0.3, envMap: env, envMapIntensity: 0.5}), radio, [0, 0.043, 0]);
    this.red = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.0656), new THREE.MeshBasicMaterial({map: this.clockMap}));
    (this.red.material as THREE.MeshBasicMaterial).color.setScalar(2.6);
    this.red.position.set(0, 0.043, 0.0305);
    radio.add(this.red);
    radio.position.set(0.09, 0.508, -0.02);
    radio.rotation.y = 0.16;
    st.add(radio);
    const {glass} = this;
    const clear = new THREE.MeshStandardMaterial({color: '#cfe0ee', roughness: 0.04, transparent: true, opacity: 0.16, envMap: env, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false});
    mesh(new THREE.LatheGeometry([[0, 0.006], [0.027, 0.006], [0.0285, 0.012], [0.033, 0.115], [0.0318, 0.1155], [0.0275, 0.014], [0, 0.012]].map(([a, b]) => new THREE.Vector2(a, b)), 48), clear, glass, [0, 0, 0], false);
    const rings = new THREE.RingGeometry(0.0001, 0.0304, 64, 40);
    this.water0 = (rings.attributes.position.array as Float32Array).slice();
    this.water = mesh(rings, new THREE.MeshStandardMaterial({color: '#0b1a26', roughness: 0.03, metalness: 0.55, transparent: true, opacity: 0.72, envMap: env, envMapIntensity: 2.4, side: THREE.DoubleSide}), glass, [0, 0.078, 0], false);
    this.water.rotation.x = -Math.PI / 2;
    glass.position.set(-0.03, 0.508, 0.12);
    st.add(glass);

    // ---------------------------------------------------------------- the room under it
    const c = this.cellar;
    c.position.set(IN, DEEP, 0);
    x.add(c);
    const block = std({map: concrete([1.6, 1], false), bumpMap: concrete([1.6, 1], true), bumpScale: 2.2, color: '#8a8880', roughness: 0.95});
    const slab = std({map: concrete([1.3, 1.3], false), bumpMap: grit, bumpScale: 1.6, color: '#9a948a', roughness: 0.9});
    const D = -DEEP;
    box(4.3, 0.1, 4.4, [0, -0.05, 0], slab, c);
    box(4.3, D, 0.1, [0, D / 2 - 0.02, -2.1], block, c);
    box(0.1, D, 4.4, [-2.1, D / 2 - 0.02, 0], block, c);
    box(0.1, D, 4.4, [2.1, D / 2 - 0.02, 0], block, c);
    const words = mesh(new THREE.PlaneGeometry(2.72, 1.7), std({map: writing(), transparent: true, roughness: 1, emissive: '#fff', emissiveIntensity: 0}), c, [0.2, 1.2, -2.045], false);
    words.receiveShadow = true;
    this.strike = mesh(new THREE.PlaneGeometry(1.74, 0.27), std({map: scratch(), transparent: true, depthWrite: false, emissive: '#5a0a06', roughness: 0.8}), c, [-0.18, 0.745, -2.042], false);
    this.strike.renderOrder = 1;
    this.words = words.material as THREE.MeshStandardMaterial;
    // the chair
    const pale = std({map: T.planks([172, 146, 112], 37, [0.5, 1], 3), roughness: 0.6});
    const ch = new THREE.Group();
    ch.position.set(SEAT.x - IN, 0, SEAT.z);
    ch.rotation.y = 0.16;
    this.chair = ch;
    c.add(ch);
    mesh(rbox(0.42, 0.035, 0.42, 0.01), pale, ch, [0, 0.44, 0]);
    for (const lx of [-0.18, 0.18]) {
      mesh(rbox(0.036, 0.44, 0.036, 0.006), pale, ch, [lx, 0.22, 0.18]);
      mesh(rbox(0.036, 0.98, 0.036, 0.006), pale, ch, [lx, 0.49, -0.19]);
    }
    for (const y of [0.62, 0.76, 0.9]) mesh(rbox(0.36, 0.055, 0.018, 0.005), pale, ch, [0, y, -0.19]);
    mesh(rbox(0.34, 0.025, 0.025, 0.005), pale, ch, [0, 0.16, 0.18]);
    // the way up
    for (const z of [-1.29, -0.91]) {
      const rail = mesh(rbox(0.035, 2.42, 0.06, 0.006), dark, c, [-0.86, 1.16, z]);
      rail.rotation.z = 0.13;
    }
    for (let i = 0; i < 8; i++) {
      const y = 0.22 + i * 0.28;
      const rung = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.38, 10), dark, c, [-0.86 - (y - 1.16) * 0.131, y, -1.1]);
      rung.rotation.x = Math.PI / 2;
    }
    // the fourth camera, up in the corner
    const eye = new THREE.Group();
    eye.position.set(1.93, 1.98, 1.95);
    mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.07, 20), std({color: '#d9d9d6', roughness: 0.4}), eye).rotation.set(0.9, 0, 0.6);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), new THREE.MeshBasicMaterial({color: new THREE.Color('#ff2015').multiplyScalar(5)}));
    led.position.set(-0.02, 0.03, -0.045);
    eye.add(led);
    c.add(eye);
    // pictures of him, stuck to its wall
    ([[1.34, 0.66, 0.07], [1.6, 0.6, -0.09], [1.42, 0.36, -0.04]] as const).forEach(([px, py, a]) => {
      const rt = new THREE.WebGLRenderTarget(256, 256, {type: THREE.HalfFloatType, samples: 4});
      this.prints.push(rt);
      const card = new THREE.Group();
      card.position.set(px, py, -2.03);
      card.rotation.set(-0.05, 0, a);
      mesh(rbox(0.21, 0.25, 0.003, 0.001), std({color: '#d8d4c8', roughness: 0.6}), card);
      const im = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), std({map: rt.texture, color: new THREE.Color(5, 5, 5), roughness: 0.5}));
      im.position.set(0, 0.018, 0.0022);
      card.add(im);
      c.add(card);
    });

    // light that comes down through the gaps
    const sg = new THREE.BufferGeometry();
    const quads = 25 * 21;
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quads * 12), 3));
    sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(quads * 12), 3));
    sg.setIndex(Array.from({length: quads}, (_, q) => [0, 1, 2, 0, 2, 3].map((k) => q * 4 + k)).flat());
    sg.boundingSphere = new THREE.Sphere(v(), 1e4);
    this.shafts = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
    x.add(this.shafts);

    // ---------------------------------------------------------------- outside
    const y = this.yard;
    y.position.x = OUT;
    x.add(y);
    const siding = std({color: '#5d6872', bumpMap: T.grime(20, 8, [6, 1]), bumpScale: 0.5, roughness: 0.55, envMap: env, envMapIntensity: 0.18});
    const W = WINDOW;
    const [wx0, wx1] = [W.x - W.w / 2, W.x + W.w / 2];
    for (let i = 0; i < 17; i++) {
      const yy = 0.28 + i * 0.165;
      const parts = yy + 0.16 > W.y0 && yy < W.y1 ? [[-4, wx0], [wx1, 4]] : [[-4, 4]];
      for (const [a, b] of parts) {
        const m = mesh(rbox(b - a, 0.178, 0.022, 0.004), siding, y, [(a + b) / 2, yy + 0.08, 0.018]);
        m.rotation.x = 0.075;
      }
    }
    box(8, 0.3, 0.1, [0, 0.15, 0], slab, y);
    // the wall as seen from inside
    for (const [a, b, y0, y1] of [[-4, wx0, 0, 3], [wx1, 4, 0, 3], [wx0, wx1, 0, W.y0], [wx0, wx1, W.y1, 3]]) box(b - a, y1 - y0, 0.06, [(a + b) / 2, (y0 + y1) / 2, -0.04], paint, y);
    for (const xx of [wx0, W.x, wx1]) mesh(rbox(xx === W.x ? 0.032 : 0.09, W.y1 - W.y0 + 0.08, 0.09, 0.008), trim, this.sash, [xx, (W.y0 + W.y1) / 2, 0.01]);
    for (const yy of [W.y0, (W.y0 + W.y1) / 2 + 0.08, W.y1]) mesh(rbox(W.w + 0.09, yy === W.y0 || yy === W.y1 ? 0.09 : 0.032, 0.09, 0.008), trim, this.sash, [W.x, yy, 0.01]);
    mesh(rbox(W.w + 0.26, 0.04, 0.16, 0.01), trim, this.sash, [W.x, W.y0 - 0.05, 0.05]);
    y.add(this.sash);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.1), this.lit);
    pic.position.set(0.1, 1.6, -2.6);
    this.back = pic;
    y.add(pic);
    const sheer = std({color: '#8b8172', roughness: 0.95, side: THREE.DoubleSide, bumpMap: T.weave([8, 14]), bumpScale: 0.3, emissive: '#ff9c48', emissiveIntensity: 0.05});
    this.drapes = [-1, 1].map((s1) => new Curtain(sheer, y, [s1 < 0 ? wx0 - 0.05 : wx1 + 0.05, W.y1 + 0.06, -0.14], -s1, 1.42));
    // roof edge and gutter
    const shingle = std({color: '#23262c', bumpMap: T.grime(30, 3, [8, 4]), bumpScale: 2, roughness: 0.7, envMap: env, envMapIntensity: 0.12});
    const roof = mesh(new THREE.BoxGeometry(9, 0.06, 3.4), shingle, y, [0, 3.72, -0.98]);
    roof.rotation.x = 0.5;
    box(9, 0.03, 0.62, [0, 2.92, 0.28], trim, y);
    const gutter = mesh(new THREE.CylinderGeometry(0.07, 0.07, 9, 16, 1, true, -Math.PI / 2, Math.PI), std({color: '#aeb2b4', roughness: 0.35, metalness: 0.4, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.3}), y, [0, 2.95, 0.62]);
    gutter.rotation.z = Math.PI / 2;
    // front door and steps, off to the right
    const fd = swingDoor(std({color: '#3b2620', roughness: 0.4, envMap: env, envMapIntensity: 0.2}), brass, 0.92, 2.05);
    fd.position.set(2.66, 0.3, 0.05);
    y.add(fd);
    for (const xx of [1.68, 2.72]) mesh(rbox(0.1, 2.2, 0.08, 0.008), trim, y, [xx, 1.36, 0.04]);
    mesh(rbox(1.14, 0.1, 0.08, 0.008), trim, y, [2.2, 2.44, 0.04]);
    mesh(rbox(1.5, 0.15, 0.9, 0.01), slab, y, [2.2, 0.225, 0.5]);
    mesh(rbox(1.7, 0.15, 1.3, 0.01), slab, y, [2.2, 0.075, 0.7]);
    // hedge
    const leaf = std({color: '#1d2a20', roughness: 0.7, envMap: env, envMapIntensity: 0.12});
    const bush = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), leaf, 460);
    const m4 = new THREE.Matrix4();
    const q4 = new THREE.Quaternion();
    for (let i = 0; i < 460; i++) {
      const bx2 = lerp(-3.6, 1.25, R());
      const k = 0.035 + 0.05 * R();
      const up = Math.sqrt(R()) * (0.5 + 0.16 * n1(bx2 * 2.2, 5));
      bush.setMatrixAt(i, m4.compose(v(bx2, up + 0.04, 0.42 + (R() - 0.35) * 0.44 * (1.15 - up)), q4.setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), v(k * 1.5, k * 0.6, k)));
    }
    bush.castShadow = bush.receiveShadow = true;
    y.add(bush);
    // wet ground
    const gt = T.grime(12, 14, [5, 5]);
    const ground = mesh(new THREE.PlaneGeometry(16, 13), std({color: '#2a2f33', bumpMap: gt, bumpScale: 2.4, roughnessMap: gt, roughness: 0.75, envMap: env, envMapIntensity: 0.35}), y, [0, 0, 6.2]);
    ground.rotation.x = -Math.PI / 2;
    this.wet = new THREE.MeshBasicMaterial({map: smear(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false});
    const wet = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 4.2), this.wet);
    wet.rotation.x = -Math.PI / 2;
    wet.position.set(W.x, 0.006, 3.0);
    y.add(wet);
    // the street, for looking out of the window
    this.lights = new THREE.MeshBasicMaterial({color: '#000'});
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), new THREE.MeshBasicMaterial({map: street()}));
    sky.position.set(0, 4.2, 14);
    sky.rotation.y = Math.PI;
    this.far.add(sky);
    for (const xx of [-0.62, 0.62]) {
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), this.lights);
      lens.position.set(1.5 + xx, 0.72, 9.4);
      this.far.add(lens);
    }
    y.add(this.far);
    mesh(rbox(0.36, 0.27, 0.1, 0.02), std({color: '#2b1b12', roughness: 0.45, envMap: env, envMapIntensity: 0.25}), this.bag, [0, -0.17, 0]);
    const grip = mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 20, Math.PI), std({color: '#1a100b', roughness: 0.4}), this.bag, [0, -0.035, 0]);
    grip.scale.set(1.2, 0.8, 1);
    x.add(this.bag);

    // ---------------------------------------------------------------- the hall
    const k = this.corridor;
    k.position.x = HALL;
    x.add(k);
    const hf = T.planks([104, 72, 48], 19, [0.8, 2.4]);
    box(1.5, 0.1, 5.4, [0, -0.05, -1.9], std({map: hf, bumpMap: hf, bumpScale: 1, roughness: 0.4, envMap: env, envMapIntensity: 0.18}), k);
    box(1.5, 0.1, 4.5, [0, H + 0.05, -2.2], std({color: '#a8a49a', roughness: 0.95}), k);
    for (const s1 of [-1, 1]) {
      box(0.1, H, 4.4, [s1 * 0.72, H / 2, -2.2], paint, k);
      mesh(rbox(0.02, 0.12, 4.3, 0.005), trim, k, [s1 * 0.665, 0.06, -2.2]);
      box(1.2, H, 0.12, [s1 * 1.03, H / 2, 0.0], paint, k);
      mesh(rbox(0.09, 2.12, 0.16, 0.008), trim, k, [s1 * 0.44, 1.06, 0.0]);
    }
    box(1, H - 2.05, 0.12, [0, (H + 2.05) / 2, 0], paint, k);
    mesh(rbox(0.98, 0.09, 0.16, 0.008), trim, k, [0, 2.1, 0]);
    box(1.5, H, 0.1, [0, H / 2, -4.36], paint, k);
    const fd2 = swingDoor(std({color: '#3b2620', roughness: 0.4, envMap: env, envMapIntensity: 0.25}), brass, 0.94, 2.06);
    fd2.position.set(0.47, 0.01, -4.28);
    k.add(fd2);
    for (const xx of [-0.52, 0.52]) mesh(rbox(0.09, 2.15, 0.05, 0.008), trim, k, [xx, 1.07, -4.28]);
    mesh(rbox(1.13, 0.09, 0.05, 0.008), trim, k, [0, 2.12, -4.28]);
    const plate = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 28), brass, k, [-0.38, 1.24, -4.25]);
    plate.rotation.x = Math.PI / 2;
    this.thumb = mesh(rbox(0.014, 0.05, 0.02, 0.004), brass, k, [-0.38, 1.24, -4.236]);
    const mat = mesh(rbox(0.72, 0.014, 0.46, 0.005), std({color: '#3a332c', bumpMap: T.weave([8, 8]), bumpScale: 1.5, roughness: 1}), k, [0, 0.007, -3.88]);
    mat.castShadow = false;
    const runner = mesh(new THREE.BoxGeometry(0.7, 0.012, 2.6), std({map: T.plaid([1, 4]), color: '#7d5a52', roughness: 1}), k, [0, 0.006, -2.0]);
    runner.castShadow = false;
    for (const [fz, side] of [[-1.5, -1], [-2.9, 1]]) mesh(rbox(0.02, 0.42, 0.32, 0.005), dark, k, [side * 0.66, 1.52, fz]);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 28, 14, 0, 7, Math.PI / 2, Math.PI / 2), this.ceilingLight);
    dome.position.set(0, H - 0.005, -3.1);
    k.add(dome);

    // ---------------------------------------------------------------- weather and dust
    this.drops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0024, 0.34, 0.0024), new THREE.MeshBasicMaterial({color: '#a9bfe0', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false}), 900);
    // a drop right in front of the lens is as wide as a pole
    (this.drops.material as THREE.Material).onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n if (-mvPosition.z < 1.1) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);');
    };
    this.splash = new THREE.InstancedMesh(new THREE.SphereGeometry(0.007, 6, 5), new THREE.MeshBasicMaterial({color: '#7f93b0', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false}), 150);
    this.specks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0021, 6, 5), new THREE.MeshBasicMaterial({color: '#cfd8e6', transparent: true, opacity: 0.55, depthWrite: false}), 110);
    for (const o of [this.drops, this.splash, this.specks]) {
      o.frustumCulled = false;
      x.add(o);
    }

    // ---------------------------------------------------------------- the phone's camera app
    const screen = (map: THREE.Texture, w: number, h: number, at: [number, number, number]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), feedMaterial(map));
      m.position.set(...at);
      m.visible = false;
      s.phone.group.add(m);
      return m;
    };
    this.owned = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(396, 384, {type: THREE.HalfFloatType, samples: 4}));
    const pw = 0.0725 / 900;
    const place = (cx: number, cy: number): [number, number, number] => [(cx - 450) * pw, (960 - cy) * pw, 0.0047];
    this.tiles = [0, 1, 2, 3].map((i) => screen(i < 3 ? this.owned[i].texture : this.live.texture, 396 * pw, 384 * pw, place(i % 2 ? 666 : 234, i > 1 ? 940 : 480)));
    this.tiles[3].material.uniforms.uFit.value.set(1, 0.545, 0, 0.27);
    this.big = screen(this.live.texture, 852 * pw, 1240 * pw, place(450, 872));
    this.big.material.uniforms.uFit.value.set(1, 0.819, 0, 0.09);
    this.big.material.uniforms.uLines.value = 90;

    for (const o of x.children) o.visible = false;
  }
  readonly strike: THREE.Mesh;
  readonly words: THREE.MeshStandardMaterial;
  readonly chair: THREE.Group;
  readonly back: THREE.Mesh;

  /** Lamp on the nightstand, 0..1. */
  lamp(k: number) {
    this.lampGlow.color.set('#ffd9a0').multiplyScalar(0.02 + 7 * k);
    this.shade.emissiveIntensity = 1.5 * k;
  }
  time(hhmm: string, colon: boolean) {
    const {canvas} = this.clock;
    T.drawClock(this.clock, canvas.width, canvas.height, hhmm, colon);
    this.clockMap.needsUpdate = true;
  }
  /** Opens the boards under the bed downward, in radians. */
  open(a: number, sink = 0) {
    this.hatch.rotation.z = -a;
    this.hatch.position.y = -sink;
  }
  /** Rings in the glass when the phone buzzes. */
  ripple(a: number, ph: number) {
    const p = this.water.geometry.attributes.position as THREE.BufferAttribute;
    const o = this.water0;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(o[i * 3], o[i * 3 + 1]) / 0.0304;
      p.setZ(i, a * (Math.cos(r * 13 - ph) * (1 - r * 0.45) + 0.3 * Math.cos(r * 24 - ph * 1.7)));
    }
    p.needsUpdate = true;
    this.water.geometry.computeVertexNormals();
  }

  /** Light from `from` falling through every gap in the floor, as visible sheets in the dusty air below. */
  shine(from: V3, color: THREE.ColorRepresentation, k: number, wide = 1.1) {
    this.shafts.visible = k > 0;
    if (k <= 0) return;
    const {position: P, color: C} = this.shafts.geometry.attributes as Record<string, THREE.BufferAttribute>;
    const c = new THREE.Color(color).multiplyScalar(k);
    const lx = from.x - IN;
    const deep = (from.y - DEEP - 0.02) / (from.y + 0.02);
    const top = -0.024;
    let n = 0;
    const put = (gx: number, z: number, down: boolean, dim: number) => {
      const far = Math.exp(-(((z - from.z) / wide) ** 2) - ((gx - lx) / wide) ** 2) * dim * (down ? 0.12 : 1);
      P.setXYZ(n, IN + (down ? lx + (gx - lx) * deep : gx), down ? DEEP + 0.02 : top, down ? from.z + (z - from.z) * deep : z);
      C.setXYZ(n++, c.r * far, c.g * far, c.b * far);
    };
    for (let i = 0; i < 25; i++) {
      const a = boardX(i) + (PITCH - 0.014) / 2;
      const b = boardX(i + 1) - (PITCH - 0.014) / 2;
      const w = 0.6 + 0.8 * n2(i * 1.7, 3, 2);
      for (const gx of [a, b])
        for (let j = 0; j < 8; j++) {
          const [z0, z1] = [lerp(-2.1, 2.1, j / 8), lerp(-2.1, 2.1, (j + 1) / 8)];
          put(gx, z0, false, 0.5 * w);
          put(gx, z1, false, 0.5 * w);
          put(gx, z1, true, 0.5 * w);
          put(gx, z0, true, 0.5 * w);
        }
      for (let j = 0; j < 5; j++) {
        const z = -1.4 + j * 0.7;
        put(a, z, false, w);
        put(b, z, false, w);
        put(b, z, true, w);
        put(a, z, true, w);
      }
    }
    P.needsUpdate = C.needsUpdate = true;
  }

  rain(t: number, at: V3, k = 1) {
    const R = rng(8);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.03, 0, 0.055));
    const one = v(1, 1, 1);
    this.drops.visible = this.splash.visible = true;
    this.drops.count = Math.round(900 * k);
    for (let i = 0; i < 900; i++) {
      const [a, b, c, d] = [R(), R(), R(), R()];
      const y = 5 - ((t * (8 + 1.6 * d) + c * 5) % 5);
      this.drops.setMatrixAt(i, m.compose(v(at.x + (a - 0.5) * 6 - y * 0.055, y, at.z + (b - 0.5) * 5), q, one));
    }
    // each splash lives for three frames
    const f = Math.floor(t * 10);
    for (let i = 0; i < 150; i++) {
      const u = (t * 10 - f + i * 0.37) % 1;
      const S = rng(i * 71 + Math.floor(t * 10 + i * 0.37));
      const [a, b, c] = [S(), S(), S()];
      this.splash.setMatrixAt(i, m.compose(v(at.x + (a - 0.5) * 5, 0.012 + 0.09 * u * (1 - u) * 4 * c, at.z + (b - 0.5) * 6), q, v(1, 1.4, 1).multiplyScalar(1 - u * 0.7)));
    }
    this.drops.instanceMatrix.needsUpdate = this.splash.instanceMatrix.needsUpdate = true;
  }
  /** Specks of dust floating in a box around a point. A step at `fall.t0` shakes some loose from the boards. */
  dust(t: number, at: V3, size: V3, fall?: {t0: number; at: V3}) {
    const R = rng(21);
    const m = new THREE.Matrix4();
    this.specks.visible = true;
    for (let i = 0; i < 110; i++) {
      const [a, b, c] = [R(), R(), R()];
      const w = (q: number, sp: number) => ((((q + t * sp) % 1) + 1) % 1) - 0.5;
      const k = 0.5 + R() * 1.1;
      const u = fall ? t - fall.t0 - 0.35 * b : -1;
      if (fall && i < 70 && u > 0) m.makeScale(k * 1.5, k * 1.5, k * 1.5).setPosition(fall.at.x + (a - 0.5) * 0.4, -0.03 - 0.22 * u - 0.55 * u * u, fall.at.z + (c - 0.5) * 0.4);
      else m.makeScale(k, k, k).setPosition(at.x + w(a, 0.008) * size.x + 0.02 * n1(t * 0.5, i), at.y + w(b, -0.012) * size.y, at.z + w(c, 0.006) * size.z);
      this.specks.setMatrixAt(i, m);
    }
    this.specks.instanceMatrix.needsUpdate = true;
  }
}

const built = new WeakMap<Stage, House>();
export const house = (s: Stage) => {
  let h = built.get(s);
  if (!h) built.set(s, (h = new House(s)));
  return h;
};

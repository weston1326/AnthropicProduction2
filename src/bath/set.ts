import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Figure, Tube, type Build} from '../three/figure';
import {mesh, rbox, std} from '../three/room';
import type {Stage} from '../three/stage';
import * as T from '../three/textures';
import {fbm, lerp, rng, ss, v} from '../three/util';
import {Bath} from './bath';
import {Candles} from './candles';
import {Llorona} from './her';
import {glazed, GLASS, Pane, tiles} from './pane';
import {River} from './river';

// Your hallway at night. The bathroom door stands in the plane z = 0, the hall runs away from it along +z.

const W = 0.78; // half the width of the hall
const H = 2.5;
const LONG = 6.4;
const DOOR = {x: 0.43, h: 2.05};

const YOU: Build = {color: '#e9e4da', head: [0.152, 0.17, 0.156], neck: 0.06, torso: 0.5, hip: 0.94, thigh: 0.47, shin: 0.47, upper: 0.32, fore: 0.3, hand: 0.098, finger: 1, shoulder: 0.1, r: 0.03, eye: [0.29, 0.39, 0.05]};
/** A head shorter than you. That matters. */
const MOM: Build = {...YOU, color: '#e6d9c8', head: [0.15, 0.162, 0.152], neck: 0.04, torso: 0.42, hip: 0.74, thigh: 0.37, shin: 0.37, upper: 0.26, fore: 0.25, hand: 0.088};
const plain = (b: Build) => {
  const f = new Figure(b);
  f.refine();
  f.glasses.visible = f.crack.visible = f.hat.visible = false;
  return f;
};

/** Mom, for the family photos: dark hair in a bun, earrings, a red dress with flowers. */
const mother = (grey = false) => {
  const f = plain(MOM);
  const hair = std({color: grey ? '#8d8b88' : '#1a1210', roughness: 0.5});
  const [hx, hy, hz] = MOM.head;
  const cap = mesh(new THREE.SphereGeometry(1, 60, 40, 0, Math.PI * 2, 0, 1.52), hair, f.head, [0, 0.006, -0.012]);
  cap.scale.set(hx * 1.07, hy * 1.09, hz * 1.07);
  cap.rotation.x = -0.62;
  const bun = mesh(new THREE.SphereGeometry(0.064, 30, 22), hair, f.head, [0, hy * 0.86, -hz * 0.78]);
  bun.scale.y = 0.85;
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.02, 0.0035, 8, 24), std({color: '#d9a441', metalness: 0.8, roughness: 0.3}), f.head, [s * hx * 0.98, -hy * 0.34, 0.01]);
  const cloth = T.tex(256, 256, (g, w, h) => {
    g.fillStyle = grey ? '#2d3550' : '#8f1f24';
    g.fillRect(0, 0, w, h);
    const R = rng(6);
    for (let i = 0; i < 30; i++) {
      const [x, y] = [R() * w, h * (0.72 + 0.26 * R())];
      for (let k = 0; k < 5; k++) {
        g.fillStyle = ['#f3e9d4', '#e8a13a', '#d9587a'][i % 3];
        g.beginPath();
        g.ellipse(x + Math.cos(k * 1.257) * 6, y + Math.sin(k * 1.257) * 6, 5, 4, k, 0, 7);
        g.fill();
      }
    }
  });
  const pts = [[0.06, 0.0], [0.085, -0.05], [0.1, -0.16], [0.085, -0.34], [0.15, -0.6], [0.24, -0.95]].map(([r, y]) => new THREE.Vector2(r, y + MOM.hip + MOM.torso));
  mesh(new THREE.LatheGeometry(pts, 48), std({map: cloth, side: THREE.DoubleSide}), f.group);
  return f;
};

/** Takes the family pictures with the same stick people: [you and Mom, you as a child, only Mom, grandmother]. */
const photos = (s: Stage) => {
  const {r} = s;
  const scene = new THREE.Scene();
  const [mom, gran, you] = [mother(), mother(true), plain(YOU)];
  const wall = T.tex(64, 64, (g, w, h) => T.pixels(g, w, h, (x, y) => 0.8 + 0.1 * fbm(x / 20, y / 20, 2)));
  const back = mesh(new THREE.PlaneGeometry(6, 5), std({map: wall, color: '#5f9a93'}), scene, [0, 1.2, -0.8]);
  scene.add(mom.group, gran.group, you.group, new THREE.HemisphereLight('#fff2df', '#8a6a4a', 1.5));
  const sun = new THREE.DirectionalLight('#ffe2b8', 2.6);
  sun.position.set(-1.5, 3, 3);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(22, 0.8, 0.1, 30);
  const shot = (place: () => void, at: [number, number], d: number) => {
    for (const f of [mom, gran, you]) f.group.visible = false;
    place();
    cam.position.set(at[0], at[1] + 0.05, d);
    cam.lookAt(at[0], at[1], 0);
    const rt = new THREE.WebGLRenderTarget(480, 600, {type: THREE.UnsignedByteType, samples: 4, colorSpace: THREE.SRGBColorSpace});
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.setRenderTarget(rt);
    r.render(scene, cam);
    r.setRenderTarget(null);
    r.toneMapping = THREE.NoToneMapping;
    return rt;
  };
  const glad = {happy: 1};
  const all = [
    shot(() => {
      you.pose({at: [0.17, 0, 0], yaw: -0.15, head: [0.1, 0.05, 0.1], R: {to: [-0.3, 1.1, 0.1]}, eyes: glad});
      mom.pose({at: [-0.17, 0, 0.1], yaw: 0.15, head: [0.05, -0.08, -0.12], L: {to: [0.3, 0.95, -0.05]}, eyes: glad});
    }, [0, 1.25], 2.7),
    shot(() => {
      you.pose({at: [0.14, -0.62, 0.2], yaw: -0.1, head: [0, -0.1, 0.16], eyes: glad});
      mom.pose({at: [-0.1, 0, -0.05], yaw: 0.1, lean: 0.1, head: [0.15, 0.2, -0.16], L: {to: [0.3, 0.62, 0.26]}, R: {to: [-0.05, 0.6, 0.3]}, eyes: glad});
    }, [0, 1.05], 2.5),
    shot(() => {
      back.material = std({map: wall, color: '#c98f4e'});
      mom.pose({at: [0, 0, 0], yaw: 0.16, head: [-0.06, 0.02, 0.06], eyes: glad});
    }, [0, 1.3], 1.75),
    shot(() => {
      back.material = std({map: wall, color: '#8a7f72'});
      gran.pose({at: [0, 0, 0], yaw: -0.14, lean: 0.1, head: [0.1, 0.02, 0], eyes: {happy: 0.6}});
    }, [0, 1.27], 1.75),
  ];
  // Mom's picture once more as a canvas, for the chat
  const px = new Uint8Array(480 * 600 * 4);
  r.readRenderTargetPixels(all[2], 0, 0, 480, 600, px);
  const face = document.createElement('canvas');
  face.width = face.height = 300;
  const g = face.getContext('2d')!;
  const im = g.createImageData(480, 600);
  for (let y = 0; y < 600; y++) im.data.set(px.subarray((599 - y) * 1920, (600 - y) * 1920), y * 1920);
  g.putImageData(im, -90, -130);
  return {prints: all.map((t) => t.texture), face};
};

// ---------------------------------------------------------------- the altar

const CANDLES: [number, number, number][] = [[0.6, 0.15, 2.02], [0.69, 0.11, 2.2], [0.58, 0.13, 2.38], [0.68, 0.16, 2.58]]; // x, height of the glass, z
const TABLE = 0.8;

class Altar {
  readonly group = new THREE.Group();
  /** middle of the flames */
  readonly at = v(0.6, 1.02, 2.3);
  readonly candles: Candles;

  constructor(prints: THREE.Texture[], env: THREE.Texture | null) {
    const g = this.group;
    this.candles = new Candles(CANDLES, TABLE, env);
    const wood = std({map: T.planks([72, 40, 22], 8, [0.5, 0.5]), roughness: 0.5});
    mesh(rbox(0.34, 0.035, 1.0, 0.008), wood, g, [W - 0.17, TABLE - 0.02, 2.3]);
    for (const z of [1.84, 2.76]) for (const x of [W - 0.31, W - 0.04]) mesh(rbox(0.035, TABLE - 0.03, 0.035, 0.005), wood, g, [x, (TABLE - 0.03) / 2, z]);
    // a white cloth with a cut edge
    const lace = T.tex(1024, 256, (c, w, h) => {
      c.fillStyle = '#e9e2d2';
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'destination-out';
      for (let i = 0; i <= 16; i++) {
        c.beginPath();
        c.ellipse((i + 0.5) * 64, h + 6, 15, 30, 0, 0, 7);
        c.fill();
        for (const [x, y, q] of [[32, 205, 7], [14, 178, 4], [50, 178, 4], [32, 160, 5], [32, 118, 9], [10, 120, 3], [54, 120, 3]]) {
          c.beginPath();
          c.ellipse(i * 64 + x, y, q, q * 1.3, 0, 0, 7);
          c.fill();
        }
      }
    });
    const cloth = std({map: lace, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95});
    mesh(rbox(0.345, 0.004, 0.86, 0.002), std({color: '#d9d2c2', roughness: 0.95, bumpMap: T.weave([8, 20]), bumpScale: 0.6}), g, [W - 0.173, TABLE, 2.3]);
    const fall = mesh(new THREE.PlaneGeometry(0.86, 0.2), cloth, g, [W - 0.347, TABLE - 0.098, 2.3]);
    fall.rotation.y = -Math.PI / 2;
    g.add(this.candles.group);
    // grandmother, and marigolds in a clay pot
    const gold = std({color: '#8a6428', metalness: 0.7, roughness: 0.38, envMap: env, envMapIntensity: 0.4});
    const portrait = new THREE.Group();
    mesh(rbox(0.2, 0.25, 0.018, 0.006), gold, portrait);
    mesh(new THREE.PlaneGeometry(0.16, 0.2), std({map: prints[3], roughness: 0.4}), portrait, [0, 0, 0.0095], false);
    portrait.position.set(W - 0.07, TABLE + 0.13, 2.3);
    portrait.rotation.set(0, -Math.PI / 2, 0);
    portrait.rotateX(-0.14);
    g.add(portrait);
    const petal = new THREE.SphereGeometry(1, 7, 5);
    const R = rng(14);
    for (const [px, pz, n] of [[0.67, 1.9, 7], [0.66, 2.72, 7]]) {
      mesh(new THREE.LatheGeometry([[0.028, 0], [0.045, 0.03], [0.048, 0.06], [0.034, 0.09], [0.04, 0.1]].map(([a, b]) => new THREE.Vector2(a, b)), 30), std({color: '#8a4526', roughness: 0.8, side: THREE.DoubleSide}), g, [px, TABLE + 0.004, pz]);
      const list: THREE.BufferGeometry[] = [];
      for (let i = 0; i < n; i++) {
        const c = v(px + (R() - 0.5) * 0.1, TABLE + 0.13 + R() * 0.07, pz + (R() - 0.5) * 0.12);
        const size = 0.019 + R() * 0.008;
        for (let k = 0; k < 46; k++) {
          const a = k * 2.39996;
          const y = 1 - (k / 46) * 1.5;
          const q = Math.sqrt(Math.max(0, 1 - y * y));
          const d = v(Math.cos(a) * q, y, Math.sin(a) * q);
          const e = petal.clone().scale(size * 0.3, size * 0.42, size * 0.07);
          e.rotateX(-0.7); // ruffled
          e.lookAt(d);
          list.push(e.translate(c.x + d.x * size, c.y + d.y * size * 0.8, c.z + d.z * size));
        }
      }
      mesh(mergeGeometries(list), std({color: '#ffb31a', roughness: 0.9}), g);
    }
  }
}

// ---------------------------------------------------------------- the hall

export class Hall {
  readonly group = new THREE.Group();
  readonly door = new THREE.Group();
  readonly handle = new THREE.Group();
  readonly pane = new Pane();
  readonly altar: Altar;
  /** terracotta tiles: colour and relief */
  readonly clay: [THREE.CanvasTexture, THREE.CanvasTexture];

  constructor(env: THREE.Texture | null, prints: THREE.Texture[]) {
    const g = this.group;
    // painted plaster: turquoise above, darker below, chipped and stained
    const paint = (top: [number, number, number], low: [number, number, number]) =>
      T.tex(1024, 1024, (c, w, h) => {
        const im = c.createImageData(w, h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const line = (1 - y / h) * H;
            const a = fbm(x / 130, y / 130, 3, 5);
            const b = fbm(x / 22, y / 46, 8, 3);
            const base = line > 1.06 ? top : low;
            let k = 0.72 + 0.42 * a + 0.12 * (b - 0.5) - 0.25 * ss(2.1, 2.5, line) - 0.2 * ss(0.5, 0, line);
            if (Math.abs(line - 1.06) < 0.012) k *= 1.5;
            const chip = 0.55 * ss(0.735, 0.75, fbm(x / 30, y / 26, 21, 4) + 0.07 * ss(0.7, 0, line));
            const o = (y * w + x) * 4;
            for (let i = 0; i < 3; i++) im.data[o + i] = lerp(base[i] * k, [150, 138, 120][i] * (0.6 + 0.4 * b), chip);
            im.data[o + 3] = 255;
          }
        c.putImageData(im, 0, 0);
      });
    const plaster = paint([58, 112, 108], [30, 62, 66]);
    const bump = T.grime(30, 5, [1, 1]);
    const wall = (w: number) => {
      const map = plaster.clone();
      map.repeat.set(w / 2.5, 1);
      map.needsUpdate = true;
      return std({map, bumpMap: bump, bumpScale: 1.2, roughness: 0.82});
    };
    const side = wall(LONG);
    for (const s of [-1, 1]) {
      const m = mesh(new THREE.PlaneGeometry(LONG, H), side, g, [s * W, H / 2, LONG / 2]);
      m.rotation.y = (-s * Math.PI) / 2;
      mesh(rbox(0.018, 0.13, LONG, 0.004), std({color: '#231712', roughness: 0.6}), g, [s * (W - 0.009), 0.065, LONG / 2]);
    }
    const end = wall(2 * W);
    // wider and higher than the hall, or the lamp behind it shines through the corners
    for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(W - DOOR.x + 0.5, H + 0.5, 0.1), end, g, [s * ((W + DOOR.x) * 0.5 + 0.25), H / 2 + 0.25, -0.05]);
    mesh(new THREE.BoxGeometry(2 * DOOR.x, H - DOOR.h + 0.5, 0.1), end, g, [0, (H + DOOR.h) / 2 + 0.25, -0.05]);
    const lid = mesh(new THREE.PlaneGeometry(2 * W, LONG), std({color: '#3a3a36', roughness: 1, bumpMap: bump, bumpScale: 1}), g, [0, H, LONG / 2]);
    lid.rotation.x = Math.PI / 2;
    const beam = std({map: T.planks([58, 34, 20], 3, [1, 0.3], 3), roughness: 0.75});
    for (const z of [0.9, 2.3, 3.7, 5.1]) mesh(rbox(2 * W, 0.14, 0.12, 0.012), beam, g, [0, H - 0.07, z]);

    const R = rng(3);
    const clay = tiles(4, 1024, '#1b1512', (c, x, y, size) => {
      const l = 0.7 + 0.5 * R();
      c.fillStyle = `rgb(${150 * l},${74 * l * (0.9 + 0.2 * R())},${42 * l})`;
      c.fillRect(x, y, size, size);
      for (let i = 0; i < 90; i++) {
        c.fillStyle = `rgba(${R() > 0.5 ? '255,190,130' : '30,10,5'},${R() * 0.13})`;
        c.beginPath();
        c.ellipse(R() * size, R() * size, 4 + R() * 34, 4 + R() * 26, R() * 3, 0, 7);
        c.fill();
      }
    }, 0.022);
    this.clay = clay;
    for (const m of clay) m.repeat.set((2 * W) / 1.24, LONG / 1.24);
    const floor = mesh(new THREE.PlaneGeometry(2 * W, LONG), this.pane.floor(glazed(clay, {roughness: 0.42, bumpScale: 1.6})), g, [0, 0, LONG / 2]);
    floor.rotation.x = -Math.PI / 2;

    // the door: old dark wood around the frosted glass
    const wood = std({map: T.planks([92, 50, 28], 11, [0.45, 0.45], 5), roughness: 0.42, bumpMap: T.grime(50, 4, [1, 3]), bumpScale: 0.5, envMap: env, envMapIntensity: 0.05, shadowSide: THREE.FrontSide}); // the back of the door casts the shadow: its front is too close to the thin edges on it
    const [x0, y0, x1, y1] = GLASS;
    const {door} = this;
    door.position.set(-DOOR.x, 0, 0);
    const slab = (ax: number, ay: number, bx: number, by: number, deep = 0.042) => mesh(rbox(bx - ax, by - ay, deep, 0.004), wood, door, [(ax + bx) / 2 + DOOR.x, (ay + by) / 2, -0.006]);
    const [L, B, TOP] = [DOOR.x - 0.004, 0.014, DOOR.h - 0.006];
    // laid over each other so that no edge faces the lamp: it would glow right through the wood
    slab(-L, y0 - 0.005, x0, y1 + 0.005);
    slab(x1, y0 - 0.005, L, y1 + 0.005);
    slab(-L, B, L, y0, 0.04);
    slab(-L, y1, L, TOP, 0.04);
    const bead = (ax: number, ay: number, bx: number, by: number) => mesh(rbox(Math.abs(bx - ax) + 0.014, Math.abs(by - ay) + 0.014, 0.012, 0.005), wood, door, [(ax + bx) / 2 + DOOR.x, (ay + by) / 2, 0.018]);
    bead(x0, y0, x0, y1);
    bead(x1, y0, x1, y1);
    bead(x0, y0, x1, y0);
    bead(x0, y1, x1, y1);
    mesh(rbox(0.52, 0.2, 0.012, 0.005), wood, door, [DOOR.x, 0.185, 0.018]);
    mesh(rbox(0.47, 0.15, 0.014, 0.006), wood, door, [DOOR.x, 0.185, 0.021]);
    const brass = std({color: '#8f6a34', metalness: 0.9, roughness: 0.34, envMap: env, envMapIntensity: 0.35});
    // a lever handle on a long plate with a keyhole
    const {handle} = this;
    handle.position.set(DOOR.x + 0.376, 1.02, 0.02);
    mesh(rbox(0.042, 0.23, 0.007, 0.004), brass, door, [DOOR.x + 0.376, 0.985, 0.017]);
    const hole = std({color: '#020202', roughness: 1});
    mesh(new THREE.CircleGeometry(0.0055, 20), hole, door, [DOOR.x + 0.376, 0.93, 0.0212], false);
    mesh(new THREE.PlaneGeometry(0.0055, 0.017), hole, door, [DOOR.x + 0.376, 0.921, 0.0212], false);
    const stem = mesh(new THREE.CylinderGeometry(0.0095, 0.0115, 0.045, 24), brass, handle, [0, 0, 0.02]);
    stem.rotation.x = Math.PI / 2;
    const lever = new Tube(26, 18, 5);
    lever.set(Array.from({length: 26}, (_, i) => v(0.004 - (i / 25) * 0.108, -0.004 * Math.sin((i / 25) * 3.1) + 0.007 * ss(0.7, 1, i / 25), 0.043 + 0.004 * Math.sin((i / 25) * 3.1))), (u) => 0.0092 - 0.0022 * u + 0.0016 * ss(0.85, 1, u));
    mesh(lever.geo, brass, handle);
    door.add(handle);
    this.pane.mesh.position.set(DOOR.x, (y0 + y1) / 2, 0);
    door.add(this.pane.mesh);
    // the gap under the door has its own light: the lamp's shadow map is too coarse for a slit that thin
    mesh(new THREE.BoxGeometry(2 * DOOR.x, 0.03, 0.02), new THREE.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false}), door, [DOOR.x, 0.012, -0.006]);
    g.add(door);
    const frame = std({map: T.planks([70, 38, 22], 17, [0.3, 0.6], 3), roughness: 0.5});
    for (const s of [-1, 1]) mesh(rbox(0.085, DOOR.h + 0.085, 0.03, 0.008), frame, g, [s * (DOOR.x + 0.042), (DOOR.h + 0.085) / 2, 0.012]);
    mesh(rbox(2 * DOOR.x + 0.2, 0.09, 0.034, 0.008), frame, g, [0, DOOR.h + 0.045, 0.014]);
    const slit = mesh(new THREE.PlaneGeometry(2 * DOOR.x, 0.016), this.pane.slit(), g, [0, 0.008, -0.03], false);
    slit.receiveShadow = false;

    // family pictures on the left wall
    const frames = [std({color: '#5b3a1c', roughness: 0.45}), std({color: '#8a6428', metalness: 0.7, roughness: 0.4, envMap: env, envMapIntensity: 0.35}), std({color: '#1c1512', roughness: 0.4})];
    ([[1.25, 1.62, 0.3, 0.375, 0, 0, 0.02], [1.72, 1.5, 0.2, 0.25, 2, 1, -0.03], [2.2, 1.68, 0.26, 0.325, 1, 2, 0.01], [2.68, 1.5, 0.22, 0.275, 0, 3, -0.02], [3.2, 1.62, 0.3, 0.375, 0, 1, 0.025]] as const).forEach(([z, y, w, h, f, p, roll]) => {
      const o = new THREE.Group();
      mesh(rbox(w + 0.05, h + 0.05, 0.022, 0.007), frames[f], o);
      mesh(new THREE.PlaneGeometry(w + 0.004, h + 0.004), std({color: '#d8cfbd', roughness: 0.9}), o, [0, 0, 0.0115], false);
      mesh(new THREE.PlaneGeometry(w - 0.03, h - 0.03), std({map: prints[p], roughness: 0.28, envMap: env, envMapIntensity: 0.06}), o, [0, 0, 0.0125], false);
      o.position.set(-W + 0.012, y, z);
      o.rotation.y = Math.PI / 2;
      o.rotateZ(roll);
      g.add(o);
    });
    this.altar = new Altar(prints, env);
    g.add(this.altar.group);
  }
}

// ---------------------------------------------------------------- everything this video adds to the stage

export class Set {
  readonly you = plain(YOU);
  readonly her: Llorona;
  readonly hall: Hall;
  readonly bath: Bath;
  readonly river: River;
  /** Mom's picture for the chat. */
  readonly face: HTMLCanvasElement;

  constructor(s: Stage) {
    const {prints, face} = photos(s);
    this.face = face;
    this.her = new Llorona(s.room.env);
    this.hall = new Hall(s.room.env, prints);
    this.bath = new Bath(s.room.env, this.hall.clay);
    this.river = new River(s.room.env);
    s.extra.add(this.hall.group, this.bath.group, this.river.group, this.her.f.group, this.you.group);
    for (const o of s.extra.children) o.visible = false; // built in the middle of a frame, after the stage hid everything
  }
}

const made = new WeakMap<Stage, Set>();
/** Builds this video's set the first time a shot asks for it. */
export const set = (s: Stage) => {
  let p = made.get(s);
  if (!p) made.set(s, (p = new Set(s)));
  return p;
};

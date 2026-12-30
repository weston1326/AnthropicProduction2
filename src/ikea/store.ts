import * as THREE from 'three';
import {Figure, Tube, type Build, type Eyes} from '../three/figure';
import {mesh, rbox, std} from '../three/room';
import type {Stage} from '../three/stage';
import * as T from '../three/textures';
import {clamp, fbm, lerp, n1, rng, ss, v, type V3} from '../three/util';
import {Doll, grain, join, PINE, pine, sawmill, woodenHand, WoodHand} from './wood';

// The store, in metres. One row of wardrobes stands along x with its doors on the plane z = 0; the aisle is in front, at z > 0.
// Yours is at x = 0. Erik's is on the left of it, at x = -1, then Klara's, then Billy, who is a bookcase.

type P2 = [number, number];

export const MAN: Build = {color: '#e9e4da', head: [0.152, 0.17, 0.156], neck: 0.06, torso: 0.5, hip: 0.94, thigh: 0.47, shin: 0.47, upper: 0.32, fore: 0.3, hand: 0.098, finger: 1, shoulder: 0.1, r: 0.03, eye: [0.29, 0.39, 0.05]};

export const H = 2.24;
export const D = 0.6;
/** What you stand on in there. */
export const BASE = 0.09;
const LEAF = 0.488;
/** The other side of the aisle. */
export const ACROSS = 2.75;
/** The height of the `i`th gap between the slats, 1 to 16. */
export const slot = (i: number) => 1.0 + 0.066 * i;
/** The knot hole between you and Erik: how high and how deep. */
export const HOLE = {y: 1.752, z: -0.47, r: 0.034};
/** Handles sit as high as a face, so that a tag and somebody behind the slats fit into one picture. */
export const HANDLE = {y: 1.36};
/** Where a tag hangs from, on the door at `x`. */
export const hook = (x: number) => v(x - 0.028, HANDLE.y - 0.075, 0.046);
/** The poster hangs on a wall of its own, the entrance stands in its own car park. */
export const WALL = 40;
/** Half the width of that wall: something may look round it. */
export const EDGE = 0.56;
export const LOT = 80;
export const lot = (x: number, y: number, z: number) => v(LOT + x, y, z);

export const BLUE = '#0b4ea2';
export const GOLD = '#ffd21a';

// ---------------------------------------------------------------- printed things

const letters = (g: CanvasRenderingContext2D, px: number, s: string, x: number, y: number, font = '900 expanded', max?: number) => {
  g.font = `${font} ${px}px Archivo`;
  g.fillText(s, x, y, max);
};
const speckle = (g: CanvasRenderingContext2D, w: number, h: number, seed: number, k = 0.08) => {
  const R = rng(seed);
  for (let i = 0; i < 4200; i++) {
    g.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '60,50,30'},${k * R()})`;
    g.fillRect(R() * w, R() * h, 1 + R() * 4, 1 + R() * 3);
  }
};

/** What hangs on the furniture. A price tag, only that the price is a year. */
const CARD = {w: 0.118, h: 0.165};
const printed = (draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) =>
  T.tex(708, 990, (g, w, h) => {
    g.fillStyle = '#f6f3ec';
    g.fillRect(0, 0, w, h);
    g.fillStyle = GOLD;
    g.fillRect(0, 0, w, 150);
    g.fillStyle = '#17140f';
    g.beginPath();
    g.arc(w / 2, 74, 30, 0, 7);
    g.fill();
    g.fillStyle = '#121212';
    g.textAlign = 'left';
    draw(g, w, h);
    speckle(g, w, h, 5);
  });
const label = (name: string, what: string, year: string) =>
  printed((g, w) => {
    letters(g, name.length > 5 ? 172 : 214, name, 52, 372, '900', w - 90);
    letters(g, 74, what, 56, 478, '500');
    g.fillRect(56, 540, w - 112, 7);
    letters(g, 226, `${year}.–`, 48, 806, '800', w - 80);
    letters(g, 46, 'LAST ONE', 56, 920, '800');
  });
/** The one that is still empty. `dots` turns the name somebody wrote on it into a product name. */
const form = (name: string, dots: number) =>
  printed((g, w) => {
    letters(g, 44, 'NAME', 56, 214, '700');
    g.fillStyle = 'rgba(20,20,20,.55)';
    g.fillRect(56, 520, w - 112, 5);
    g.fillStyle = '#121212';
    letters(g, 74, 'wardrobe', 56, 622, '500');
    g.fillStyle = '#d3231c';
    g.beginPath();
    g.roundRect(52, 704, 404, 170, 16);
    g.fill();
    g.fillStyle = '#fff';
    letters(g, 136, 'NEW', 78, 838, '900');
    // pencil: every stroke gone over a few times
    const R = rng(4);
    g.fillStyle = 'rgba(44,44,52,.5)';
    g.font = '400px "Gochi Hand"';
    g.textAlign = 'center';
    for (let i = 0; i < 5; i++) g.fillText(name, w / 2 + (R() - 0.5) * 7, 490 + (R() - 0.5) * 7);
    g.fillStyle = '#15151a';
    for (let i = 0; i < dots; i++) {
      g.beginPath();
      g.ellipse(w / 2 + (i ? 58 : -42), 226 + 5 * i, 32, 35, 0.3, 0, 7);
      g.fill();
    }
  });

/** The big sign, lit from inside. Our own lettering. */
const ikeaMap = () =>
  T.tex(1400, 560, (g, w, h) => {
    g.fillStyle = BLUE;
    g.fillRect(0, 0, w, h);
    g.fillStyle = GOLD;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w * 0.455, h * 0.42, 0, 0, 7);
    g.fill();
    g.fillStyle = BLUE;
    g.textAlign = 'center';
    letters(g, 372, 'IKEA', w / 2, h * 0.735, '900 expanded', w * 0.78);
  });
const noticeMap = () =>
  T.tex(960, 1340, (g, w, h) => {
    g.fillStyle = '#f1efe8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = BLUE;
    g.fillRect(0, 0, w, 120);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    letters(g, 66, 'DEAR CUSTOMERS', w / 2, 84, '800');
    // somebody peeking out of a wardrobe, crossed out
    const [cx, cy] = [w / 2, 480];
    g.fillStyle = '#15171b';
    g.fillRect(cx - 150, cy - 210, 200, 430);
    g.fillStyle = '#f1efe8';
    g.fillRect(cx - 54, cy - 210, 8, 430);
    g.fillStyle = '#15171b';
    g.beginPath();
    g.arc(cx + 92, cy - 92, 62, 0, 7);
    g.fill();
    g.strokeStyle = '#15171b';
    g.lineWidth = 34;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx + 92, cy - 30);
    g.lineTo(cx + 92, cy + 100);
    g.lineTo(cx + 64, cy + 210);
    g.moveTo(cx + 92, cy + 100);
    g.lineTo(cx + 126, cy + 210);
    g.moveTo(cx + 92, cy);
    g.lineTo(cx + 40, cy + 40);
    g.stroke();
    g.strokeStyle = '#d3231c';
    g.lineWidth = 44;
    g.beginPath();
    g.arc(cx, cy, 300, 0, 7);
    g.moveTo(cx - 212, cy - 212);
    g.lineTo(cx + 212, cy + 212);
    g.stroke();
    g.fillStyle = '#121212';
    letters(g, 176, 'HIDE AND SEEK', w / 2, 960, '900', w - 90);
    letters(g, 176, 'IS BANNED', w / 2, 1126, '900', w - 90);
    g.fillStyle = '#d3231c';
    letters(g, 84, 'since March 2015', w / 2, 1258, '700');
    speckle(g, w, h, 9);
  });
const arrowMap = () =>
  T.tex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(235,238,240,.8)';
    g.lineWidth = 34;
    g.beginPath();
    g.moveTo(24, 128);
    g.lineTo(206, 128);
    g.moveTo(128, 42);
    g.lineTo(214, 128);
    g.lineTo(128, 214);
    g.stroke();
  });
const concrete = () =>
  T.tex(1024, 1024, (g, w, h) => {
    const im = g.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const k = 122 + 34 * (fbm((x / w) * 5, (y / h) * 5, 3, 5, 5) - 0.5) + 12 * (fbm((x / w) * 40, (y / h) * 40, 8, 2, 40) - 0.5);
        const i = (y * w + x) * 4;
        im.data[i] = k * 1.02;
        im.data[i + 1] = k;
        im.data[i + 2] = k * 0.95;
        im.data[i + 3] = 255;
      }
    g.putImageData(im, 0, 0);
  }, true, [9, 3]);

// ---------------------------------------------------------------- furniture

const SLATS = 15;
const LEANS = 0.22;
const slat = (dir: 1 | -1, round: number) => sawmill(4)(LEAF - 0.1, 0.035, 0.011, [(dir * LEAF) / 2, 0, 0], {round});
/** One door, hinged at x = 0 and reaching toward `dir`: solid below, slats above. */
const leaf = (dir: 1 | -1, round = 0, slats = SLATS) => {
  const cut = sawmill(dir + 5);
  const part = (x0: number, x1: number, y0: number, y1: number, d: number, tilt = 0) => cut(x1 - x0, y1 - y0, d, [(dir * (x0 + x1)) / 2, (y0 + y1) / 2, 0], {round: round && Math.min(round, d / 3), tilt});
  return join([
    part(0.002, 0.056, 0.1, 2.2, 0.026),
    part(LEAF - 0.056, LEAF, 0.1, 2.2, 0.026),
    part(0.056, LEAF - 0.056, 2.108, 2.2, 0.024),
    part(0.056, LEAF - 0.056, 0.95, 1.034, 0.024),
    part(0.056, LEAF - 0.056, 0.1, 0.19, 0.024),
    part(0.056, LEAF - 0.056, 0.19, 0.95, 0.01),
    ...Array.from({length: slats}, (_, i) => part(0.05, LEAF - 0.05, slot(i + 1) + 0.0155, slot(i + 2) - 0.0155, 0.011, LEANS)),
  ]);
};
const PARTITION = 0.036;
/** The board between you and Erik, with the knot hole and two rows of holes for shelf pins. */
const partition = () => {
  const s = new THREE.Shape(([[0, 0], [D, 0], [D, H], [0, H]] as P2[]).map(([x, y]) => new THREE.Vector2(x, y)));
  const hole = (x: number, y: number, r: number, n: number) => {
    const p = new THREE.Path();
    for (let i = 0; i <= n; i++) {
      const a = (-i / n) * Math.PI * 2;
      const q = r * (1 + (r > 0.01 ? 0.07 * Math.sin(3 * a + 1) : 0));
      p[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    s.holes.push(p);
  };
  hole(-HOLE.z, HOLE.y, HOLE.r, 40);
  for (let y = 0.45; y < 2.05; y += 0.096) for (const x of [0.07, 0.535]) hole(x, y, 0.0044, 10);
  const g = new THREE.ExtrudeGeometry(s, {depth: PARTITION, bevelEnabled: false});
  const {position: p, uv} = g.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) / 0.5 + 0.2, p.getY(i) / 1.5);
  return g.rotateY(Math.PI / 2).translate(-0.5 - PARTITION / 2, 0, 0);
};
/** A coat on a hanger. It hangs from the origin; its shoulders run along z. */
const coat = (color: string, seed: number, long = 1.02) => {
  const o = new THREE.Group();
  const cloth = std({color, roughness: 0.96, bumpMap: T.weave([8, 14]), bumpScale: 0.6, side: THREE.DoubleSide});
  const [nx, ny] = [96, 56];
  const pos: number[] = [];
  const uv: number[] = [];
  const ix: number[] = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const k = j / ny;
      const a = (i / nx) * Math.PI * 2;
      const wide = lerp(0.045, 0.2, ss(0, 0.11, k)) + 0.05 * k;
      const deep = lerp(0.03, 0.062, ss(0, 0.2, k)) + 0.03 * k;
      const fold = 1 + (0.02 + 0.2 * k) * 0.8 * n1(a * 2.1 + seed * 9 + Math.sin(a) * 2, seed) + 0.05 * k * Math.sin(a * 9 + seed);
      pos.push(Math.sin(a) * deep * fold, -0.02 - k * long - 0.05 * Math.cos(a) ** 2 * (1 - ss(0.02, 0.14, k)) * ss(0, 0.05, k), Math.cos(a) * wide * lerp(1, fold, 0.4));
      uv.push(i / nx, k);
      if (i < nx && j < ny) {
        const q = j * (nx + 1) + i;
        ix.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  mesh(g, cloth, o);
  for (const s of [-1, 1]) {
    const t = new Tube(20, 16);
    t.set(Array.from({length: 20}, (_, i) => v(0.014 * n1(i * 0.4 + seed, 3), -0.075 - (i / 19) * 0.6, s * (0.19 + 0.065 * Math.sin((i / 19) * 1.9)))), (k) => 0.056 - 0.014 * k + 0.004 * Math.sin(k * 24 + seed));
    mesh(t.geo, cloth, o);
  }
  const hook = mesh(new THREE.TorusGeometry(0.022, 0.0025, 8, 24, 4.2), std({color: '#9a9ea6', roughness: 0.3, metalness: 0.9}), o, [0, 0.022, 0]);
  hook.rotation.set(0, 0, -0.5);
  return o;
};

/** A tag on its string. It swings from the origin and faces +z. */
export class Tag {
  readonly group = new THREE.Group();
  readonly card: THREE.Mesh;
  constructor(map: THREE.Texture) {
    const s = new THREE.Shape();
    const [x, y, c] = [CARD.w / 2, CARD.h, 0.022];
    s.moveTo(-x, -y).lineTo(x, -y).lineTo(x, -c).lineTo(x - c, 0).lineTo(-x + c, 0).lineTo(-x, -c);
    const g = new THREE.ExtrudeGeometry(s, {depth: 0.0012, bevelEnabled: false});
    const {position: p, uv} = g.attributes;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CARD.w + 0.5, 1 + p.getY(i) / CARD.h);
    this.card = mesh(g, std({map, roughness: 0.75}), this.group, [0, -0.048, 0]);
    const wire = std({color: '#d8d2c4', roughness: 0.9});
    for (const k of [-1, 1]) {
      const t = new Tube(8, 8);
      t.set(Array.from({length: 8}, (_, i) => v(k * 0.009 * Math.sin((i / 7) * Math.PI), -(i / 7) * 0.06, 0.0016)), () => 0.0009);
      mesh(t.geo, wire, this.group);
    }
  }
  /** Hangs still, but for the draught; `kick` is how hard something has just touched it. */
  swing(t: number, seed: number, kick = 0) {
    this.group.rotation.set(0.02 * Math.sin(t * 2.1 + seed) - 0.1 * Math.abs(kick), 0.1 * Math.sin(t * 1.3 + seed) + 0.5 * kick, 0.03 * Math.sin(t * 2.4 + seed * 2) + 0.32 * kick);
  }
}
/** The little pencil every one of these stores hands out. Its tip is at the origin and it points down -y. */
const pencil = () => {
  const o = new THREE.Group();
  const wood = std({color: '#e3b87a', map: grain(3, [1, 1]), roughness: 0.6});
  mesh(new THREE.CylinderGeometry(0.0037, 0.0037, 0.074, 6).translate(0, 0.053, 0), wood, o);
  mesh(new THREE.CylinderGeometry(0.0037, 0.0012, 0.012, 18).translate(0, 0.01, 0), std({color: '#f0d3a0', roughness: 0.8}), o);
  mesh(new THREE.CylinderGeometry(0.0012, 0.0002, 0.004, 12).translate(0, 0.002, 0), std({color: '#17171a', roughness: 0.4}), o);
  o.scale.setScalar(1.35);
  return o;
};

// ---------------------------------------------------------------- what people wear

const knitCap = (f: Figure, color: string) => {
  const [hx, hy, hz] = f.b.head;
  const shape: P2[] = [[0.95, 0.35], [1.05, 0.345], [1.085, 0.4], [1.09, 0.52], [1.055, 0.625], [0.975, 0.64], [0.95, 0.68], [0.86, 0.86], [0.66, 1.03], [0.38, 1.135], [0.14, 1.17], [0, 1.175]];
  const g = new THREE.LatheGeometry(new THREE.CatmullRomCurve3(shape.map(([r, y]) => v(r, y, 0)), false, 'centripetal').getPoints(70).map((p) => new THREE.Vector2(Math.max(p.x, 1e-4), p.y)), 288);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(x, z);
    const knit = 1 + 0.014 * Math.cos(a * 48) + 0.006 * Math.sin(y * 150) * Math.cos(a * 48);
    p.setXYZ(i, x * hx * knit, y * hy, z * hz * knit);
  }
  g.computeVertexNormals();
  const m = mesh(g, std({color, roughness: 0.95}), f.head);
  m.rotation.x = -0.1;
  return m;
};
const scarf = (f: Figure, color: string) => {
  const cloth = std({color, roughness: 0.95, bumpMap: T.weave([10, 3]), bumpScale: 0.8});
  const o = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(0.062, 0.03, 16, 48), cloth, o);
  ring.rotation.x = Math.PI / 2 + 0.12;
  const over = mesh(new THREE.TorusGeometry(0.056, 0.025, 16, 48), cloth, o, [0, 0.03, 0.004]);
  over.rotation.x = Math.PI / 2 - 0.1;
  const tail = mesh(rbox(0.07, 0.3, 0.022, 0.01), cloth, o, [0.035, -0.16, 0.072]);
  tail.rotation.set(-0.12, 0, 0.08);
  f.group.add(o);
  return () => o.position.copy(f.bones.top).addScaledVector(f.bones.up, 0.022); // it stays on the neck when the head turns
};
/** Erik's skin. His limbs are wood already. On his face it is still growing, from one side to the other. */
const turning = (clay: number) => {
  const wood = grain(5, [1, 1], 1.5).image as HTMLCanvasElement;
  return T.tex(1024, 1024, (g, w, h) => {
    g.drawImage(wood, 0, 0, w, h);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = PINE;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    if (!clay) return;
    const im = g.getImageData(0, 0, w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        // it creeps along the grain, in tongues; the front of the face is at a quarter of the way round
        const edge = 0.262 + 0.1 * (fbm(y / 42, 3.1, 12, 3) - 0.5) + 0.05 * (fbm(y / 9, 8.4, 5, 2) - 0.5);
        const u = x / w;
        const k = ss(edge - 0.004, edge + 0.012, u) * (1 - ss(0.72, 0.76, u));
        const i = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) im.data[i + c] = lerp(im.data[i + c], [250, 247, 242][c], k);
      }
    g.putImageData(im, 0, 0);
  });
};
const visorCap = (f: Figure, color: string) => {
  const [hx, hy, hz] = f.b.head;
  const cloth = std({color, roughness: 0.85});
  const dome = mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, 1.2), cloth, f.head);
  dome.scale.set(hx * 1.045, hy * 1.05, hz * 1.045);
  const brim = mesh(new THREE.CylinderGeometry(hx * 0.98, hx * 0.98, 0.008, 40, 1, false, -1.15, 2.3), cloth, f.head, [0, hy * 0.42, hz * 0.62]);
  brim.scale.z = 1.05;
  brim.rotation.x = 0.16;
};
/** No glasses, no Santa hat: every figure starts out with both. */
const plain = (f: Figure) => {
  f.glasses.visible = f.crack.visible = f.hat.visible = false;
  f.glint.color.setScalar(0);
  return f;
};

// ---------------------------------------------------------------- the whole place

/** What a panel is made of when the camera has to look through it: it still throws its shadow. */
const GHOST = new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, transparent: true}); // transparent, so that the depth pass skips it

export const NAMES: [string, string, string][] = [['ERIK', 'wardrobe', '2015'], ['KLARA', 'wardrobe', '1996'], ['BILLY', 'bookcase', '1979'], ['INGOLF', 'wardrobe', '2004'], ['STEFAN', 'wardrobe', '1988'], ['MARKUS', 'wardrobe', '2011'], ['IVAR', 'wardrobe', '1968']];
const TONES = ['#c89f6b', '#7f93a6', '#ded8ca', '#8b6a48', '#b9b2a3', '#5d6a5c', '#a97a4c', '#8e8f94'];

export class Store {
  readonly aisle = new THREE.Group();
  /** The other wardrobes: left of you, right of you, and the row that faces you. A shot hides those that its camera stands in. */
  readonly west = new THREE.Group();
  readonly east = new THREE.Group();
  readonly across = new THREE.Group();
  readonly wall = new THREE.Group();
  readonly lot = new THREE.Group();
  /** Your doors and Erik's: [your left, your right, his left, his right]. */
  readonly doors: THREE.Group[] = [];
  readonly side: {left: THREE.Mesh; right: THREE.Mesh; his: THREE.Mesh; back: THREE.Mesh};
  readonly coats: THREE.Group[] = [];
  readonly tags: Tag[];
  readonly yours: Tag;
  /** The same tag in your hand, and the pencil that comes with it. */
  readonly loose: Tag;
  readonly pencil = pencil();
  readonly paw: WoodHand;
  readonly you = plain(new Figure(MAN));
  readonly erik: Figure;
  readonly copy: Figure;
  readonly friends: Figure[];
  readonly doll: Doll;
  readonly copyHands: WoodHand[];
  readonly sign: THREE.MeshBasicMaterial;
  readonly bigSign: THREE.MeshBasicMaterial;
  readonly heads: THREE.MeshBasicMaterial;
  readonly arrows: THREE.Mesh[] = [];
  readonly lamps: THREE.MeshBasicMaterial[] = [];
  readonly exit: THREE.MeshBasicMaterial;
  readonly notice: THREE.Mesh;
  readonly forms: THREE.Texture[];
  readonly photo = document.createElement('canvas');
  private pupils: THREE.InstancedMesh;
  private rail: THREE.Mesh;
  private slats!: THREE.InstancedMesh;
  private real = new Map<THREE.Mesh, THREE.Material>();
  private tie: () => void;

  constructor(s: Stage) {
    const env = ((s.phone.group.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).envMap;
    const wood = grain(12, [1, 1], 0.8);
    const board = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => std({color, map: wood, bumpMap: wood, bumpScale: 0.35, roughness: 0.55, ...more});
    const A = this.aisle;
    for (const o of [this.aisle, this.wall, this.lot]) {
      o.visible = false;
      s.extra.add(o);
    }

    // ---- both rows, all from the same two doors
    A.add(this.west, this.east, this.across);
    const cut = sawmill(3);
    const R = rng(8);
    const tone = () => TONES[Math.floor(R() * TONES.length)];
    type Place = {x: number; z: number; turn: number; tone: string};
    const places: [THREE.Group, Place[]][] = [
      [this.west, [-12, -11, -10, -9, -8, -7, -6, -5, -4, -2].map((x) => ({x, z: 0, turn: 0, tone: x === -2 ? TONES[1] : tone()}))],
      [this.east, [1, 2, 3, 4].map((x) => ({x, z: 0, turn: 0, tone: tone()}))],
      [this.across, Array.from({length: 17}, (_, i) => ({x: i - 11.5, z: ACROSS, turn: Math.PI, tone: tone()}))],
    ];
    const row = (g: THREE.BufferGeometry, m: THREE.Material, dx: number, dz: number, tint: boolean) => {
      for (const [group, list] of places) {
        const o = new THREE.InstancedMesh(g, m, list.length);
        list.forEach((p, i) => {
          const at = v(dx, 0, dz).applyAxisAngle(v(0, 1, 0), p.turn);
          o.setMatrixAt(i, new THREE.Matrix4().makeRotationY(p.turn).setPosition(p.x + at.x, 0, p.z + at.z));
          if (tint) o.setColorAt(i, new THREE.Color(p.tone));
        });
        o.castShadow = o.receiveShadow = true;
        o.frustumCulled = false;
        group.add(o);
      }
    };
    const white = board('#ffffff');
    row(leaf(1), white, -0.49, 0, true);
    row(leaf(-1), white, 0.49, 0, true);
    const inside = std({color: '#060606', roughness: 1});
    row(cut(0.98, H, 0.02, [0, H / 2, -0.17]), inside, 0, 0, false);
    row(join([cut(PARTITION, H, D, [-0.5, H / 2, -D / 2]), cut(1, 0.05, D, [0, H - 0.02, -D / 2]), cut(1, 0.09, 0.02, [0, 0.045, -0.02])]), white, 0, 0, true);
    const knob = std({color: '#1c1c1e', roughness: 0.35, metalness: 0.7, envMap: env, envMapIntensity: 0.5});
    const bar = join([rbox(0.012, 0.2, 0.012, 0.004).translate(0, 0, 0.034), rbox(0.009, 0.012, 0.03, 0.003).translate(0, 0.085, 0.018), rbox(0.009, 0.012, 0.03, 0.003).translate(0, -0.085, 0.018)]);
    row(bar.clone().translate(0, HANDLE.y, 0), knob, -0.03, 0, false);
    row(bar.clone().translate(0, HANDLE.y, 0), knob, 0.03, 0, false);

    // ---- your wardrobe and Erik's, with an inside
    const mine = board('#e2ddd0', {roughness: 0.5});
    const his = board('#c08d55', {roughness: 0.5});
    const lining = board('#cdb48c');
    for (const [x, m] of [[0, mine], [-1, his]] as const)
      for (const dir of [1, -1] as const) {
        const g = new THREE.Group();
        g.position.set(x - dir * 0.49, 0, 0);
        const turns = dir < 0 && !x; // the slats of the door you look out of
        mesh(leaf(dir, 0.003, turns ? 0 : SLATS), m, g);
        if (turns) {
          this.slats = new THREE.InstancedMesh(slat(dir, 0.003), m, SLATS);
          this.slats.castShadow = this.slats.receiveShadow = true;
          this.slats.frustumCulled = false;
          g.add(this.slats);
        }
        mesh(bar, knob, g, [dir * (LEAF - 0.028), HANDLE.y, 0]);
        A.add(g);
        this.doors.push(g);
      }
    for (const x of [0, -1]) {
      mesh(cut(1, 0.02, D, [x, BASE - 0.01, -D / 2]), lining, A);
      mesh(cut(1.036, 0.03, D, [x, H - 0.015, -D / 2]), x ? his : mine, A);
      mesh(cut(1, 0.08, 0.02, [x, 0.04, -0.02]), x ? his : mine, A);
    }
    this.side = {
      left: mesh(partition(), lining, A),
      right: mesh(cut(PARTITION, H, D, [0.5, H / 2, -D / 2]), lining, A),
      his: mesh(cut(PARTITION, H, D, [-1.5, H / 2, -D / 2]), lining, A),
      back: mesh(cut(1, H, 0.014, [0, H / 2, -D + 0.007]), lining, A),
    };
    mesh(cut(1, H, 0.014, [-1, H / 2, -D + 0.007]), lining, A);
    for (const m of [...Object.values(this.side), ...this.doors.flatMap((d) => d.children as THREE.Mesh[])]) this.real.set(m, m.material as THREE.Material);
    this.rail = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.98, 20).rotateZ(Math.PI / 2), std({color: '#b9bcc2', roughness: 0.28, metalness: 0.9, envMap: env, envMapIntensity: 0.6}), A, [0, 2.07, -0.3]);
    this.coats.push(...[['#30384a', 1], ['#59332c', 2], ['#3c4136', 3], ['#26262b', 4]].map(([c, n]) => coat(c as string, n as number)));
    for (const c of this.coats) {
      c.position.y = 2.04;
      A.add(c);
    }

    // ---- Billy: shelves, and books with a gap between them
    const pale = board('#e9e6de');
    const shelf = (y: number) => cut(0.94, 0.026, 0.27, [-3, y, -0.15]);
    mesh(join([cut(0.03, H, 0.3, [-3.485, H / 2, -0.15]), cut(0.03, H, 0.3, [-2.515, H / 2, -0.15]), cut(0.97, H, 0.012, [-3, H / 2, -0.3]), ...[0.1, 0.47, 0.84, 1.21, 1.56, 1.9, 2.22].map(shelf)]), pale, A);
    mesh(new THREE.PlaneGeometry(0.4, 0.33), inside, A, [-3.01, 1.385, -0.215], false);
    const books: {m: THREE.Matrix4; c: string}[] = [];
    const covers = ['#4a2f2a', '#2c3a4d', '#6d6348', '#1f2a24', '#7b7367', '#5a2020', '#33333a', '#8b8272'];
    for (const [k, y] of [0.113, 0.483, 0.853, 1.223, 1.573, 1.913].entries()) {
      let x = -3.46;
      while (x < -2.55) {
        const [w, h, d] = [0.018 + 0.03 * R(), lerp(0.2, 0.3, R()) * (k > 3 ? 0.95 : 1), 0.15 + 0.06 * R()];
        const gap = k === 3 && x > -3.12 && x < -2.9; // somebody needs to see out
        if (!gap) books.push({m: new THREE.Matrix4().compose(v(x + w / 2, y + h / 2, -0.13), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, R() > 0.93 ? 0.12 : 0)), v(w, h, d)), c: covers[Math.floor(R() * covers.length)]});
        x += w + 0.0015;
      }
    }
    const pile = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std({color: '#fff', roughness: 0.8}), books.length);
    books.forEach((b, i) => {
      pile.setMatrixAt(i, b.m);
      pile.setColorAt(i, new THREE.Color(b.c));
    });
    pile.castShadow = pile.receiveShadow = true;
    A.add(pile);

    // ---- floor, ceiling, signs
    const floor = mesh(new THREE.PlaneGeometry(26, 7).rotateX(-Math.PI / 2), std({color: '#a8a49b', map: concrete(), roughness: 0.38, roughnessMap: T.grime(7, 4, [9, 3]), envMap: env, envMapIntensity: 0.12}), A, [-4, 0, 1.4]);
    floor.castShadow = false;
    mesh(new THREE.PlaneGeometry(26, 7).rotateX(Math.PI / 2), std({color: '#0d0e10', roughness: 1}), A, [-4, 3.9, 1.4]).castShadow = false;
    const steel = std({color: '#17181b', roughness: 0.6, metalness: 0.4});
    mesh(join([rbox(24, 0.05, 0.06, 0.01).translate(-4, 3.42, 1.2), ...[-10, -6, -2, 2].map((x) => rbox(0.02, 0.5, 0.02, 0.004).translate(x, 3.66, 1.2)), rbox(24, 0.28, 0.3, 0.03).translate(-4, 3.7, 2.2)]), steel, A).castShadow = false;
    for (const x of POOLS) {
      const lamp = new THREE.MeshBasicMaterial({color: '#fff'});
      mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.2, 28), steel, A, [x, 3.3, 1.2]).castShadow = false;
      mesh(new THREE.CircleGeometry(0.066, 28).rotateX(Math.PI / 2), lamp, A, [x, 3.196, 1.2], false);
      this.lamps.push(lamp);
    }
    this.sign = new THREE.MeshBasicMaterial({map: ikeaMap()});
    const sign = new THREE.Group();
    mesh(rbox(0.1, 0.72, 1.76, 0.02), steel, sign, [-0.055, 0, 0]);
    const lit = mesh(new THREE.PlaneGeometry(1.7, 0.68), this.sign, sign, [0.0, 0, 0], false);
    lit.rotation.y = Math.PI / 2;
    for (const z of [-0.7, 0.7]) mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.6), steel, sign, [-0.05, 0.65, z], false);
    sign.position.set(-3.4, 3.0, 1.32);
    A.add(sign);
    for (const x of [1.5, -1.1, -3.7, -6.3, -8.9]) {
      const a = mesh(new THREE.PlaneGeometry(0.5, 0.5).rotateX(-Math.PI / 2), std({map: this.arrows.length ? undefined : arrowMap(), transparent: true, roughness: 0.6, depthWrite: false}), A, [x, 0.004, 1.35], false);
      if (this.arrows.length) a.material = this.arrows[0].material as THREE.Material;
      this.arrows.push(a);
    }

    this.exit = new THREE.MeshBasicMaterial({map: T.tex(512, 220, (g, w, h) => {
      g.fillStyle = '#1a0202';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ff2a1c';
      g.textAlign = 'center';
      letters(g, 190, 'EXIT', w / 2, 178, '800', w - 60);
    })});
    mesh(rbox(0.06, 0.3, 0.66, 0.012), steel, A, [-11.63, 2.62, 1.4], false);
    mesh(new THREE.PlaneGeometry(0.6, 0.26).rotateY(Math.PI / 2), this.exit, A, [-11.59, 2.62, 1.4], false);
    // eleven years of days, scratched into the back of his wardrobe
    const days = std({roughness: 0.9, transparent: true, depthWrite: false, map: T.tex(1024, 2048, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const K = rng(31);
      g.lineCap = 'round';
      for (let y = 40; y < h - 60; y += 96)
        for (let x = 40; x < w - 90; x += 128)
          for (let i = 0; i < 5; i++) {
            g.strokeStyle = `rgba(46,26,10,${0.55 + 0.4 * K()})`;
            g.lineWidth = 3 + 3 * K();
            g.beginPath();
            const j = () => (K() - 0.5) * 9;
            if (i < 4) {
              g.moveTo(x + i * 19 + j(), y + j());
              g.lineTo(x + i * 19 + j(), y + 62 + j());
            } else {
              g.moveTo(x - 14 + j(), y + 52 + j());
              g.lineTo(x + 74 + j(), y + 8 + j());
            }
            g.stroke();
          }
    })});
    mesh(new THREE.PlaneGeometry(0.94, 1.88), days, A, [-1, 1.2, -D + 0.0155], false);

    // ---- tags
    this.tags = NAMES.map((n, i) => {
      const t = new Tag(label(...n));
      if (i === 2) t.group.position.set(-2.95, 1.2, 0.02); // Billy has no doors
      else t.group.position.copy(hook(-1 - i));
      A.add(t.group);
      return t;
    });
    this.forms = [form('YOU', 0), form('YOU', 1), form('YOU', 2), form('', 0)];
    this.yours = new Tag(this.forms[2]);
    this.yours.group.position.copy(hook(0));
    A.add(this.yours.group);
    this.loose = new Tag(this.forms[3]);
    s.extra.add(this.loose.group, this.pencil);

    // ---- the ones who are still in there: two pupils each, behind the slats
    const glow = new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 3.6, 4)});
    this.pupils = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0125, 20), glow, 64);
    this.pupils.frustumCulled = false;
    A.add(this.pupils);

    // ---- the poster on its wall
    const W = this.wall;
    W.position.x = WALL;
    const plaster = std({color: '#59616b', roughness: 0.9, bumpMap: T.grime(18, 2, [3, 3]), bumpScale: 0.7});
    mesh(rbox(2 * EDGE, 3.4, 0.2, 0.012), plaster, W, [0, 1.7, -0.1]);
    mesh(new THREE.PlaneGeometry(8, 5).rotateX(-Math.PI / 2), floor.material as THREE.Material, W, [0, 0, 0]);
    mesh(new THREE.PlaneGeometry(9, 4), std({color: '#0c0d10', roughness: 1}), W, [0, 2, -3.2]);
    mesh(rbox(0.8, 1.1, 0.02, 0.006), std({color: '#0e0f11', roughness: 0.4}), W, [0, 1.62, 0.005]);
    this.notice = mesh(new THREE.PlaneGeometry(0.76, 1.06), std({map: noticeMap(), roughness: 0.5}), W, [0, 1.62, 0.0165]);

    // ---- the entrance, at night
    const O = this.lot;
    O.position.x = LOT;
    const ribs = T.tex(256, 16, (g, w, h) => {
      for (let x = 0; x < w; x++) {
        const k = 128 + 110 * Math.sin((x / w) * Math.PI * 16);
        g.fillStyle = `rgb(${k},${k},${k})`;
        g.fillRect(x, 0, 1, h);
      }
    }, false, [9, 1]);
    mesh(new THREE.PlaneGeometry(18, 9), std({color: '#0a4a9c', roughness: 0.55, bumpMap: ribs, bumpScale: 1.4}), O, [0, 4.5, -2.2]);
    this.bigSign = new THREE.MeshBasicMaterial({color: GOLD, map: T.tex(2048, 700, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      letters(g, 780, 'IKEA', w / 2, h * 0.9, '900 expanded', w * 0.96);
    }), transparent: true});
    mesh(new THREE.PlaneGeometry(3.8, 1.3), this.bigSign, O, [0, 3.35, -2.12], false);
    mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), std({color: '#3a3c42', map: concrete(), roughness: 0.42, roughnessMap: T.grime(9, 6, [14, 14]), envMap: env, envMapIntensity: 0.16}), O, [0, 0, 8]).castShadow = false;
    const line = std({color: '#c9c9c4', roughness: 0.8});
    for (let i = -4; i <= 4; i++) mesh(new THREE.PlaneGeometry(0.1, 4.6).rotateX(-Math.PI / 2), line, O, [i * 2.5 + 1.25, 0.004, 8.4], false);
    const body = std({color: '#0a0b0e', roughness: 0.3, metalness: 0.4, envMap: env, envMapIntensity: 0.5});
    mesh(join([rbox(1.78, 0.56, 4.1, 0.16).translate(0, 0.62, 10.6), rbox(1.5, 0.6, 2.2, 0.22).translate(0, 1.12, 11.0)]), body, O);
    this.heads = new THREE.MeshBasicMaterial({color: '#fff'});
    for (const x of [-0.62, 0.62]) mesh(new THREE.CircleGeometry(0.1, 32).rotateY(Math.PI), this.heads, O, [x, 0.7, 8.53], false);

    // ---- everybody
    const m = pine();
    this.you.refine();
    knitCap(this.you, '#e8b411');
    this.copy = plain(new Figure(MAN));
    this.copy.refine();
    knitCap(this.copy, '#e8b411');
    this.copyHands = [woodenHand(this.copy, 0, m), woodenHand(this.copy, 1, m)];
    mesh(new THREE.SphereGeometry(0.04, 28, 20), m.ball, this.copy.head, [0, -MAN.head[1] * 1.03, -0.01]);
    this.friends = [0, 1, 2].map(() => plain(new Figure(MAN, 0.7)));
    const [sam, mia, leo] = this.friends;
    this.tie = scarf(sam, '#b3261e');
    visorCap(leo, '#2f5d50');
    mia.glasses.visible = true;
    this.erik = plain(new Figure(MAN));
    this.erik.refine();
    const [skin, face] = [this.erik.skin, (this.erik.head.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial];
    skin.map = skin.bumpMap = turning(0);
    face.map = face.bumpMap = turning(1);
    skin.bumpScale = face.bumpScale = 0.9;
    this.doll = new Doll(m);
    this.paw = new WoodHand(0.2, -1, m);
    const wrist = mesh(new THREE.CylinderGeometry(0.036, 0.05, 0.9, 40).translate(0, -0.47, 0), m.wood, this.paw.group);
    wrist.scale.z = 0.9;
    for (const f of [this.you, this.copy, ...this.friends, this.erik, this.doll.f]) s.extra.add(f.group);
    s.extra.add(this.paw.group);
    this.takePhoto(s);
  }

  /** Puts the scarf back where it belongs, after its owner has been posed. */
  dress() {
    this.tie();
  }
  /** The photo they sent: everybody in front of the wardrobes, and something that looks over the top. Only the fingers on Sam's shoulder can move. */
  party(tap = 0) {
    const [sam, mia, leo] = this.friends;
    const happy: Partial<Eyes> = {happy: 1};
    this.copy.pose({
      at: [0.1, 0, 1.1],
      yaw: 0,
      head: [0, 0.02, 0.03],
      R: {to: [-0.4, 1.5, 0.03], pole: [-0.3, -1, -0.5], dir: [-0.62, -0.62, 0.5], palm: [0.55, -0.75, -0.3], curl: 0.45},
      eyes: {size: 0.12, open: 1.05, glow: 0.8},
    });
    this.copyHands[1].pose([0.5, 0.62 - 0.4 * tap, 0.66, 0.7, 0.72], 0.1);
    this.copyHands[0].pose(0.3);
    sam.pose({at: [-0.42, 0, 1.12], yaw: 0.12, side: 0.03, head: [0.02, 0, -0.1], R: {to: [-0.3, 1.36, 0.2], pole: [-0.8, -1, 0], dir: [0, 1, 0.1], palm: [0, 0, 1], curl: [1.2, 0, 0, 1.5, 1.5], spread: 0.3}, eyes: happy});
    mia.pose({at: [-0.86, 0, 0.98], yaw: 0.2, side: -0.05, head: [0.05, 0.02, 0.14], eyes: happy});
    leo.pose({at: [0.6, 0, 1.0], yaw: -0.2, side: 0.05, head: [-0.02, 0, -0.12], L: {to: [0.32, 1.42, 0.16], pole: [0.8, -1, 0], dir: [0, 1, 0.1], palm: [0, 0, 1], curl: 0.1, spread: 0.3}, eyes: happy});
    mia.glasses.visible = true;
    this.dress();
    this.doll.pose({at: [0.95, -0.02, -0.95], yaw: -0.15, head: [0.1, 0.12, -0.16], R: {to: [-0.3, 2.3, 0.33], pole: [-1, 0, 0], dir: [0, 0.35, 1], palm: [0, -1, 0.3], curl: 0.75}, L: {to: [0.3, 2.3, 0.33], pole: [1, 0, 0], dir: [0, 0.35, 1], palm: [0, -1, 0.3], curl: 0.75}});
  }
  /** Takes that photo, once, for the chat. Has to run before a shot sets its lights. */
  private takePhoto(s: Stage) {
    const [w, h] = [640, 860];
    s.room.group.visible = false;
    this.aisle.visible = true;
    this.across.visible = false;
    this.see();
    this.open();
    this.slant();
    this.watch(0, []);
    this.coats.forEach((c) => (c.visible = false));
    this.party();
    const flash = s.scene.children.find((o) => o instanceof THREE.SpotLight) as THREE.SpotLight;
    flash.position.set(-0.05, 1.72, 3.9);
    flash.target.position.set(-0.12, 1.35, 1);
    flash.color.set('#fff4e4');
    flash.angle = 0.5;
    flash.penumbra = 0.6;
    flash.intensity = 34;
    s.ambient('#aebfda', '#3b3428', 0.25);
    const cam = new THREE.PerspectiveCamera(36, w / h, 0.1, 30);
    cam.position.set(-0.12, 1.55, 3.9);
    cam.lookAt(-0.12, 1.52, 1);
    const rt = new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, samples: 4});
    s.r.setRenderTarget(rt);
    s.r.render(s.scene, cam);
    const px = new Uint16Array(w * h * 4);
    s.r.readRenderTargetPixels(rt, 0, 0, w, h, px);
    s.r.setRenderTarget(null);
    rt.dispose();
    flash.intensity = 0;
    s.ambient('#000', '#000', 0);
    for (const o of s.extra.children) o.visible = false;
    this.photo.width = w;
    this.photo.height = h;
    const g = this.photo.getContext('2d')!;
    const im = g.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const [i, j] = [((h - 1 - y) * w + x) * 4, (y * w + x) * 4];
        for (let c = 0; c < 3; c++) {
          const l = THREE.DataUtils.fromHalfFloat(px[i + c]);
          im.data[j + c] = 255 * Math.pow(clamp((l * (2.51 * l + 0.03)) / (l * (2.43 * l + 0.59) + 0.14)), 1 / 2.2);
        }
        im.data[j + 3] = 255;
      }
    g.putImageData(im, 0, 0);
  }
  /** Which of the panels around you the camera may look through. */
  see(o: {doors?: boolean; his?: boolean; left?: boolean; right?: boolean; back?: boolean} = {}) {
    const through = (m: THREE.Mesh, k = false) => (m.material = k ? GHOST : this.real.get(m)!);
    this.doors.forEach((d, i) => d.children.forEach((m) => through(m as THREE.Mesh, i < 2 ? o.doors : o.his)));
    through(this.side.left, o.left);
    through(this.side.right, o.right);
    this.rail.visible = !o.right; // seen from its end it looks like a stick in your hat
    through(this.side.back, o.back);
  }
  /** How far the doors stand open, in radians: your left and right one, then Erik's. */
  open(...by: number[]) {
    this.doors.forEach((d, i) => (d.rotation.y = (i % 2 ? 1 : -1) * (by[i] ?? 0)));
  }
  /** Turns the slats you look through, one after the other from the top: `k` 0 is how they always are, 1 lies flat. */
  slant(k = 0) {
    for (let i = 0; i < SLATS; i++) {
      const own = clamp(k * 1.6 - (0.6 * (SLATS - 1 - i)) / (SLATS - 1));
      this.slats.setMatrixAt(i, new THREE.Matrix4().makeRotationX(lerp(LEANS, 1.5, own)).setPosition(0, (slot(i + 1) + slot(i + 2)) / 2, 0));
    }
    this.slats.instanceMatrix.needsUpdate = true;
  }
  /** Pairs of eyes behind the slats, each opening at its own time. */
  watch(t: number, who: {x: number; y: number; z?: number; t: number}[], from?: V3) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    this.pupils.count = who.length * 2;
    who.forEach((w, i) => {
      const open = ss(w.t, w.t + 0.12, t) * (1 - 0.94 * Math.max(0, 1 - Math.abs(((t + i * 0.77) % 3.1) - 1.5) / 0.07));
      const z = w.z ?? -0.05;
      const turn = from ? Math.atan2(from.x - w.x, from.z - z) : 0;
      const size = from ? 1 + 0.55 * Math.max(0, Math.hypot(from.x - w.x, from.z - z) - 1.4) : 1;
      q.setFromAxisAngle(v(0, 1, 0), turn);
      for (const s of [0, 1]) {
        const d = (s ? 0.056 : -0.056) * (1 + 0.4 * (size - 1));
        this.pupils.setMatrixAt(i * 2 + s, m.compose(v(w.x + d * Math.cos(turn) + 0.006 * n1(t * 0.8, i), w.y, z - d * Math.sin(turn)), q, v(open > 0.02 ? size : 0, Math.max(open * size, 0.0001), 1)));
      }
    });
    this.pupils.instanceMatrix.needsUpdate = true;
  }
}
/** The lamps over the aisle, the farthest first. */
export const POOLS = [-8.4, -4.6, -0.8];

const built = new WeakMap<Stage, Store>();
export const store = (s: Stage) => {
  let b = built.get(s);
  if (!b) built.set(s, (b = new Store(s)));
  return b;
};

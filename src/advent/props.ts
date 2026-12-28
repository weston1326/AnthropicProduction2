import * as THREE from 'three';
import {wreath} from '../night2/props';
import {bend, Tube} from '../three/figure';
import {fairyLights, mesh, rbox, std, swingDoor} from '../three/room';
import type {Cam, Stage} from '../three/stage';
import * as T from '../three/textures';
import {clamp, fbm, lerp, n1, rng, ss, v, V3} from '../three/util';

/** The calendar, and the road in its pictures. Far from the other sets, so that they never light each other. */
export const XW = 150;
export const XS = 200;
/** Where the coat stand is, at the far end of the hall. */
export const COAT = v(1.42, 0, -7.0);

/** Middle and size of door `n`, in metres. Doors 1 to 23 wind around door 24 and close in on it. */
export const spot = (n: number) => {
  if (n === 24) return {x: 0, y: 1.735, w: 0.84, h: 1.66};
  const [c, r] = n < 6 ? [n - 1, 6] : n < 11 ? [10 - n, 5] : n < 15 ? [0, 15 - n] : n < 20 ? [n - 15, 0] : [4, n - 19];
  return {x: (c - 2) * 0.32, y: (6.5 - r) * 0.44, w: 0.25, h: 0.35};
};
const DOORS = Array.from({length: 24}, (_, i) => i + 1);
const small = DOORS.slice(0, 23);

/** A box seen from within. */
const inside = (w: number, h: number, d: number) => {
  const g = new THREE.BoxGeometry(w, h, d).scale(-1, 1, 1);
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
};

const PAINT = ['#3a5270', '#33475f', '#41566a', '#2f4762', '#3c4c63'];
/** The numbers are in the handwriting of rule 3 on Night 2. Nobody says so. */
const number = (g: CanvasRenderingContext2D, n: number, x: number, y: number, px: number, color: string) => {
  g.font = `${px}px "Reenie Beanie"`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.fillStyle = g.strokeStyle = color;
  g.lineWidth = px * 0.05;
  g.fillText(String(n), x, y);
  g.strokeText(String(n), x, y);
};
/** The front of one small door: painted boards, two strap hinges and a number. */
const front = (n: number) =>
  T.tex(400, 560, (g, w, h) => {
    const R = rng(n * 7);
    g.fillStyle = PAINT[Math.floor(R() * PAINT.length)];
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(${R() > 0.5 ? '190,210,240' : '4,8,16'},${R() * 0.07})`;
      g.fillRect(R() * w, R() * h - 60, 1 + R() * 3, 40 + R() * 160);
    }
    for (const x of [w / 3, (2 * w) / 3]) {
      g.fillStyle = 'rgba(2,5,10,.75)';
      g.fillRect(x - 2, 0, 5, h);
      g.fillStyle = 'rgba(200,220,255,.16)';
      g.fillRect(x + 3, 0, 2, h);
    }
    for (let i = 0; i < 26; i++) {
      // worn edges
      const side = R() > 0.5;
      g.fillStyle = `rgba(170,150,120,${0.1 + R() * 0.25})`;
      g.fillRect(side ? R() * w : R() > 0.5 ? 0 : w - 5, side ? (R() > 0.5 ? 0 : h - 5) : R() * h, side ? 10 + R() * 40 : 5, side ? 5 : 10 + R() * 40);
    }
    g.fillStyle = '#0c0f14';
    for (const y of [70, h - 90]) {
      g.beginPath();
      g.roundRect(-20, y, 190, 22, 11);
      g.fill();
      g.beginPath();
      g.arc(168, y + 11, 17, 0, 7);
      g.fill();
    }
    number(g, n, w * 0.52, h * 0.5, n > 9 ? 330 : 390, '#e8eef8');
  });

const land = (x: number, z: number) => {
  const a = Math.abs(x);
  const bank = ss(2.3, 3.3, a);
  const rut = Math.exp(-Math.pow((a - 0.78) / 0.17, 2)) * (0.75 + 0.5 * fbm(x, z * 0.7, 5));
  return bank * (0.16 + 0.55 * fbm(x * 0.24 + 9, z * 0.24, 3)) - 0.045 * rut + 0.05 * fbm(x * 1.7, z * 1.7, 7) - 0.03;
};

export class Props {
  readonly wall = new THREE.Group();
  readonly road = new THREE.Group();
  /** On the road: poles and trees in the pictures, houses in your street. */
  readonly wild = new THREE.Group();
  readonly street = new THREE.Group();
  /** Your bedroom window, for looking out at the street. */
  readonly pane = new THREE.Group();
  readonly coat = new THREE.Group();
  /** The phone in his hand. */
  readonly his = new THREE.Group();
  readonly hisScreen = new THREE.MeshBasicMaterial({polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -200});
  readonly bulbs: ReturnType<typeof fairyLights>;
  readonly lamp = new THREE.MeshBasicMaterial();
  /** Lights the whole road from behind him. */
  readonly moon = new THREE.DirectionalLight('#9dbcff', 1);
  private hinges: THREE.Group[] = [];
  private pictures: THREE.MeshBasicMaterial[] = [];
  private flakes: THREE.InstancedMesh;
  private prints!: THREE.InstancedMesh;
  private white = new THREE.MeshBasicMaterial();

  constructor(s: Stage) {
    const {env} = s.room;
    s.extra.add(this.wall, this.road, this.coat, this.his);
    const snow = std({color: '#dfe7f4', roughness: 1, bumpMap: T.grime(10, 5, [5, 5]), bumpScale: 1.3});
    const brass = std({color: '#b08a4a', roughness: 0.28, metalness: 0.9, envMap: env, envMapIntensity: 0.7});
    this.bulbs = this.buildWall(snow, brass);
    this.buildRoad(snow);
    this.buildStreet(snow);
    this.buildCoat();

    const slab = std({color: '#0b0d11', roughness: 0.35});
    mesh(rbox(0.082, 0.17, 0.011, 0.005), slab, this.his);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.16), this.hisScreen);
    face.position.z = 0.0065;
    this.his.add(face);

    this.flakes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), this.white, 520);
    this.flakes.frustumCulled = false;
    s.extra.add(this.flakes);
    // built in the middle of a frame, after the stage hid everything
    for (const o of s.extra.children) o.visible = false;
  }

  // ---------------------------------------------------------------- the calendar

  private buildWall(snow: THREE.Material, brass: THREE.Material) {
    const p = this.wall;
    p.position.x = XW;
    const box = (n: number, grow = 0): [number, number, number, number] => {
      const d = spot(n);
      return [d.x - d.w / 2 - grow, d.y - d.h / 2 - grow, d.x + d.w / 2 + grow, d.y + d.h / 2 + grow];
    };
    const rect = <P extends THREE.Path>(q: P, [x0, y0, x1, y1]: [number, number, number, number]) => q.moveTo(x0, y0).lineTo(x1, y0).lineTo(x1, y1).lineTo(x0, y1).closePath() as P;

    // boards with a hole for every door
    const boards = 8;
    const saw = T.tex(8, 512, (g, w, h) => {
      for (let i = 0; i < boards; i++) {
        const s = g.createLinearGradient(0, (i * h) / boards, 0, ((i + 1) * h) / boards);
        s.addColorStop(0, '#000');
        s.addColorStop(0.08, '#444');
        s.addColorStop(1, '#fff');
        g.fillStyle = s;
        g.fillRect(0, (i * h) / boards, w, h / boards + 1);
      }
    }, false, [1, 1 / 0.88]);
    const paint = T.tex(1024, 1024, (g, w, h) => {
      const R = rng(41);
      for (let i = 0; i < boards; i++) {
        const l = 0.82 + R() * 0.3;
        g.fillStyle = `rgb(${46 * l},${62 * l},${88 * l})`;
        g.fillRect(0, (i * h) / boards, w, h / boards);
        g.fillStyle = 'rgba(0,0,0,.6)';
        g.fillRect(0, (i * h) / boards, w, 9);
      }
      for (let i = 0; i < 5000; i++) {
        g.fillStyle = `rgba(${R() > 0.5 ? '190,210,240' : '0,4,12'},${R() * 0.07})`;
        g.fillRect(R() * w - 60, R() * h, 40 + R() * 180, 1 + R() * 2);
      }
    }, true, [1, 1 / 0.88]);
    const plate = rect(new THREE.Shape(), [-0.94, -0.3, 0.94, 3.2]);
    for (const n of DOORS) plate.holes.push(rect(new THREE.Path(), box(n)));
    mesh(new THREE.ExtrudeGeometry(plate, {depth: 0.05, bevelEnabled: false}), std({map: paint, bumpMap: saw, bumpScale: 5, roughness: 0.75}), p, [0, 0, -0.05]);
    const frames = DOORS.map((n) => {
      const f = rect(new THREE.Shape(), box(n, n === 24 ? 0.05 : 0.02));
      f.holes.push(rect(new THREE.Path(), box(n)));
      return f;
    });
    mesh(new THREE.ExtrudeGeometry(frames, {depth: 0.022, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2}), std({color: '#97a3b6', roughness: 0.6}), p);

    // a small room behind every door, with its picture at the back
    const m = new THREE.Matrix4();
    const many = (geo: THREE.BufferGeometry, mat: THREE.Material, at: (n: number) => THREE.Matrix4) => {
      const im = new THREE.InstancedMesh(geo, mat, small.length);
      small.forEach((n, i) => im.setMatrixAt(i, at(n)));
      im.castShadow = im.receiveShadow = true;
      im.frustumCulled = false;
      p.add(im);
    };
    many(inside(0.25, 0.35, 0.1), std({color: '#2a3444', emissive: '#2c4a7a', emissiveIntensity: 0.35}), (n) => m.makeTranslation(spot(n).x, spot(n).y, -0.05));
    many(rbox(0.31, 0.018, 0.055, 0.005), std({color: '#8b97aa', roughness: 0.6}), (n) => m.makeTranslation(spot(n).x, spot(n).y - 0.196, 0.026));
    many(rbox(0.3, 0.024, 0.05, 0.011), snow, (n) => m.makeScale(0.9 + 0.1 * Math.sin(n * 5), 0.7 + 0.5 * Math.abs(Math.sin(n * 3)), 1).setPosition(spot(n).x, spot(n).y - 0.182, 0.028));
    for (const n of small) {
      const d = spot(n);
      const pic = new THREE.MeshBasicMaterial({color: '#0d1626'});
      this.pictures.push(pic);
      mesh(new THREE.PlaneGeometry(0.25, 0.35), pic, p, [d.x, d.y, -0.094], false);
      const h = new THREE.Group();
      h.position.set(d.x - 0.125, d.y, 0.006);
      mesh(rbox(0.246, 0.346, 0.014, 0.003), std({color: '#26344a', roughness: 0.7}), h, [0.124, 0, 0]);
      const map = front(n);
      mesh(new THREE.PlaneGeometry(0.242, 0.342), std({map, bumpMap: map, bumpScale: 0.8, roughness: 0.6}), h, [0.124, 0, 0.0074], false);
      mesh(new THREE.SphereGeometry(0.0085, 14, 10), brass, h, [0.226, 0, 0.016]);
      p.add(h);
      this.hinges.push(h);
    }

    // door 24 is your own front door, with nothing but dark behind it
    mesh(inside(0.86, 1.68, 1.4), std({color: '#0a0d13', roughness: 1}), p, [0, 1.735, -0.7]);
    const big = new THREE.Group();
    big.position.set(0.415, 0.91, -0.01);
    const red = swingDoor(std({color: '#7d1b17', roughness: 0.42, bumpMap: T.grime(24, 6, [1, 2]), bumpScale: 0.25}), brass, 0.92, 2.045);
    red.scale.set(0.902, 0.807, 0.9);
    big.add(red);
    const ring = wreath();
    ring.scale.setScalar(1.3);
    ring.position.set(-0.415, 1.12, 0.02);
    big.add(ring);
    const no = mesh(new THREE.PlaneGeometry(0.34, 0.34), std({transparent: true, roughness: 0.6, map: T.tex(512, 512, (g, w, h) => number(g, 24, w / 2, h / 2, 380, '#f3f0ea'))}), big, [-0.415, 1.12, 0.034], false);
    no.renderOrder = 1;
    p.add(big);
    this.hinges.push(big);
    mesh(rbox(1.0, 0.035, 0.09, 0.006), std({color: '#97a3b6', roughness: 0.6}), p, [0, 0.885, 0.04]);
    mesh(rbox(0.98, 0.03, 0.08, 0.014), snow, p, [0, 2.63, 0.036]);

    // corner posts, a ledge with snow on it, and the drift it stands in
    for (const x of [-0.9, 0.9]) mesh(rbox(0.09, 3.5, 0.09, 0.008), std({color: '#8792a6', roughness: 0.6}), p, [x, 1.45, 0.01]);
    mesh(rbox(1.98, 0.07, 0.2, 0.01), std({color: '#8792a6', roughness: 0.6}), p, [0, 3.2, 0.05]);
    const cap = mesh(rbox(1.96, 0.12, 0.2, 0.055), snow, p, [0, 3.275, 0.05]);
    cap.scale.z = 1.05;
    const drift = new THREE.PlaneGeometry(9, 5, 90, 50);
    const q = drift.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < q.count; i++) q.setZ(i, 0.12 * fbm(q.getX(i) * 0.9, q.getY(i) * 0.9, 12) + 0.1 * Math.exp(-Math.pow((q.getY(i) - 2.2) / 0.5, 2)) - 0.16);
    drift.computeVertexNormals();
    mesh(drift, snow, p, [0, 0, 2.2]).rotation.x = -Math.PI / 2;

    const bulbs = fairyLights([v(-0.49, 0.93, 0.05), v(-0.5, 1.8, 0.06), v(-0.49, 2.62, 0.06), v(0, 2.7, 0.07), v(0.49, 2.62, 0.06), v(0.5, 1.8, 0.06), v(0.49, 0.93, 0.05)], 44, 9, 0.0095);
    p.add(bulbs.group);
    return bulbs;
  }

  /** How far door `n` is open, 0 shut to 1 wide. */
  swing(n: number, k: number) {
    this.hinges[n - 1].rotation.y = (n === 24 ? 1 : -1) * 1.85 * k;
  }

  /** Shows the wall with doors 1 to `n` wide open and the rest shut. */
  calendar(n: number, light = 1) {
    this.wall.visible = true;
    for (const d of DOORS) this.swing(d, d <= n && d < 24 ? 1 : 0);
    this.bulbs.level(0.5 * light);
    for (const p of this.pictures) p.color.setScalar(1.5);
  }

  /** What is behind door `n`. */
  hang(n: number, map: THREE.Texture, k = 1.5) {
    const m = this.pictures[n - 1];
    if (!m.map !== !map) m.needsUpdate = true;
    m.map = map;
    m.color.setScalar(k);
  }

  // ---------------------------------------------------------------- the road

  private buildRoad(snow: THREE.Material) {
    const p = this.road;
    p.position.x = XS;
    const geo = new THREE.PlaneGeometry(44, 84, 176, 280);
    const g = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < g.count; i++) {
      // finer near the camera
      const x = g.getX(i) * lerp(0.25, 1, Math.min(1, Math.abs(g.getX(i)) / 22));
      const z = 10 - Math.pow((42 + g.getY(i)) / 84, 1.7) * 78;
      g.setXYZ(i, x, land(x, z), z);
      uv.setXY(i, x / 9, z / 9);
    }
    geo.computeVertexNormals();
    mesh(geo, snow, p);
    // a round sky; the film's camera sees 60 m
    const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 48).scale(-1, 1, 1), new THREE.MeshBasicMaterial({fog: false, map: T.tex(16, 1024, (c, w, h) => {
      const s = c.createLinearGradient(0, 0, 0, h);
      s.addColorStop(0.2, '#02040a');
      s.addColorStop(0.35, '#060b16');
      s.addColorStop(0.42, '#0d172a');
      s.addColorStop(0.465, '#1a2b4a');
      s.addColorStop(0.497, '#2b4269');
      c.fillStyle = s;
      c.fillRect(0, 0, w, h);
    })}));
    sky.position.set(0, 1.5, -2);
    p.add(sky);
    const m0 = this.moon;
    m0.castShadow = true;
    m0.shadow.mapSize.set(2048, 2048);
    m0.shadow.normalBias = 0.03;
    m0.shadow.radius = 4;
    Object.assign(m0.shadow.camera, {left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40});
    p.add(m0, m0.target);
    this.prints = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 8), std({color: '#5b6b86', roughness: 1}), 90);
    this.prints.receiveShadow = true;
    this.prints.frustumCulled = false;
    p.add(this.prints);

    // the pictures: poles with sagging wires, and pines
    p.add(this.wild);
    const wood = std({color: '#1b1a1c', roughness: 0.9});
    const pole = (k: number) => 3.4 - 8 * k;
    for (let k = 0; k < 8; k++) {
      const z = pole(k);
      mesh(new THREE.CylinderGeometry(0.07, 0.1, 7, 12), wood, this.wild, [3.5, 3.4, z]);
      mesh(rbox(1.5, 0.1, 0.1, 0.01), wood, this.wild, [3.5, 6.3, z]);
      if (k < 7)
        for (const x of [-0.65, 0, 0.65]) {
          const pts = Array.from({length: 9}, (_, i) => v(3.5 + x, 6.42 - 0.6 * (1 - Math.pow(i / 4 - 1, 2)), z - i));
          mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.012, 5), wood, this.wild, [0, 0, 0], false);
        }
    }
    const R = rng(23);
    const tree = new THREE.LatheGeometry(Array.from({length: 15}, (_, i) => new THREE.Vector2(i ? (i % 2 ? 1 : 0.62) * (i / 15) * 0.42 + 0.02 : 0, 1 - i / 14)), 9);
    const pines = new THREE.InstancedMesh(tree, std({color: '#0d1720', roughness: 1, side: THREE.DoubleSide}), 70);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 70; i++) {
      const side = i % 2 ? 1 : -1;
      const h = 3 + R() * 5;
      pines.setMatrixAt(i, m.makeScale(h * 0.8, h, h * 0.8).setPosition(side * (6.5 + R() * 12), -0.1, -3 - R() * 40));
    }
    pines.frustumCulled = false;
    this.wild.add(pines);
  }

  private buildStreet(snow: THREE.Material) {
    const p = this.street;
    this.road.add(p);
    const wallM = ['#39424f', '#4a4340', '#334047', '#453b46'].map((color) => std({color, roughness: 0.9, bumpMap: T.grime(8, 3, [2, 2]), bumpScale: 0.5}));
    const dark = new THREE.MeshBasicMaterial({color: '#070b12'});
    const warm = new THREE.MeshBasicMaterial({color: new THREE.Color('#ffb463').multiplyScalar(1.1)});
    const trim = std({color: '#8a93a3', roughness: 0.7});
    const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(0, 2.1)]), {depth: 6, bevelEnabled: false});
    [[-8.6, -7], [8.8, -10], [-8.8, -19], [8.6, -23], [-8.6, -32], [8.8, -37], [0, -44]].forEach(([x, z], i) => {
      const h = new THREE.Group();
      h.position.set(x, 0, z);
      h.rotation.y = x === 0 ? 0 : (-Math.sign(x) * Math.PI) / 2;
      p.add(h);
      const w = wallM[i % 4];
      mesh(new THREE.BoxGeometry(6, 3.2, 6), w, h, [0, 1.6, 0]);
      mesh(gable, w, h, [0, 3.2, -3]);
      for (const k of [-1, 1]) {
        const roof = mesh(rbox(3.95, 0.24, 6.7, 0.1), snow, h, [k * 1.62, 4.3, 0]);
        roof.rotation.z = -k * 0.61;
      }
      mesh(rbox(1.05, 2.1, 0.08), std({color: '#2a1d1a', roughness: 0.7}), h, [0, 1.05, 3.02]);
      for (const [wx, wy, on] of [[-1.9, 1.7, i % 3 === 1], [1.9, 1.7, false], [0, 4.1, i % 3 === 0]] as const) {
        mesh(rbox(1.2, 1.2, 0.08, 0.02), trim, h, [wx, wy, 3.02]);
        mesh(new THREE.PlaneGeometry(1.02, 1.02), on ? warm : dark, h, [wx, wy, 3.07], false);
        mesh(new THREE.BoxGeometry(0.04, 1.02, 0.02), trim, h, [wx, wy, 3.08], false);
        mesh(new THREE.BoxGeometry(1.02, 0.04, 0.02), trim, h, [wx, wy, 3.08], false);
      }
    });
    // one street lamp, and a car nobody has moved for days
    const iron = std({color: '#14171c', roughness: 0.5, metalness: 0.4});
    for (const [x, z] of [[-3.1, -9], [3.1, -26]]) {
      mesh(new THREE.CylinderGeometry(0.04, 0.07, 4.6, 12), iron, p, [x, 2.3, z]);
      mesh(new THREE.CylinderGeometry(0.025, 0.03, 1, 10), iron, p, [x * 0.84, 4.58, z]).rotation.z = Math.PI / 2;
      mesh(new THREE.CylinderGeometry(0.06, 0.24, 0.2, 20), iron, p, [x * 0.71, 4.5, z]);
      mesh(new THREE.SphereGeometry(0.12, 16, 12), this.lamp, p, [x * 0.71, 4.4, z], false);
    }
    mesh(rbox(1.8, 0.75, 4.2, 0.3), snow, p, [3.3, 0.55, -14]);
    mesh(rbox(1.6, 0.7, 2.2, 0.3), snow, p, [3.3, 1.1, -14.2]);

    const f = this.pane;
    this.road.add(f);
    const sash = std({color: '#6d7480', roughness: 0.5});
    for (const x of [-0.5, 0, 0.5]) mesh(rbox(x ? 0.07 : 0.035, 1.5, 0.05, 0.006), sash, f, [x, 0, 0]);
    for (const y of [-0.72, 0, 0.72]) mesh(rbox(1.07, y ? 0.07 : 0.035, 0.05, 0.006), sash, f, [0, y, 0]);
    mesh(rbox(1.2, 0.04, 0.16, 0.008), sash, f, [0, -0.77, 0.06]);
    mesh(rbox(1.0, 0.05, 0.05, 0.02), snow, f, [0, -0.66, -0.04]);
  }

  /** Moonlight from behind and to the left of the spot `z` on the road, so that shadows fall toward the camera. */
  moonOver(z: number, k: number) {
    this.moon.intensity = k;
    this.moon.target.position.set(0, 0, z);
    this.moon.position.set(-9, 11, z - 15);
  }

  /** Footprints from `z0` to `z1` along the road, `size` 1 for a grown man. */
  trail(z0: number, z1: number, x = 0, size = 1, gap = 0.62) {
    const m = new THREE.Matrix4();
    const n = Math.min(90, Math.floor(Math.abs(z1 - z0) / gap));
    for (let i = 0; i < 90; i++) {
      const side = i % 2 ? 1 : -1;
      const z = z1 + Math.sign(z0 - z1) * (i + 0.6) * gap;
      const px = x + side * 0.11 * size + 0.05 * n1(i * 0.7, 3);
      if (i < n) m.makeScale(0.06 * size, 0.012, 0.15 * size).setPosition(px, land(px, z) + 0.004, z);
      else m.makeScale(0, 0, 0);
      this.prints.setMatrixAt(i, m);
    }
    this.prints.instanceMatrix.needsUpdate = true;
  }

  /** Height of the snow, for feet. */
  ground(x: number, z: number) {
    return land(x, z);
  }

  /** Snow in the air, in a box of `size` around `at`. `r` is the size of the flakes, `wind` metres a second. */
  snow(t: number, at: V3, size: V3, o: {r?: number; wind?: number; fall?: number; k?: number} = {}) {
    this.flakes.visible = true;
    this.white.color.set('#c4d3ea').multiplyScalar(o.k ?? 0.5);
    const R = rng(5);
    const m = new THREE.Matrix4();
    const wrap = (x: number, d: number) => (((x % d) + d) % d) - d / 2;
    for (let i = 0; i < 520; i++) {
      const a = [R(), R(), R(), R()];
      const r = (o.r ?? 0.012) * (0.35 + 0.9 * a[3] * a[3]);
      const x = wrap(a[0] * size.x + t * (o.wind ?? 0.25) * (0.7 + 0.6 * a[3]) + 0.14 * n1(t * 0.6, i), size.x);
      const y = wrap(a[1] * size.y - t * (o.fall ?? 0.75) * (0.6 + 0.6 * a[3]), size.y);
      this.flakes.setMatrixAt(i, m.makeScale(r, r, r).setPosition(at.x + x, at.y + y, at.z + wrap(a[2] * size.z + 0.1 * Math.sin(t * 0.7 + i), size.z)));
    }
    this.flakes.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- the coat stand

  private buildCoat() {
    const p = this.coat;
    p.position.copy(COAT);
    const wood = std({color: '#2a1b11', roughness: 0.6});
    const wool = std({color: '#1c2027', roughness: 1, side: THREE.DoubleSide, bumpMap: T.weave([8, 8]), bumpScale: 0.5});
    mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.78, 12), wood, p, [0, 0.89, 0]);
    mesh(new THREE.SphereGeometry(0.035, 16, 12), wood, p, [0, 1.8, 0]);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + 0.3;
      const leg = new Tube(10, 10);
      leg.set(bend(v(0, 0.2, 0), v(Math.cos(a) * 0.12, 0.14, Math.sin(a) * 0.12), v(Math.cos(a) * 0.24, 0.02, Math.sin(a) * 0.24), 10), () => 0.016);
      mesh(leg.geo, wood, p);
    }
    const profile = [[0.055, 1.66], [0.09, 1.62], [0.19, 1.55], [0.235, 1.44], [0.215, 1.2], [0.2, 1.05], [0.23, 0.8], [0.27, 0.46], [0.262, 0.45]].map(([a, b]) => new THREE.Vector2(a, b));
    const body = new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(40), 72);
    const b = body.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < b.count; i++) {
      const a = Math.atan2(b.getZ(i), b.getX(i));
      const low = clamp((1.3 - b.getY(i)) / 0.8);
      const fold = 1 + low * (0.1 * Math.sin(a * 7 + b.getY(i) * 2) + 0.05 * Math.sin(a * 13));
      b.setXYZ(i, b.getX(i) * fold, b.getY(i), b.getZ(i) * fold * 0.62);
    }
    body.computeVertexNormals();
    mesh(body, wool, p);
    for (const k of [-1, 1]) {
      const arm = new Tube(20, 16);
      arm.set(bend(v(k * 0.19, 1.5, 0), v(k * 0.29, 1.15, 0.02), v(k * 0.27, 0.8, 0.05), 20), (u) => 0.062 - 0.012 * u);
      mesh(arm.geo, wool, p);
    }
    const horn = std({color: '#6b5a45', roughness: 0.35});
    for (let i = 0; i < 4; i++) for (const k of [-1, 1]) mesh(new THREE.SphereGeometry(0.014, 14, 10), horn, p, [k * 0.055, 1.24 - i * 0.13, 0.142 + (i === 0 ? 0.004 : 0)]).scale.z = 0.5;
    for (const k of [-1, 1]) {
      const lapel = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(k * 0.075, 0.2), new THREE.Vector2(k * 0.12, 0.17), new THREE.Vector2(k * 0.105, 0.24), new THREE.Vector2(k * 0.05, 0.33), new THREE.Vector2(0, 0.26)]);
      const l = mesh(new THREE.ExtrudeGeometry(lapel, {depth: 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2}), std({color: '#262b34', roughness: 1}), p, [k * 0.004, 1.28, 0.135]);
      l.rotation.set(-0.2, k * 0.35, 0);
    }
    const felt = std({color: '#15171b', roughness: 0.95});
    const brim = mesh(new THREE.CylinderGeometry(0.17, 0.175, 0.012, 40), felt, p, [0, 1.785, 0.01]);
    brim.rotation.x = 0.08;
    const crown = mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.13, 32), felt, p, [0, 1.85, 0]);
    crown.rotation.x = 0.08;
  }
}

const shelf = new Map<string, {rt: THREE.WebGLRenderTarget; bytes: Uint8Array; g: CanvasRenderingContext2D}>();
/** Photographs whatever `set` puts on the empty stage. The caller has to put its own scene back afterwards. */
export const shoot = (s: Stage, rt: THREE.WebGLRenderTarget, cam: () => Cam, set: () => void) => {
  s.reset(0);
  set();
  const c = cam();
  const lens = new THREE.PerspectiveCamera(c.fov, rt.width / rt.height, 0.02, 70);
  lens.position.copy(c.pos);
  lens.lookAt(c.look);
  s.r.setRenderTarget(rt);
  s.r.render(s.scene, lens);
  s.r.setRenderTarget(null);
};
/** The same as a flat picture that can be drawn on the phone. One picture is kept per name. */
export const picture = (s: Stage, name: string, w: number, h: number, cam: () => Cam, set: () => void) => {
  let k = shelf.get(name);
  if (!k) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    k = {rt: new THREE.WebGLRenderTarget(w, h, {type: THREE.UnsignedByteType, samples: 4, colorSpace: THREE.SRGBColorSpace}), bytes: new Uint8Array(w * h * 4), g: c.getContext('2d')!};
    shelf.set(name, k);
  }
  shoot(s, k.rt, cam, set);
  s.r.readRenderTargetPixels(k.rt, 0, 0, w, h, k.bytes);
  const im = k.g.createImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(k.bytes.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
  k.g.putImageData(im, 0, 0);
  return k.g.canvas;
};

const made = new WeakMap<Stage, Props>();
/** Builds this video's props the first time a shot asks for them. */
export const props = (s: Stage) => {
  let p = made.get(s);
  if (!p) made.set(s, (p = new Props(s)));
  return p;
};

import * as THREE from 'three';
import {BED, fairyLights, mesh, pillowGeo, rbox, std, swingDoor} from '../three/room';
import type {Stage} from '../three/stage';
import * as T from '../three/textures';
import {clamp, lerp, n1, rng, v, V3} from '../three/util';

/** The bed stands this much taller than on Night 1, so that someone fits under it. */
export const LIFT = 0.27;
/** The front door, far from the other sets so that they never light each other. */
export const X1 = 90;
/** Where the rules are taped, and how a page or a kid lies there: facing the floor, top toward the room. */
export const NOTE = v(-0.42, 0.4285, 0.95);
export const DOWN = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(0, 0, -1), v(1, 0, 0), v(0, -1, 0)));

/** Dad signed the note after rule 2. Rule 3 sits below his name, in another pen and another hand. Nobody says so. */
const rules = () =>
  T.tex(1280, 1600, (g, w, h) => {
    g.fillStyle = '#efe4c6';
    g.fillRect(0, 0, w, h);
    const R = rng(3);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(90,60,20,${R() * 0.06})`;
      g.fillRect(R() * w, R() * h, 2 + R() * 8, 2);
    }
    g.strokeStyle = 'rgba(90,130,190,.33)';
    g.lineWidth = 5;
    for (let y = 300; y < h; y += 176) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    g.strokeStyle = 'rgba(200,70,60,.35)';
    g.beginPath();
    g.moveTo(118, 0);
    g.lineTo(118, h);
    g.stroke();
    // folded twice in a pocket
    for (const [x, y, ww, hh] of [[0, 520, w, 12], [0, 1050, w, 12], [w / 2 - 6, 0, 12, h]]) {
      g.fillStyle = 'rgba(70,45,15,.13)';
      g.fillRect(x, y, ww, hh);
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.fillRect(x + (ww < hh ? 12 : 0), y + (ww < hh ? 0 : 12), ww < hh ? 6 : ww, ww < hh ? hh : 6);
    }
    const dad = '#1f3566';
    const write = (s: string, x: number, y: number, px: number, font = 'Gochi Hand', color = dad, tilt = 0) => {
      g.save();
      g.translate(x, y);
      g.rotate(tilt);
      g.fillStyle = color;
      g.font = `${px}px "${font}"`;
      g.fillText(s, 0, 0);
      g.restore();
    };
    write('WHEN YOU HIDE', 150, 200, 158, 'Gochi Hand', '#a81f1a', -0.012);
    write('1. Don’t make', 70, 452, 176, 'Gochi Hand', dad, -0.01);
    write('a sound.', 250, 628, 176, 'Gochi Hand', dad, -0.006);
    write('2. No glasses?', 70, 838, 176, 'Gochi Hand', dad, -0.012);
    write('Not Dad.', 250, 1012, 176, 'Gochi Hand', dad, -0.004);
    write('love, Dad', 690, 1190, 130, 'Gochi Hand', dad, -0.05);
    write('3. Trust the phone.', 64, 1450, 170, 'Reenie Beanie', '#0d0d10', 0.022);
  });

const mat = () =>
  T.tex(1024, 640, (g, w, h) => {
    g.fillStyle = '#6d5236';
    g.fillRect(0, 0, w, h);
    const R = rng(8);
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = `rgba(${R() > 0.5 ? '200,160,110' : '24,14,4'},${R() * 0.3})`;
      g.fillRect(R() * w, R() * h, 2, 5 + R() * 8);
    }
    g.fillStyle = '#17110b';
    g.textAlign = 'center';
    g.font = '900 210px Archivo';
    g.fillText('WELCOME', w / 2, 290, w - 120);
    g.fillText('HOME', w / 2, 520, w - 420);
    g.strokeStyle = '#17110b';
    g.lineWidth = 16;
    g.strokeRect(36, 36, w - 72, h - 72);
  });

/** Black street, two houses with a light on, and the snow in the air. */
const street = () =>
  T.tex(1024, 768, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#0a1120');
    s.addColorStop(0.62, '#1d2c44');
    s.addColorStop(1, '#4c627f');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0d1523';
    for (const [x, y, ww, hh] of [[40, 380, 300, 260], [680, 350, 320, 300]]) {
      g.fillRect(x, y, ww, hh);
      g.beginPath();
      g.moveTo(x - 30, y);
      g.lineTo(x + ww / 2, y - 110);
      g.lineTo(x + ww + 30, y);
      g.fill();
    }
    g.fillStyle = '#c98d46';
    g.fillRect(740, 430, 46, 60);
    g.fillStyle = '#c9d6ea';
    g.fillRect(0, 610, w, h - 610);
    const R = rng(4);
    for (const [x, r] of [[420, 90], [560, 120], [610, 70]]) {
      for (let i = 0; i < 60; i++) {
        const a = R();
        g.strokeStyle = '#0b1220';
        g.lineWidth = 6 * (1 - a) + 1;
        g.beginPath();
        g.moveTo(x, 640 - a * r * 3);
        g.lineTo(x + (R() - 0.5) * r * 1.4 * (1 - a), 640 - a * r * 3 - R() * 60);
        g.stroke();
      }
      g.fillStyle = '#0b1220';
      g.fillRect(x - 5, 640 - r * 3, 10, r * 3);
    }
  });

const WAVES = 2;

export class Props {
  /** Slats, mattress ticking and the note, seen from the floor. */
  readonly under = new THREE.Group();
  private slats: THREE.Mesh[] = [];
  private paper = new THREE.Group();
  /** The two pillows that were you. */
  readonly pillows: THREE.Mesh[];
  readonly porch = new THREE.Group();
  readonly front: THREE.Group;
  readonly garland: ReturnType<typeof fairyLights>;
  private sky = new THREE.MeshBasicMaterial({map: street()});
  private white = new THREE.MeshBasicMaterial();
  private prints: THREE.InstancedMesh;
  private flakes: THREE.InstancedMesh;
  private specks: THREE.InstancedMesh;
  private waves: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];

  constructor(s: Stage) {
    const {env} = s.room;
    this.pillows = [0, 1].map(() => mesh(pillowGeo(), std({color: '#dcd8cf', bumpMap: T.weave([10, 10]), bumpScale: 0.1, roughness: 0.95}), s.extra));

    // under the bed
    const u = this.under;
    s.extra.add(u);
    const tick = mesh(new THREE.PlaneGeometry(2, 1.08), std({roughness: 1, bumpMap: T.weave([14, 8]), bumpScale: 0.6, map: T.tex(256, 128, (g, w, h) => {
      g.fillStyle = '#8b8d92';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#4d5668';
      for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 7, h);
    }, true, [4, 1])}), u, [BED.x, 0.4485, (BED.z0 + BED.z1) / 2], false);
    tick.quaternion.copy(DOWN);
    const pine = std({map: T.planks([176, 132, 84], 61, [1, 0.12], 2), roughness: 0.7});
    const board = new THREE.BoxGeometry(1.06, 0.014, 0.078, 28, 1, 1);
    const bow = board.attributes.position.clone() as THREE.BufferAttribute;
    for (let i = 0; i < bow.count; i++) bow.setY(i, bow.getY(i) - 0.03 * (1 - Math.pow(bow.getX(i) / 0.53, 2)));
    board.morphAttributes.position = [bow];
    for (let k = 0; k < 13; k++) this.slats.push(mesh(board, pine, u, [BED.x, 0.439, BED.z0 + 0.1 + k * 0.15]));
    const page = new THREE.PlaneGeometry(0.2, 0.25, 14, 14);
    const pp = page.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) pp.setZ(i, 0.016 * Math.pow(clamp((-pp.getY(i) - 0.02) / 0.105), 2) * (0.4 + 0.6 * clamp((pp.getX(i) + 0.1) / 0.2)) + 0.0016 * Math.sin(pp.getX(i) * 40 + pp.getY(i) * 22));
    page.computeVertexNormals();
    mesh(page, std({map: rules(), roughness: 0.95, side: THREE.DoubleSide}), this.paper);
    for (const [x, y, r] of [[-0.085, 0.118, 0.7], [0.088, 0.115, -0.6]]) {
      const tape = mesh(new THREE.PlaneGeometry(0.062, 0.022), std({color: '#d9cfa4', transparent: true, opacity: 0.72, roughness: 0.35}), this.paper, [x, y, 0.003], false);
      tape.rotation.z = r;
    }
    this.paper.quaternion.copy(DOWN);
    u.add(this.paper);

    // the front door
    const p = this.porch;
    p.position.x = X1;
    s.extra.add(p);
    const bump = T.grime(16, 2, [3, 2]);
    const wall = std({map: T.wallpaper('#94866f', '#887a64', [2.4, 1]), bumpMap: bump, bumpScale: 0.6, roughness: 0.92});
    const trim = std({color: '#d5d0c5', roughness: 0.5});
    const boards = T.planks([110, 72, 44], 23, [0.9, 1.7]);
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => mesh(new THREE.BoxGeometry(w, h, d), m, p, [x, y, z]);
    box(2.3, 0.1, 4.6, 0, -0.05, 2.24, std({map: boards, bumpMap: boards, bumpScale: 1, roughness: 0.4, envMap: env, envMapIntensity: 0.2}));
    box(2.3, 0.1, 4.6, 0, 2.6, 2.24, std({color: '#b9b6ae', roughness: 0.95}));
    for (const x of [-1.15, 1.15]) {
      box(0.1, 2.6, 4.6, x, 1.3, 2.24, wall);
      box(0.02, 0.13, 4.5, x * 0.948, 0.065, 2.24, trim);
      box(0.62, 2.6, 0.12, Math.sign(x) * 0.78, 1.3, 0, wall);
      box(0.09, 2.13, 0.03, Math.sign(x) * 0.515, 1.065, 0.065, trim);
    }
    box(1.0, 0.54, 0.12, 0, 2.33, 0, wall);
    box(1.12, 0.09, 0.032, 0, 2.105, 0.066, trim);
    this.front = swingDoor(std({color: '#6e1f1c', roughness: 0.42, bumpMap: T.grime(24, 6, [1, 2]), bumpScale: 0.25}), std({color: '#b08a4a', roughness: 0.28, metalness: 0.9, envMap: env, envMapIntensity: 0.7}), 0.92, 2.045);
    this.front.position.set(0.465, 0.012, -0.02);
    p.add(this.front);
    const wreath = new THREE.Group();
    wreath.position.set(-0.46, 1.5, -0.045);
    wreath.rotation.y = Math.PI;
    this.front.add(wreath);
    const R = rng(71);
    const needle = new THREE.InstancedMesh(new THREE.ConeGeometry(0.011, 0.085, 5), std({color: '#fff', roughness: 1}), 420);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < 420; i++) {
      const a = R() * Math.PI * 2;
      const o = v(Math.cos(a), Math.sin(a), 0);
      const d = o.clone().multiplyScalar(R() - 0.5).add(v(-Math.sin(a), Math.cos(a), (R() - 0.2) * 0.9)).normalize();
      q.setFromUnitVectors(v(0, 1, 0), d);
      needle.setMatrixAt(i, m.compose(o.multiplyScalar(0.16 + (R() - 0.5) * 0.05).add(v(0, 0, 0.02 + R() * 0.03)), q, v(1, 1, 1)));
      needle.setColorAt(i, new THREE.Color().setHSL(0.34 + R() * 0.05, 0.4, 0.09 + R() * 0.1));
    }
    needle.castShadow = true;
    wreath.add(needle);
    const red = std({color: '#b3201b', roughness: 0.4});
    for (const k of [-1, 1]) {
      const loop = mesh(new THREE.TorusGeometry(0.036, 0.011, 8, 22), red, wreath, [k * 0.036, -0.16, 0.07]);
      loop.scale.set(1.2, 0.8, 1.4);
      loop.rotation.z = k * 0.5;
      const tail = mesh(rbox(0.022, 0.11, 0.006, 0.002), red, wreath, [k * 0.024, -0.22, 0.066]);
      tail.rotation.z = k * 0.28;
    }
    this.garland = fairyLights([v(-0.6, 0.35, 0.09), v(-0.6, 1.2, 0.1), v(-0.6, 2.12, 0.1), v(0, 2.2, 0.11), v(0.6, 2.12, 0.1), v(0.6, 1.2, 0.1), v(0.6, 0.35, 0.09)], 46, 12, 0.013);
    p.add(this.garland.group);
    const rug = mesh(rbox(0.8, 0.02, 0.5, 0.008), std({color: '#4a3722', roughness: 1}), p, [0, 0.01, 0.42]);
    rug.castShadow = false;
    const word = mesh(new THREE.PlaneGeometry(0.78, 0.48), std({map: mat(), bumpMap: T.weave([20, 14]), bumpScale: 1.4, roughness: 1}), p, [0, 0.0208, 0.42]);
    word.rotation.x = -Math.PI / 2;
    const snow = std({color: '#dfe7f4', roughness: 1, bumpMap: T.grime(10, 5, [5, 5]), bumpScale: 2});
    box(12, 0.1, 9, 0, -0.1, -4.62, snow);
    box(1.5, 0.07, 1.0, 0, -0.035, -0.58, snow);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(13, 9.75), this.sky);
    sky.position.set(0, 2.5, -8.6);
    p.add(sky);

    // snow in the air, and what their feet carried in
    this.flakes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), this.white, 240);
    p.add(this.flakes);
    this.prints = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 10), std({color: '#eef3fb', roughness: 0.75}), 26);
    this.prints.receiveShadow = this.prints.castShadow = true;
    p.add(this.prints);

    // dust, and the rings that show a sound
    this.specks = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), std({color: '#d8d2c6', roughness: 1, emissive: '#5a6a80', emissiveIntensity: 0.25}), 150);
    for (const im of [this.flakes, this.prints, this.specks]) im.frustumCulled = false;
    s.extra.add(this.specks);
    for (let k = 0; k < WAVES; k++) {
      const w = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 12),
        new THREE.ShaderMaterial({
          uniforms: {uC: {value: new THREE.Color()}, uR: {value: 0}, uL: {value: 0.3}, uN: {value: 1}, uK: {value: 1}},
          vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
          fragmentShader: `varying vec2 vP; uniform vec3 uC; uniform float uR, uL, uN, uK;
            void main(){ float d = length(vP); float a = 0.0;
              for (int i=0;i<14;i++){ float r = uR - float(i)*uL; if (float(i) >= uN || r < 0.02) break; float w = 0.007 + 0.014*r; float e = (d-r)/w;
                a += (e > 0.0 ? exp(-e*e) : exp(-e*e*0.08)*0.8)*exp(-r*uK); }
              gl_FragColor = vec4(uC*a, 1.0); }`,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        }),
      );
      w.rotation.x = -Math.PI / 2;
      s.extra.add(w);
      this.waves.push(w);
    }
    // built in the middle of a frame, after the stage hid everything
    for (const o of s.extra.children) o.visible = false;
  }

  /** Shows the underside of the bed. `k` is someone's weight on the mattress at depth `z`. */
  sag(k = 0, z = 0.95) {
    this.under.visible = true;
    const by = (zz: number) => k * Math.exp(-Math.pow((zz - z) / 0.4, 2));
    for (const s of this.slats) s.morphTargetInfluences![0] = by(s.position.z);
    this.paper.position.copy(NOTE);
    this.paper.position.y -= 0.03 * by(NOTE.z) * (1 - Math.pow((NOTE.x - BED.x) / 0.53, 2));
  }

  /** Rings on the floor. `r` how far the first has travelled, `n` how many follow it, `gap` metres between them, `fade` per metre. */
  wave(i: number, at: V3, r: number, color: THREE.ColorRepresentation, k: number, o: {n?: number; gap?: number; fade?: number} = {}) {
    const w = this.waves[i];
    const u = w.material.uniforms;
    w.visible = k > 0.002;
    w.position.copy(at);
    u.uC.value.set(color).multiplyScalar(k);
    u.uR.value = r;
    u.uN.value = o.n ?? 3;
    u.uL.value = o.gap ?? 0.16;
    u.uK.value = o.fade ?? 0.9;
  }

  /** Motes that hang in the light around `at`, and (after `fall`) grit shaken out of the slats above it. */
  dust(t: number, at: V3, fall = 1e9, spread = 0.5) {
    this.specks.visible = true;
    const R = rng(17);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 150; i++) {
      const a = [R(), R(), R(), R()];
      let r: number;
      let x = at.x + (a[0] - 0.5) * spread;
      let z = at.z + (a[1] - 0.5) * spread;
      let y: number;
      if (i < 50) {
        r = 0.0004 + 0.0007 * a[3];
        x += 0.03 * n1(t * 0.3, i);
        z += 0.03 * n1(t * 0.26, i + 90);
        y = 0.03 + ((((a[2] * 0.4 - t * (0.006 + 0.012 * a[3])) % 0.4) + 0.4) % 0.4);
      } else {
        const age = t - fall - a[2] * a[2] * 0.5;
        r = age > 0 ? 0.0005 + 0.0016 * a[3] * a[3] : 0;
        y = 0.43 - Math.max(0, age) * (0.1 + 0.42 * a[3]) - 0.5 * a[3] * Math.pow(Math.max(0, age), 2);
        x += 0.02 * n1(t * 1.3, i);
        if (y < 0.004) y = 0.004;
      }
      this.specks.setMatrixAt(i, m.makeScale(r, r, r).setPosition(x, y, z));
    }
    this.specks.instanceMatrix.needsUpdate = true;
  }

  /** The front-door set, with the snow falling. `trail` 0..2: how many people have walked in. */
  outside(t: number, o: {open: number; lights: number; sky: number; trail: number; snow?: number}) {
    this.porch.visible = true;
    this.front.rotation.y = o.open;
    this.garland.level(o.lights);
    this.sky.color.setScalar(o.sky);
    this.white.color.set('#c4d3ea').multiplyScalar(0.35 + 0.6 * o.sky);
    const R = rng(5);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 240; i++) {
      const a = [R(), R(), R(), R()];
      const z = -0.35 - 4.6 * a[0];
      const y = (((a[1] * 3 - t * (0.42 + 0.3 * a[3]) * (o.snow ?? 1)) % 3) + 3) % 3;
      const r = 0.005 + 0.009 * a[3];
      this.flakes.setMatrixAt(i, m.makeScale(r, r, r).setPosition((a[2] - 0.5) * 3.4 + 0.12 * n1(t * 0.6, i) + 0.1 * Math.sin(t * 0.7 + i), y, z));
    }
    this.flakes.instanceMatrix.needsUpdate = true;
    // two people came in: the first turned right, the second came straight at you
    const flat = new THREE.Quaternion();
    for (let i = 0; i < 26; i++) {
      const who = i < 13 ? 0 : 1;
      const k = i % 13;
      const step = Math.floor(k / 2);
      const side = step % 2 ? 1 : -1;
      const on = step < 6 && o.trail * 6 - who * 6 >= step && k < 12;
      const z = 0.36 + step * 0.27;
      const bend = who ? -0.02 * step : 0.045 * step * step * 0.5;
      const yaw = who ? -0.08 : 0.32 * (step / 5) + 0.05;
      const melt = 1 - step * 0.07;
      flat.setFromEuler(new THREE.Euler(0, yaw, 0));
      const along = k % 2 ? 0.044 : -0.05; // sole, then heel
      const base = v((who ? -0.17 : 0.17) + bend + side * 0.062, step < 1 ? 0.0215 : 0.001, z).add(v(Math.sin(yaw) * along, 0, Math.cos(yaw) * along));
      const sz = k % 2 ? v(0.034, 0.0075, 0.05) : v(0.026, 0.0075, 0.032);
      this.prints.setMatrixAt(i, m.compose(base, flat, on ? sz.multiplyScalar(melt) : v(1e-5, 1e-5, 1e-5)));
    }
    this.prints.instanceMatrix.needsUpdate = true;
  }

  /** Lays pillow `i` somewhere: on the bed, or on the floor in front of you. */
  pillow(i: number, at: V3, rot: [number, number, number], squash = 1) {
    const p = this.pillows[i];
    p.visible = true;
    p.position.copy(at);
    p.rotation.set(...rot);
    p.scale.set(lerp(1.08, 1, squash), squash, lerp(1.08, 1, squash));
  }
}

const made = new WeakMap<Stage, Props>();
/** Builds this video's props the first time a shot asks for them. */
export const props = (s: Stage) => {
  let p = made.get(s);
  if (!p) made.set(s, (p = new Props(s)));
  return p;
};

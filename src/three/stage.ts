import * as THREE from 'three';
import {FPS} from '../timeline';
import {DAD, Figure, KID, UNKNOWN} from './figure';
import {Phone} from './phone';
import {Beam, Look, LOOK, Post} from './post';
import {Room} from './room';
import {clamp, n1, v, V3} from './util';
import {Xmas} from './xmas';

// Bump maps divide by zero on faces seen exactly edge-on, and the bloom turns each such pixel into a white blotch.
THREE.ShaderChunk.bumpmap_pars_fragment = THREE.ShaderChunk.bumpmap_pars_fragment.replace('return normalize(', 'return !( abs( fDet ) > 0.01 ) ? surf_norm : normalize(');

export interface Cam {
  pos: V3;
  look: V3;
  fov: number;
  roll?: number;
  /** focus distance, or a point to keep sharp */
  focus?: number | V3;
  blur?: number;
  shake?: number;
}
export interface Shot {
  t0: number;
  /** Camera at a time; asked twice per frame so motion blur can compare. */
  cam: (t: number, s: Stage) => Cam;
  /** Puts everything in place; must not depend on earlier frames. */
  set: (t: number, s: Stage) => Partial<Look> | void;
  enter?: 'whipL' | 'whipR' | 'push';
  exit?: 'whipL' | 'whipR' | 'push';
}
interface SpotSpec {
  from: V3;
  to: V3;
  color: THREE.ColorRepresentation;
  power: number;
  angle: number;
  soft?: number;
  beam?: number;
  size?: number;
  near?: number;
  radius?: number;
  shadow?: boolean;
  /** How far shadows start off a surface, in metres. A light from far away needs more, or round things get stripes. */
  bias?: number;
}

const softboxes = (r: THREE.WebGLRenderer) => {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#0a0c10');
  const panel = (w: number, h: number, c: string, k: number, at: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide}));
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(2.4, 2.4, '#fff1dc', 7, [0, 4, 0.5]);
  panel(1, 3, '#bcd6ff', 5, [-4, 1, 1]);
  panel(0.7, 2.6, '#ffffff', 4, [4, 1.2, -1.5]);
  panel(3, 0.6, '#ffd3a0', 2, [0, 0.4, -4]);
  const g = new THREE.PMREMGenerator(r);
  const t = g.fromScene(s, 0.02).texture;
  g.dispose();
  return t;
};

export class Stage {
  readonly r: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly cam: THREE.PerspectiveCamera;
  readonly post: Post;
  readonly room: Room;
  readonly xmas: Xmas;
  readonly phone: Phone;
  readonly kid = new Figure(KID);
  readonly dad = new Figure(DAD);
  readonly real = new Figure(DAD);
  readonly unk = new Figure(UNKNOWN);
  /** Props that belong to one video only. Everything in here is hidden until a shot shows it. */
  readonly extra = new THREE.Group();
  private spots: THREE.SpotLight[] = [];
  private points: THREE.PointLight[] = [];
  private hemi = new THREE.HemisphereLight('#fff', '#000', 0);
  private beams: Beam[] = [];

  constructor(canvas: HTMLCanvasElement, w: number, h: number, private shots: Shot[]) {
    this.r = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
    this.r.setSize(w, h, false);
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; // the grade does its own encoding
    this.cam = new THREE.PerspectiveCamera(40, w / h, 0.02, 240);
    this.post = new Post(this.r, w, h, 4);
    const env = softboxes(this.r);
    this.room = new Room(env);
    this.xmas = new Xmas(env);
    this.phone = new Phone(env, this.kid.skin);
    this.scene.add(this.room.group, this.xmas.group, this.phone.group, this.kid.group, this.dad.group, this.real.group, this.unk.group, this.extra, this.hemi);
    for (let i = 0; i < 3; i++) {
      const l = new THREE.SpotLight('#fff', 0, 0, 0.6, 0.6, 2);
      l.castShadow = true;
      l.shadow.mapSize.set(i ? 1024 : 2048, i ? 1024 : 2048);
      l.shadow.bias = -0.0006;
      l.shadow.normalBias = 0.012;
      this.scene.add(l, l.target);
      this.spots.push(l);
    }
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight('#fff', 0, 0, 2);
      this.scene.add(l);
      this.points.push(l);
    }
    this.photograph();
  }

  /** The framed photos: the kid with a dad who wears glasses. */
  private photograph() {
    this.reset(0);
    this.room.group.visible = false;
    this.xmas.group.visible = true;
    this.xmas.lights.level(0.5);
    this.real.pose({at: [30.2, 0, 0.1], yaw: 0.12, lean: 0.12, head: [-0.12, 0.05, -0.1], R: {to: [-0.3, 1.02, 0.2], curl: 0.3}, L: {to: [0.2, 0.75, 0.12]}, eyes: {happy: 1}});
    this.real.glasses.visible = true;
    this.kid.pose({at: [29.82, 0, 0.3], yaw: 0.1, head: [0.1, -0.05, 0.12], R: {to: [-0.34, 1.12, 0.1], curl: 0.1}, eyes: {happy: 1}});
    this.spot({from: v(29.4, 2.2, 3), to: v(30, 1, 0), color: '#ffe6c4', power: 60, angle: 0.5});
    this.point({at: v(31.5, 1.5, 1), color: '#ffcf9a', power: 5});
    this.ambient('#ffe9cf', '#7a5a3c', 1.6);
    const cam = new THREE.PerspectiveCamera(24, 0.8, 0.1, 30);
    cam.position.set(30.05, 1.42, 3.3);
    cam.lookAt(30.0, 1.36, 0);
    const rt = new THREE.WebGLRenderTarget(480, 600, {type: THREE.UnsignedByteType, samples: 4, colorSpace: THREE.SRGBColorSpace});
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.setRenderTarget(rt);
    this.r.render(this.scene, cam);
    this.r.setRenderTarget(null);
    this.r.toneMapping = THREE.NoToneMapping;
    for (const m of this.room.photos) {
      m.map = rt.texture;
      m.needsUpdate = true;
    }
  }

  private nextSpot = 0;
  private nextPoint = 0;
  spot(s: SpotSpec) {
    const l = this.spots[this.nextSpot++];
    if (!l) throw new Error('Only three spotlights per shot');
    l.visible = true;
    l.position.copy(s.from);
    l.target.position.copy(s.to);
    l.color.set(s.color);
    l.intensity = s.power;
    l.angle = s.angle;
    l.penumbra = s.soft ?? 0.7;
    l.castShadow = s.shadow ?? true;
    l.shadow.radius = s.radius ?? 5;
    l.shadow.normalBias = s.bias ?? 0.012;
    l.shadow.camera.near = s.near ?? 0.05;
    l.shadow.camera.far = 14;
    l.shadow.camera.updateProjectionMatrix();
    if (s.beam) this.beams.push({light: l, density: s.beam});
  }
  point(p: {at: V3; color: THREE.ColorRepresentation; power: number}) {
    const l = this.points[this.nextPoint++];
    if (!l) throw new Error('Only two point lights per shot');
    l.position.copy(p.at);
    l.color.set(p.color);
    l.intensity = p.power;
  }
  ambient(sky: THREE.ColorRepresentation, ground: THREE.ColorRepresentation, k: number) {
    this.hemi.color.set(sky);
    this.hemi.groundColor.set(ground);
    this.hemi.intensity = k;
  }
  rim(color: THREE.ColorRepresentation, k: number, who: Figure[] = [this.kid, this.dad, this.real, this.unk]) {
    for (const f of who) f.rim.value.set(color).multiplyScalar(k);
  }

  /** A camera spot in front of someone's face: `d` metres away, turned `yaw` around and `pitch` above it. */
  inFront(f: Figure, d: number, yaw = 0, pitch = 0): {pos: V3; look: V3} {
    f.group.updateMatrixWorld(true);
    const look = f.head.localToWorld(v(0, 0.01, f.b.head[2] * 0.8));
    return {look, pos: f.head.localToWorld(v(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, f.b.head[2] * 0.8 + Math.cos(yaw) * Math.cos(pitch) * d))};
  }

  private reset(t: number) {
    const {room, xmas, phone} = this;
    this.nextSpot = this.nextPoint = 0;
    this.beams = [];
    for (const l of this.spots) {
      l.visible = true;
      l.intensity = 0;
      l.castShadow = true;
      l.position.set(0, 50, 0);
      l.target.position.set(0, 49, 0);
    }
    for (const l of this.points) l.intensity = 0;
    for (const f of [this.kid, this.dad, this.real, this.unk]) {
      f.group.visible = false;
      f.glasses.visible = false;
      f.crack.visible = false;
      f.glint.color.setScalar(0);
      f.hat.visible = false;
      f.head.visible = true;
      f.shade(1);
    }
    for (const o of this.extra.children) o.visible = false;
    this.rim('#000', 0);
    this.ambient('#000', '#000', 0);
    room.raise(0);
    room.group.visible = true;
    xmas.group.visible = false;
    room.south.visible = true;
    room.headboard.visible = true;
    room.runner.visible = true;
    room.door.rotation.y = 0;
    room.farDoor.rotation.y = 0;
    room.lampBulb.color.setScalar(0);
    room.toggle.rotation.x = -0.35;
    room.lights.level(0);
    room.farGlow.color.setScalar(0);
    room.nightSky.color.setScalar(1);
    room.wear('made');
    room.duvetGlow.color.value.setRGB(0, 0, 0);
    room.feet([]);
    room.leak(new THREE.Color(0, 0, 0));
    room.clock.visible = true;
    room.clock.rotation.y = 2.6;
    room.clock.position.set(-0.1, 0.52, -0.02);
    room.glass.visible = true;
    room.glass.position.set(0.1, 0.52, -0.08);
    room.ripple(0, 0);
    room.standPhoto.visible = true;
    room.standPhoto.rotation.set(-0.16, 0.25, 0);
    phone.group.up.set(0, 1, 0);
    room.stamp(0, 0);
    room.setClock('9:04', Math.floor(t * 2) % 2 === 0);
    phone.group.visible = false;
    phone.hands.visible = false;
    phone.screen.color.setScalar(1);
  }

  private aim(c: Cam, t: number, whip: number, out: THREE.PerspectiveCamera) {
    const k = c.shake ?? 0.35;
    // hand-held drift
    const d = c.pos.distanceTo(c.look);
    out.position.copy(c.pos).add(v(n1(t * 0.55, 1), n1(t * 0.62, 2), n1(t * 0.5, 3)).multiplyScalar(0.012 * k));
    out.up.set(0, 1, 0);
    out.lookAt(c.look.clone().add(v(n1(t * 0.7, 4), n1(t * 0.8, 5), 0).multiplyScalar(0.009 * k * d)));
    if (whip) out.rotateY(whip);
    out.rotateZ((c.roll ?? 0) + n1(t * 0.45, 6) * 0.006 * k);
    out.fov = c.fov;
    out.updateProjectionMatrix();
    out.updateMatrixWorld(true);
  }

  /** `t` is the moment the shots show, if that is not simply the frame's own time. `before` is when the shutter opened. */
  render(frame: number, t = frame / FPS, before = t - 0.55 / FPS) {
    const {shots} = this;
    let i = shots.length - 1;
    while (i > 0 && t < shots[i].t0 - 1e-4) i--;
    const s = shots[i];
    const end = shots[i + 1]?.t0 ?? 1e9;
    this.reset(t);
    const look = {...LOOK, ...(s.set(t, this) ?? {})};
    const W = 0.13;
    const whip = (x: number) => {
      let a = 0;
      if (s.enter?.startsWith('whip')) a += (s.enter === 'whipL' ? -1 : 1) * 0.9 * Math.pow(1 - clamp((x - s.t0) / (W * 1.5)), 3);
      if (s.exit?.startsWith('whip')) a += (s.exit === 'whipL' ? 1 : -1) * 0.9 * Math.pow(clamp((x - (end - W)) / W), 2.4);
      return a;
    };
    const zoom = (x: number) => {
      let z = 1;
      if (s.enter === 'push') z *= 1 + 0.55 * Math.pow(1 - clamp((x - s.t0) / 0.22), 3);
      if (s.exit === 'push') z *= 1 - 0.55 * Math.pow(clamp((x - (end - 0.14)) / 0.14), 2.5);
      return z;
    };
    const past = Math.max(before, s.t0);
    const off = frame / FPS - t; // the hand that holds the camera never stands still, not even when the story does
    const c0 = s.cam(past, this);
    this.aim({...c0, fov: c0.fov * zoom(past)}, past + off, whip(past), this.cam);
    const prev = this.cam.projectionMatrix.clone().multiply(this.cam.matrixWorldInverse);
    const c = s.cam(t, this);
    this.aim({...c, fov: c.fov * zoom(t)}, t + off, whip(t), this.cam);
    const now = this.cam.projectionMatrix.clone().multiply(this.cam.matrixWorldInverse);
    const focus = c.focus === undefined ? c.pos.distanceTo(c.look) : typeof c.focus === 'number' ? c.focus : c.focus.clone().sub(this.cam.position).dot(this.cam.getWorldDirection(v()));
    // blur only what visibly moves: more than a pixel and a half while the shutter is open
    let moved = 0;
    for (const x of [-0.9, 0, 0.9])
      for (const y of [-0.9, 0.9])
        for (const d of [0.5, 1, 4]) {
          const p = v(x, y, 0.5).unproject(this.cam).sub(this.cam.position).normalize().multiplyScalar(d * focus).add(this.cam.position);
          const a = p.clone().applyMatrix4(now);
          const b = p.applyMatrix4(prev);
          moved = Math.max(moved, Math.hypot((a.x - b.x) * 540, (a.y - b.y) * 960));
        }
    this.post.render(this.scene, this.cam, moved > 1.5 && !look.glitch ? prev : null, look, {focus: Math.max(0.05, focus), blur: c.blur ?? 22, max: 26}, this.beams, t + off, (frame % 977) + 1);
  }
}

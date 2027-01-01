import * as THREE from 'three';
import {std} from '../three/room';
import type {Stage} from '../three/stage';
import {rng, v, V3} from '../three/util';
import type {Llorona} from './her';

// The frosted glass in the bathroom door. Her shadow on it is a real one: seen from sixteen points of the lamp, so that it is sharp
// where she touches the glass and melts away behind it.

/** The glass, in the door's own space: x0, y0, x1, y1 (metres). The door stands in the plane z = 0, the hall is on the +z side. */
export const GLASS = [-0.32, 0.35, 0.32, 1.95] as const;
const [X0, Y0, X1, Y1] = GLASS;
const TILE = [320, 800];
const SPOTS = 16;

export interface Shine {
  /** middle of the lamp behind the door, its size in metres and how bright the glass gets */
  lamp: V3;
  size?: number;
  power?: number;
  her?: Llorona | null;
  /** light in the hall that falls on skin pressed against the glass */
  front?: number;
  /** the phone in her hand, seen through the glass: x, y, radius, strength */
  blue?: [number, number, number, number];
  /** water running down the glass: x, from y, to y, half width */
  runs?: [number, number, number, number][];
  /** how far the water has come along the floor of the hall (metres) */
  water?: number;
  /** light that comes out under the door, and the middle and half width of her hem in front of it */
  leak?: number;
  hem?: [number, number];
  /** how strongly the floor mirrors the glass */
  mirror?: number;
  /** how much the frosting roughens the edges of a shadow, 1 as usual */
  frost?: number;
  /** when she stands far behind the glass the sixteen shadows come apart: blurred over this many metres they are one again */
  soft?: number;
}

const GLSL = /* glsl */ `
uniform sampler2D uSh; uniform sampler2D uTouch; uniform vec3 uL[${SPOTS}]; uniform float uLit, uFront, uT, uFrost, uSoft; uniform vec4 uBlue; uniform vec4 uRun[6];
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
float n2s(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
/* what the eye gets from a point P of the glass; E points from there to the eye, px is how much glass one pixel covers */
vec3 glass(vec3 P, vec3 E, int skip, float px){
  vec2 q = (P.xy - vec2(${X0}, ${Y0}))/vec2(${X1 - X0}, ${Y1 - Y0});
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return vec3(0.0);
  float fine = 1.0 - smoothstep(0.0008, 0.0024, px), rough = 1.0 - smoothstep(0.002, 0.006, px); // the frosting, as far as the eye can still see it
  vec2 g1 = P.xy*410.0, g2 = P.xy*vec2(1150.0, 1090.0);
  vec2 j = (vec2(n2s(g1), n2s(g1 + 71.7)) - 0.5)*rough + (vec2(n2s(g2), n2s(g2 + 31.3)) - 0.5)*fine; float bump = 0.5*n2s(g1 + 13.0)*rough + 0.5*n2s(g2 + 57.0)*fine;
  float sum = 0.0, all = 0.0, n = 0.0; vec2 rim = max(0.5*exp2(uSoft)/vec2(${TILE}), vec2(0.004, 0.0016)); // stay inside this shadow's own tile
  for (int i = 0; i < ${SPOTS}; i += skip) {
    vec3 l = P - uL[i]; float d2 = dot(l, l); l /= sqrt(d2);
    vec2 a = clamp(q + j*uFrost*vec2(0.006, 0.0024), rim, 1.0 - rim);
    float s = textureLod(uSh, (vec2(float(i & 3), float(i >> 2)) + a)*0.25, uSoft).r;
    float on = (0.24 + 1.15*pow(max(dot(l, E), 0.0), 11.0))*l.z*7.6/(0.9 + d2);
    sum += s*on; all += s; n += 1.0;
  }
  sum /= n; all /= n;
  float x = uLit*(sum*(0.95 + 0.16*(bump - 0.25)) + 0.035*(0.35 + 0.65*all));
  float wet = 0.0, line = 0.0;
  for (int i = 0; i < 6; i++) { vec4 r = uRun[i]; if (r.w <= 0.0) continue;
    float w = 0.0035*sin(P.y*31.0 + float(i)*2.3) + 0.0016*sin(P.y*83.0 + float(i)*5.1);
    float d = (P.x - r.x - w)/(r.w*(0.75 + 0.5*n2s(vec2(P.y*46.0, float(i)*9.0)))); float in_ = smoothstep(r.z - 0.002, r.z + 0.003, P.y)*smoothstep(r.y + 0.004, r.y - 0.02, P.y);
    vec2 e = vec2(P.x - r.x - 0.0035*sin(r.z*31.0 + float(i)*2.3) - 0.0016*sin(r.z*83.0 + float(i)*5.1), P.y - r.z - 0.002)/vec2(r.w*1.55, r.w*2.3); float drop = 1.0 - smoothstep(0.75, 1.0, length(e));
    wet = max(wet, max(in_*(1.0 - smoothstep(0.75, 1.0, abs(d))), drop));
    line = max(line, max(in_*exp(-pow((d + 0.8)/0.28, 2.0)), drop*smoothstep(0.1, -0.7, e.y)*0.9)); }
  x = x*(1.0 - 0.5*wet) + uLit*line*(0.12 + 0.5*sum);
  vec3 c = mix(vec3(1.0, 0.33, 0.055), vec3(1.0, 0.585, 0.21), smoothstep(0.0, 1.0, x))*x;
  float t = texture2D(uTouch, q).r;
  c += vec3(0.30, 0.33, 0.37)*uFront*smoothstep(0.62, 0.98, t)*(0.9 + 0.3*bump);
  vec2 b = (P.xy - uBlue.xy)/max(uBlue.z, 0.01);
  c += vec3(0.20, 0.42, 1.0)*uBlue.w*exp(-dot(b, b))*(0.35 + 0.65*all);
  return c;
}`;

export class Pane {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private u: Record<string, THREE.IUniform>;
  private atlas = new THREE.WebGLRenderTarget(TILE[0] * 4, TILE[1] * 4, {type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true});
  private near = new THREE.WebGLRenderTarget(320, 800, {type: THREE.UnsignedByteType});
  private scene = new THREE.Scene();
  private eye = new THREE.PerspectiveCamera();
  private flat = new THREE.OrthographicCamera(X0, X1, Y1, Y0, 0.0005, 0.04);
  private dark = new THREE.MeshBasicMaterial({color: '#000', side: THREE.DoubleSide});
  private close = new THREE.ShaderMaterial({vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(vec3(1.0 - gl_FragCoord.z), 1.0); }', side: THREE.DoubleSide});
  /** Sixteen points spread over a ball. */
  private spread: V3[];

  constructor() {
    const R = rng(12);
    this.spread = Array.from({length: SPOTS}, (_, i) => {
      const a = i * 2.39996;
      const r = Math.sqrt((i + 0.5) / SPOTS);
      return v(Math.cos(a) * r, Math.sin(a) * r, (R() - 0.5) * 0.6);
    });
    this.u = {
      uSh: {value: this.atlas.texture}, uTouch: {value: this.near.texture}, uL: {value: this.spread.map((p) => p.clone())}, uLit: {value: 0}, uFront: {value: 0}, uT: {value: 0}, uBlue: {value: new THREE.Vector4()},
      uRun: {value: Array.from({length: 6}, () => new THREE.Vector4())}, uWater: {value: 0}, uLeak: {value: 0}, uHem: {value: new THREE.Vector2()}, uMirror: {value: 1}, uFrost: {value: 1}, uSoft: {value: 0},
    };
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(X1 - X0, Y1 - Y0),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: 'varying vec3 vP; varying vec3 vW; void main(){ vP = position + vec3(0.0, ' + ((Y0 + Y1) / 2).toFixed(3) + ', 0.0); vW = (modelMatrix*vec4(position, 1.0)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }',
        fragmentShader: `varying vec3 vP; varying vec3 vW; ${GLSL} void main(){ gl_FragColor = vec4(glass(vP, normalize(cameraPosition - vW), 1, length(fwidth(vP.xy))), 1.0); }`,
      }),
    );
    this.mesh.material.userData.carved = true; // its own depth never quite matches the depth pass
    this.flat.position.set(0, 0, 0.001); // the camera looks toward -z already, from the hall into the bathroom
  }

  /** The floor of the hall: glazed tiles that mirror the glass, light from under the door, and water. */
  floor(m: THREE.MeshStandardMaterial) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix*vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform float uWater, uLeak, uMirror; uniform vec2 uHem; ${GLSL}
          float shore(vec2 p){ return uWater*1.06 - length(vec2(p.x*0.62, p.y)) + uWater*0.16*(n2s(p*5.0) - 0.5) + min(uWater, 1.0)*0.12*(n2s(p*13.0 + 7.0) - 0.5) + 0.02*(n2s(p*41.0) - 0.5); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          float edge = uWater > 0.0 ? shore(vAt.xz) : -1.0; float wet = smoothstep(0.0, 0.012, edge);
          vec3 tileN = inverseTransformDirection(normal, viewMatrix);
          vec2 rp = vAt.xz*26.0; float rt = uT*1.7;
          vec3 waterN = normalize(vec3(0.016*(n2s(rp + rt) - n2s(rp + vec2(1.3, 0.0) + rt)), 1.0, 0.022*(n2s(rp*0.8 - rt) - n2s(rp*0.8 + vec2(0.0, 1.3) - rt)) + 0.30*exp(-pow((edge - 0.006)/0.007, 2.0))));
          vec3 upN = normalize(mix(tileN, waterN, wet)); normal = normalize((viewMatrix*vec4(upN, 0.0)).xyz);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (uWater > 0.0 && shore(vAt.xz) > 0.0) roughnessFactor = 0.07;')
        .replace('#include <opaque_fragment>', `
          vec3 D = normalize(vAt - cameraPosition); vec3 R0 = reflect(D, upN); vec3 mir = vec3(0.0); float rough = mix(0.05, 0.006, wet);
          for (int k = 0; k < 4; k++) { vec2 jj = vec2(h2(gl_FragCoord.xy + float(k)*13.7), h2(gl_FragCoord.yx + float(k)*29.3)) - 0.5; vec3 r = R0 + vec3(jj.x*rough, jj.y*rough*2.0, 0.0);
            if (r.z < -0.01) { float d = -vAt.z/r.z; vec3 h = vAt + r*d; mir += glass(h, -normalize(r), 5, 1.0); } }
          float fres = 0.05 + 0.95*pow(1.0 - max(dot(-D, upN), 0.0), 5.0);
          outgoingLight *= 1.0 - 0.45*wet;
          outgoingLight += mir*0.25*uMirror*mix(0.10 + 0.55*fres, 0.10 + 0.9*fres, wet);
          float side = smoothstep(0.44, 0.38, abs(vAt.x)), blocked = uHem.y > 0.0 ? smoothstep(uHem.y*1.05 + 0.10*vAt.z, uHem.y*0.9 - 0.25*vAt.z, abs(vAt.x - uHem.x)) : 0.0;
          outgoingLight += vec3(1.0, 0.56, 0.22)*uLeak*side*(1.0 - 0.94*blocked)*(1.3*exp(-vAt.z*17.0) + 0.16*exp(-vAt.z*3.6))*step(0.0, vAt.z)*(0.35 + diffuseColor.rgb*3.0);
          #include <opaque_fragment>`);
    };
    return m;
  }

  /** The bright line under the door. */
  slit() {
    const m = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix*vec4(position, 1.0)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vW; uniform float uLeak; uniform vec2 uHem; void main(){ float b = uHem.y > 0.0 ? smoothstep(uHem.y*1.04, uHem.y*0.94, abs(vW.x - uHem.x)) : 0.0; gl_FragColor = vec4(vec3(1.0, 0.62, 0.27)*uLeak*2.6*(1.0 - 0.96*b), 1.0); }',
    });
    m.userData.carved = true; // as with the glass
    return m;
  }

  /** Call it after she has been posed. */
  shine(s: Stage, t: number, o: Shine) {
    const {u, atlas, eye, scene} = this;
    const {r} = s;
    const size = o.size ?? 0.13;
    const power = o.power ?? 1;
    u.uLit.value = power;
    u.uFront.value = o.front ?? 0.1;
    u.uT.value = t;
    u.uBlue.value.set(...(o.blue ?? [0, 0, 1, 0]));
    u.uWater.value = o.water ?? 0;
    u.uLeak.value = (o.leak ?? 1) * power;
    u.uHem.value.set(...(o.hem ?? [0, 0]));
    u.uMirror.value = o.mirror ?? 1;
    u.uFrost.value = o.frost ?? 1;
    u.uSoft.value = Math.max(0, Math.log2(((o.soft ?? 0) * TILE[0]) / (X1 - X0)));
    (u.uRun.value as THREE.Vector4[]).forEach((w, i) => w.set(...(o.runs?.[i] ?? [0, 0, 0, 0])));
    const points = u.uL.value as V3[];
    this.spread.forEach((p, i) => points[i].copy(p).multiplyScalar(size).add(o.lamp));
    scene.clear();
    if (o.her) {
      o.her.f.group.updateMatrixWorld(true);
      for (const {from, mesh} of o.her.solid) {
        if (!from.visible) continue;
        mesh.matrixAutoUpdate = false;
        mesh.frustumCulled = false;
        mesh.matrix.copy(from.matrixWorld);
        scene.add(mesh);
      }
    }
    const shadows = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    const was = new THREE.Color();
    r.getClearColor(was);
    const alpha = r.getClearAlpha();
    const auto = r.autoClear;
    r.autoClear = false;
    r.setClearColor('#fff', 1);
    atlas.scissorTest = false;
    atlas.viewport.set(0, 0, atlas.width, atlas.height);
    r.setRenderTarget(atlas);
    r.clear();
    scene.overrideMaterial = this.dark;
    if (o.her) {
      atlas.scissorTest = true;
      points.forEach((p, i) => {
        // from this point of the lamp through the four corners of the glass
        const k = 0.05 / -p.z;
        eye.position.copy(p);
        eye.rotation.set(0, Math.PI, 0); // toward the hall: its right is -x
        eye.updateMatrixWorld(true);
        eye.projectionMatrix.makePerspective((p.x - X0) * k, (p.x - X1) * k, (Y1 - p.y) * k, (Y0 - p.y) * k, 0.05, -p.z + 0.004);
        eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
        const [x, y] = [(i & 3) * TILE[0], (i >> 2) * TILE[1]];
        atlas.viewport.set(x, y, TILE[0], TILE[1]);
        atlas.scissor.set(x, y, TILE[0], TILE[1]);
        r.setRenderTarget(atlas);
        atlas.texture.generateMipmaps = i === SPOTS - 1; // once is enough
        r.render(scene, eye);
      });
    }
    r.setClearColor('#000', 1);
    r.setRenderTarget(this.near);
    r.clear();
    scene.overrideMaterial = this.close;
    if (o.her) r.render(scene, this.flat);
    r.setRenderTarget(null);
    r.setClearColor(was, alpha);
    r.autoClear = auto;
    r.shadowMap.autoUpdate = shadows;
  }
}

/** Glazed tiles for a floor or a wall: `paint` colours one tile, and the joints are `joint`. Returns the colour and the relief. */
export const tiles = (n: number, px: number, joint: string, paint: (g: CanvasRenderingContext2D, x: number, y: number, size: number, i: number, j: number) => void, gap = 0.035): [THREE.CanvasTexture, THREE.CanvasTexture] => {
  const make = (draw: (g: CanvasRenderingContext2D) => void, srgb: boolean) => {
    const c = document.createElement('canvas');
    c.width = c.height = px;
    draw(c.getContext('2d')!);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  const s = px / n;
  const g0 = s * gap;
  const each = (f: (x: number, y: number, i: number, j: number) => void) => {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) f(i * s + g0, j * s + g0, i, j);
  };
  const colour = make((g) => {
    g.fillStyle = joint;
    g.fillRect(0, 0, px, px);
    each((x, y, i, j) => {
      g.save();
      g.beginPath();
      g.roundRect(x, y, s - 2 * g0, s - 2 * g0, s * 0.03);
      g.clip();
      g.translate(x, y);
      paint(g, 0, 0, s - 2 * g0, i, j);
      g.restore();
    });
  }, true);
  const relief = make((g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, px, px);
    g.filter = `blur(${Math.max(1, s * 0.012)}px)`;
    const R = rng(n * 7 + 1);
    each((x, y) => {
      const a = 0.62 + 0.38 * R();
      const q = g.createLinearGradient(x, y, x + s * (R() - 0.5), y + s);
      q.addColorStop(0, `rgba(255,255,255,${a})`);
      q.addColorStop(1, `rgba(255,255,255,${a - 0.12 * R()})`);
      g.fillStyle = q;
      g.beginPath();
      g.roundRect(x, y, s - 2 * g0, s - 2 * g0, s * 0.06);
      g.fill();
    });
  }, false);
  return [colour, relief];
};

export const glazed = ([map, bumpMap]: [THREE.CanvasTexture, THREE.CanvasTexture], o: THREE.MeshStandardMaterialParameters = {}) => std({map, bumpMap, bumpScale: 3, roughness: 0.32, ...o});

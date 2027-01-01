import * as THREE from 'three';
import {mesh, std} from '../three/room';
import * as T from '../three/textures';
import {clamp, fbm, lerp, n1, rng, ss, v, V3} from '../three/util';
import {shoe} from './her';
import {Water} from './water';

// The river in the legend: moon, mist, bare trees, a far church. The water is the plane y = 0 and the camera looks along -z.

const SHORE = 3.1; // half the width of the river
/** A flat stone at the edge of the water, with what is left of the children on it. */
export const STONE = v(1.45, 0.05, -2.4);
export const MOON = v(-6, 25, -104);

/** One mesh out of many copies. */
const merged = (geo: THREE.BufferGeometry, at: THREE.Matrix4[], m: THREE.Material) => {
  const [p, n, ix] = [geo.attributes.position, geo.attributes.normal, geo.index!];
  const pos = new Float32Array(at.length * p.count * 3);
  const nor = new Float32Array(pos.length);
  const index = new Uint32Array(at.length * ix.count);
  const a = v();
  at.forEach((mat, k) => {
    const q = new THREE.Matrix3().getNormalMatrix(mat);
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i).applyMatrix4(mat).toArray(pos, (k * p.count + i) * 3);
      a.fromBufferAttribute(n, i).applyMatrix3(q).normalize().toArray(nor, (k * p.count + i) * 3);
    }
    for (let i = 0; i < ix.count; i++) index[k * ix.count + i] = ix.getX(i) + k * p.count;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return new THREE.Mesh(g, m);
};

export class River {
  readonly group = new THREE.Group();
  readonly shoes = new THREE.Group();
  private water: Water;
  private mist: THREE.ShaderMaterial;

  constructor(env: THREE.Texture | null) {
    const g = this.group;
    const R = rng(23);

    // sky, and the moon behind thin clouds
    const sky = T.tex(1024, 768, (c, w, h) => {
      const im = c.createImageData(w, h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const [X, Y] = [(x / w - 0.5) * 260, (1 - y / h) * 190 - 60];
          const d = Math.hypot(X - MOON.x, (Y - MOON.y) * 1.1);
          const cloud = fbm(x / 120, y / 34, 5, 5);
          const glow = 0.5 * Math.exp(-d / 13) + 0.22 * Math.exp(-d / 42);
          const k = (0.035 + 0.05 * Math.exp(-Math.max(0, Y) / 16) + glow * (0.35 + 1.15 * ss(0.3, 0.75, cloud))) * (0.75 + 0.4 * cloud);
          const o = (y * w + x) * 4;
          im.data[o] = 255 * clamp(k * 0.62);
          im.data[o + 1] = 255 * clamp(k * 0.8);
          im.data[o + 2] = 255 * clamp(k * 1.12);
          im.data[o + 3] = 255;
        }
      c.putImageData(im, 0, 0);
    });
    mesh(new THREE.PlaneGeometry(260, 190), new THREE.MeshBasicMaterial({map: sky}), g, [0, 35, -108], false);
    const disc = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vU; void main(){ vU = uv*2.0 - 1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vU; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
        void main(){ float r = length(vU); float a = n(vU*2.3 + 4.0)*0.6 + n(vU*6.0)*0.3 + n(vU*14.0)*0.1; gl_FragColor = vec4(vec3(0.86, 0.95, 1.1)*3.0*(0.45 + 0.75*a)*smoothstep(1.0, 0.95, r), 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    mesh(new THREE.PlaneGeometry(8.4, 8.4), disc, g, MOON.toArray() as [number, number, number], false);

    // hills, and the church of the town far behind them
    const flat = (c: string) => new THREE.MeshBasicMaterial({color: c});
    const ridge = (z: number, high: number, seed: number, c: string) => {
      const s = new THREE.Shape();
      s.moveTo(-130, -4);
      for (let i = 0; i <= 90; i++) s.lineTo(-130 + (i * 260) / 90, high * (0.35 + fbm(i / 11, seed, seed, 4)));
      s.lineTo(130, -4);
      mesh(new THREE.ShapeGeometry(s), flat(c), g, [0, 0, z], false);
    };
    ridge(-100, 11, 3, '#0d141d');
    ridge(-84, 6.5, 8, '#080d14');
    const c = new THREE.Shape();
    c.moveTo(-5.4, 0);
    for (const [x, y] of [[-5.4, 8.6], [-5.0, 9.0], [-5.0, 11], [-4.1, 12.2], [-3.9, 13.4], [-3.84, 13.4], [-3.84, 14.0], [-4.05, 14.0], [-4.05, 14.1], [-3.84, 14.1], [-3.84, 14.5], [-3.76, 14.5], [-3.76, 14.1], [-3.55, 14.1], [-3.55, 14.0], [-3.76, 14.0], [-3.76, 13.4], [-3.7, 13.4], [-3.5, 12.2], [-2.6, 11], [-2.6, 9.0], [-2.2, 8.6], [-2.2, 7.2], [0, 8.9], [2.2, 7.2], [5.2, 7.2], [5.2, 0]]) c.lineTo(x, y);
    const arch = new THREE.Path();
    arch.moveTo(-4.2, 9.2);
    arch.lineTo(-3.4, 9.2);
    arch.lineTo(-3.4, 10.1);
    arch.absarc(-3.8, 10.1, 0.4, 0, Math.PI, false);
    arch.lineTo(-4.2, 9.2);
    c.holes.push(arch);
    const church = mesh(new THREE.ShapeGeometry(c), flat('#060a10'), g, [11.5, 3.4, -80], false);
    church.scale.setScalar(0.92);
    mesh(new THREE.PlaneGeometry(0.5, 0.95), new THREE.MeshBasicMaterial({color: new THREE.Color(1.5, 0.72, 0.24)}), g, [11.5, 7.6, -79.9], false);

    // banks
    const mud = std({color: '#6f7468', map: T.tex(512, 512, (q, w, h) => T.pixels(q, w, h, (x, y) => 0.2 + 0.5 * fbm(x / 60, y / 60, 4, 4) * fbm(x / 9, y / 9, 7, 2)), true, [9, 30]), roughness: 0.95, bumpMap: T.grime(40, 6, [14, 50]), bumpScale: 3});
    const ground = (x: number, z: number) => {
      const edge = SHORE + 0.55 * n1(z * 0.23, 3) + 0.2 * n1(z * 0.9, 4);
      return -0.35 + 0.42 * ss(-0.9, 0.5, x - edge) + 0.75 * ss(0.3, 9, x - edge) + 0.16 * (fbm(x * 0.9, z * 0.9, 12, 3) - 0.5);
    };
    for (const s of [-1, 1]) {
      const geo = new THREE.PlaneGeometry(30, 92, 76, 190);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [u, w] = [(p.getX(i) + 15) / 30, p.getY(i)];
        const x = 2 + 30 * u * u;
        const z = -38 - w;
        p.setXYZ(i, s * x, ground(x, z + s * 40), z);
      }
      if (s < 0) geo.setIndex([...geo.index!.array].reverse());
      geo.computeVertexNormals();
      mesh(geo, mud, g, [0, 0, 0]).castShadow = false;
    }
    // reeds
    const blade = new THREE.ConeGeometry(0.011, 1, 4, 5, true);
    blade.translate(0, 0.5, 0);
    const bp = blade.attributes.position;
    for (let i = 0; i < bp.count; i++) bp.setX(i, bp.getX(i) + 0.22 * bp.getY(i) ** 2.4);
    blade.computeVertexNormals();
    const reeds: THREE.Matrix4[] = [];
    for (let i = 0; i < 2600; i++) {
      const s = R() > 0.5 ? 1 : -1;
      const z = 1.5 - 44 * R() ** 1.35;
      const clump = fbm(z * 0.5, s * 9, 31, 3);
      const x = SHORE - 0.35 + 2.4 * R() ** 1.6 + (0.5 - clump) * 2.2;
      if (clump < 0.36 || (s > 0 && Math.abs(z - STONE.z) < 1.1)) continue;
      const tall = (0.55 + 0.9 * R()) * (0.7 + 0.8 * clump);
      reeds.push(new THREE.Matrix4().compose(v(s * x, ground(x, z + s * 40) - 0.03, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 0.35, R() * 6.3, (R() - 0.5) * 0.35)), v(1 + R(), tall, 1 + R())));
    }
    mesh(merged(blade, reeds, std({color: '#3c463c', roughness: 0.8, side: THREE.DoubleSide})).geometry, std({color: '#3c463c', roughness: 0.8, side: THREE.DoubleSide}), g).castShadow = false;
    // bare trees that lean over the river
    const twigs: THREE.Matrix4[] = [];
    const grow = (from: V3, dir: V3, len: number, r: number, depth: number) => {
      const to = from.clone().addScaledVector(dir, len);
      twigs.push(new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), dir), v(r, len, r)));
      if (!depth) return;
      const n = depth > 3 ? 3 : 2;
      for (let i = 0; i < n; i++) grow(from.clone().addScaledVector(dir, len * (0.72 + 0.28 * R())), dir.clone().add(v(R() - 0.5, R() * 0.3 - 0.08, R() - 0.5).multiplyScalar(1.5)).normalize(), len * (0.6 + R() * 0.22), r * 0.62, depth - 1);
    };
    for (const [s, x, z] of [[-1, 4.8, -5.5], [1, 5.3, -9], [-1, 5.6, -14], [1, 6.4, -18], [-1, 7.5, -25], [1, 5.6, -29], [-1, 6.2, -38], [1, 8.5, -44]]) grow(v(s * x, ground(x, z + s * 40) - 0.1, z), v(-s * (0.2 + 0.2 * R()), 1, 0.1 * (R() - 0.5)).normalize(), 2.2 + R() * 0.8, 0.17, 6);
    mesh(merged(new THREE.CylinderGeometry(0.66, 1, 1, 7), twigs, std({color: '#2a2826', roughness: 0.95})).geometry, std({color: '#2a2826', roughness: 0.95}), g).castShadow = false;

    // the stone with the shoes
    const rock = mesh(new THREE.SphereGeometry(1, 60, 30), std({color: '#4c5152', roughness: 0.5, bumpMap: T.grime(26, 2, [2, 1]), bumpScale: 3, envMap: env, envMapIntensity: 0.06}), g, [STONE.x + 0.12, STONE.y - 0.1, STONE.z + 0.02]);
    rock.scale.set(0.62, 0.1, 0.4);
    const rp = rock.geometry.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const a = v().fromBufferAttribute(rp, i);
      const k = 1 + 0.16 * n1(a.x * 2.1 + a.z * 1.3, 41) + 0.07 * n1(a.x * 5 - a.z * 4, 42);
      rp.setXYZ(i, a.x * k, Math.min(a.y, 0.985) * (1 + 0.04 * n1(a.x * 7 + a.z * 5, 43)), a.z * k);
    }
    rock.geometry.computeVertexNormals();
    for (const [x, z, turn, size] of [[-0.1, 0.05, 0.42, 1.15], [0.1, 0.02, 0.12, 0.92]])
      for (const s of [-1, 1]) {
        const o = shoe(env, s < 0);
        o.scale.multiplyScalar(size);
        o.position.copy(STONE).add(v(x + s * 0.034 * size * Math.cos(turn), 0.001, z - s * 0.034 * size * Math.sin(turn)));
        o.rotation.y = turn + s * 0.06;
        this.shoes.add(o);
      }
    g.add(this.shoes);

    this.water = new Water(new THREE.PlaneGeometry(90, 112), {scale: 2.1, bend: 0.045, deep: '#020305', mirror: 1.15, size: [720, 1280]});
    this.water.mesh.position.set(0, 0, -50);
    g.add(this.water.mesh);

    this.mist = new THREE.ShaderMaterial({
      uniforms: {uT: {value: 0}, uK: {value: 1}},
      vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */ `varying vec3 vP; uniform float uT, uK;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
        void main(){ vec2 p = vec2(vP.x*0.24 + uT*0.17 + vP.z*3.7, vP.y*0.62 - uT*0.03 + vP.z*1.3); float a = n(p)*0.58 + n(p*2.3)*0.3 + n(p*5.1)*0.12;
          float up = max(vP.y, 0.0); float low = exp(-up*0.75)*smoothstep(0.0, 0.5, up);
          gl_FragColor = vec4(vec3(0.046, 0.062, 0.088)*uK*low*smoothstep(0.30, 0.80, a), 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const veils = new THREE.InstancedMesh(new THREE.PlaneGeometry(70, 7), this.mist, 14);
    for (let i = 0; i < 14; i++) veils.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, 3.48, lerp(-1.2, -60, (i / 13) ** 1.5)));
    veils.frustumCulled = false;
    g.add(veils);
  }

  /** `wade` is where she stands in the water. */
  show(t: number, o: {wade?: V3; mist?: number} = {}) {
    this.group.visible = true;
    this.mist.uniforms.uT.value = t;
    this.mist.uniforms.uK.value = o.mist ?? 1;
    this.water.move(t, o.wade ? [[o.wade.x, o.wade.z, 22, 0.5]] : [], [0.02, 0.16]);
  }
}

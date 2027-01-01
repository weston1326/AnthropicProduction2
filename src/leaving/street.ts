import * as THREE from 'three';
import {mesh, std} from '../three/room';
import * as T from '../three/textures';
import {fbm, lerp, n1, rng, v, V3} from '../three/util';

// The street outside your window. It runs away from the house along -x, and you look down on it from the upper floor.

export const Z0 = -0.35; // middle of the road, straight ahead of the window
export const G = -3.1; // the ground
const LAMPS = [-15, -28, -41, -54, -67].map((x, i) => ({x, side: i % 2 ? 1 : -1}));
const HIGH = 5.6;
const WARM = new THREE.Color('#ffbe7a');
/** Where he stands: under the last one. */
export const FAR = v(-66.8, G, Z0 - 1.75);
const bulb = (i: number) => v(LAMPS[i].x, G + HIGH, Z0 + LAMPS[i].side * 2.1);

/** Light from every street lamp, and the fog in between. Goes into any standard material. */
const night = (lamps: THREE.Vector4[], o: {wet?: number} = {}) => (m: THREE.MeshStandardMaterial) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.uLamp = {value: lamps};
    s.uniforms.uWarm = {value: WARM};
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix*vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform vec4 uLamp[${lamps.length}]; uniform vec3 uWarm;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec3 nW = inverseTransformDirection(normal, viewMatrix);
        vec3 eyeW = normalize(cameraPosition - vAt);
        for (int i = 0; i < ${lamps.length}; i++) {
          vec3 L = uLamp[i].xyz - vAt; float d2 = dot(L, L); vec3 l = L/sqrt(d2);
          vec3 c = uWarm*uLamp[i].w*(smoothstep(0.3, 0.8, l.y) + 0.3*smoothstep(-0.2, 0.4, l.y))/(d2 + 1.0);
          reflectedLight.directDiffuse += c*max(dot(nW, l), 0.0)*material.diffuseColor*0.318;
          ${o.wet ? `float h = max(dot(nW, normalize(l + eyeW)), 0.0); reflectedLight.directSpecular += uWarm*uLamp[i].w*pow(h, 420.0)*${o.wet.toFixed(2)}/(sqrt(d2) + 4.0);` : ''}
        }`)
      .replace('#include <opaque_fragment>', `float far = 1.0 - exp(-length(cameraPosition - vAt)*0.011);
        outgoingLight = mix(outgoingLight, vec3(0.0042, 0.0058, 0.0088), far);
        #include <opaque_fragment>`);
  };
  return m;
};

/** The window pane: the lamps mirrored in it, your breath on it, and a crack. */
export class Pane {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor() {
    const R = rng(23);
    const crack = T.tex(1024, 1024, (c, w, h) => {
      c.fillStyle = '#000';
      c.fillRect(0, 0, w, h);
      c.lineJoin = 'bevel';
      const run = (x: number, y: number, a: number, len: number, wide: number) => {
        c.beginPath();
        c.moveTo(x, y);
        for (let d = 0; d < len; ) {
          const step = 12 + R() * 34;
          a += (R() - 0.5) * 0.5;
          x += Math.cos(a) * step;
          y += Math.sin(a) * step;
          d += step;
          c.lineTo(x, y);
          if (wide > 0.7 && R() < 0.2) {
            c.strokeStyle = `rgba(255,255,255,${0.45 + 0.5 * R()})`;
            c.lineWidth = wide;
            c.stroke();
            run(x, y, a + (R() > 0.5 ? 1 : -1) * (0.4 + R() * 0.7), len * 0.34, wide * 0.6);
            c.beginPath();
            c.moveTo(x, y);
          }
        }
        c.strokeStyle = `rgba(255,255,255,${0.45 + 0.5 * R()})`;
        c.lineWidth = wide;
        c.stroke();
      };
      for (let i = 0; i < 9; i++) run(w * 0.3, h * 0.34, (i / 9) * 6.28 + R() * 0.5, 260 + R() * 620, 1.5);
    }, false);
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 1.1),
      new THREE.ShaderMaterial({
        uniforms: {uLamp: {value: LAMPS.map((_, i) => bulb(i))}, uOn: {value: [0, 0, 0, 0, 0]}, uWarm: {value: WARM}, uCrack: {value: crack}, uGrow: {value: 0}, uLit: {value: 1}, uT: {value: 0}, uShake: {value: 0}, uBreath: {value: new THREE.Vector4()}},
        vertexShader: 'varying vec3 vP; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix*vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
        fragmentShader: `varying vec3 vP; varying vec2 vU; uniform vec3 uLamp[5], uWarm; uniform float uOn[5], uGrow, uLit, uT, uShake; uniform sampler2D uCrack; uniform vec4 uBreath;
          void main(){
            vec3 d = normalize(vP - cameraPosition); vec3 c = vec3(0.0);
            vec2 wob = uShake*0.02*vec2(sin(vU.x*31.0 + uT*190.0), sin(vU.y*27.0 + uT*230.0));
            if (d.x > 0.0) { // from outside the street is mirrored in it
              vec3 r = normalize(vec3(-d.x, d.y + wob.x, d.z + wob.y));
              for (int i = 0; i < 5; i++) { float a = length(cross(r, normalize(uLamp[i] - vP))); c += uWarm*uOn[i]*(1.6*exp(-a*a*9000.0) + 0.05*exp(-a*18.0)); }
              c += vec3(0.010, 0.014, 0.022)*smoothstep(-0.3, 0.6, r.y);
            }
            float far = length((vU - vec2(0.3, 0.66))*vec2(1.0, 0.92));
            c += vec3(0.62, 0.74, 0.95)*uLit*texture2D(uCrack, vU + wob*0.15).r*smoothstep(uGrow, uGrow - 0.05, far);
            vec2 b = (vU - uBreath.xy)*vec2(1.2, 1.1)/max(uBreath.z, 0.001);
            c += vec3(0.055, 0.062, 0.075)*uBreath.w*exp(-dot(b, b)*1.4);
            gl_FragColor = vec4(c, 1.0); }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }),
    );
    this.mesh.position.set(-2.04, 1.5, Z0);
    this.mesh.rotation.y = Math.PI / 2;
  }

  /** `crack` 0..1.2 is how far the crack has run, `lit` how bright it is; `breath` is [along the pane 0..1, up 0..1, size in metres, strength]. */
  show(t: number, o: {on?: number[]; shake?: number; crack?: number; lit?: number; breath?: [number, number, number, number]} = {}) {
    const u = this.mesh.material.uniforms;
    this.mesh.visible = true;
    u.uOn.value = o.on ?? [1, 1, 1, 1, 1];
    u.uShake.value = o.shake ?? 0;
    u.uGrow.value = o.crack ?? 0;
    u.uLit.value = o.lit ?? 0.3;
    u.uT.value = t;
    u.uBreath.value.set(...(o.breath ?? [0, 0, 0, 0]));
  }
}

export class Street {
  readonly group = new THREE.Group();
  /** xyz and strength of each lamp, nearest first. */
  private lamps = LAMPS.map((_, i) => new THREE.Vector4(...bulb(i).toArray(), 0));
  private glass: THREE.MeshBasicMaterial[] = [];
  private beams: THREE.ShaderMaterial[] = [];
  private mist: THREE.ShaderMaterial;

  constructor() {
    const g = this.group;
    const lit = night(this.lamps);
    const R = rng(7);

    // road: patched, cracked and wet
    const asphalt = T.tex(1024, 2048, (c, w, h) => {
      c.fillStyle = '#3b3d40';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 60000; i++) {
        c.fillStyle = `rgba(${R() > 0.5 ? '190,195,205' : '0,0,0'},${R() * 0.16})`;
        c.fillRect(R() * w, R() * h, 2, 2);
      }
      for (let i = 0; i < 26; i++) {
        c.fillStyle = `rgba(12,13,15,${0.06 + R() * 0.14})`;
        c.fillRect(R() * w, R() * h, 60 + R() * 260, 60 + R() * 380);
      }
      c.strokeStyle = 'rgba(0,0,0,.75)';
      for (let i = 0; i < 30; i++) {
        let [x, y] = [R() * w, R() * h];
        c.lineWidth = 2 + R() * 4;
        c.beginPath();
        c.moveTo(x, y);
        for (let k = 0; k < 14; k++) c.lineTo((x += (R() - 0.5) * 70), (y += R() * 46));
        c.stroke();
      }
      c.fillStyle = 'rgba(214,190,110,.8)';
      for (let y = 0; y < h; y += 512) c.fillRect(w / 2 - 11, y + 60, 22, 250);
    }, true, [1, 7]);
    const puddles = T.tex(512, 2048, (c, w, h) => T.pixels(c, w, h, (x, y) => 0.5 + 0.5 * fbm((x / w) * 9, (y / h) * 36, 12, 4, 36)), false, [1, 3]);
    const flat = (w: number, l: number, x: number, y: number, z: number, m: THREE.Material) => {
      const q = mesh(new THREE.PlaneGeometry(w, l), m, g, [x, y, z], false);
      q.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      q.receiveShadow = true;
      return q;
    };
    flat(6.4, 100, -58, G, Z0, night(this.lamps, {wet: 0.5})(std({map: asphalt, bumpMap: puddles, bumpScale: 2.2, roughness: 0.55})));
    const slabs = T.tex(256, 1024, (c, w, h) => {
      c.fillStyle = '#6d6e6c';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        c.fillStyle = `rgba(${R() > 0.5 ? '230,230,225' : '0,0,0'},${R() * 0.13})`;
        c.fillRect(R() * w, R() * h, 3, 3);
      }
      c.fillStyle = 'rgba(0,0,0,.6)';
      for (let y = 0; y < h; y += 128) c.fillRect(0, y, w, 5);
    }, true, [1, 12]);
    const grass = std({color: '#2c3226', roughness: 1, bumpMap: T.grime(40, 5, [10, 40]), bumpScale: 5});
    for (const k of [-1, 1]) {
      const walk = mesh(new THREE.BoxGeometry(100, 0.14, 1.5), lit(std({map: slabs, roughness: 0.9})), g, [-58, G + 0.07, Z0 + k * 3.95], false);
      walk.receiveShadow = true;
      const uv = walk.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
      flat(24, 110, -58, G + 0.1, Z0 + k * 16.7, lit(grass.clone()));
    }
    flat(44, 6.5, -5.2, G + 0.1, Z0, lit(grass.clone()));

    // houses: nobody is awake
    const wood = T.tex(256, 512, (c, w, h) => {
      c.fillStyle = '#c9c9c6';
      c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        const s = c.createLinearGradient(0, y, 0, y + 32);
        s.addColorStop(0, 'rgba(0,0,0,.75)');
        s.addColorStop(0.16, 'rgba(0,0,0,.1)');
        s.addColorStop(1, 'rgba(255,255,255,.12)');
        c.fillStyle = s;
        c.fillRect(0, y, w, 32);
      }
    }, true, [1, 2]);
    const paint = ['#5f6a72', '#77705f', '#4f5a52', '#6e5a50', '#5c5a66'];
    const roof = lit(std({color: '#1d1e21', roughness: 0.95, bumpMap: T.weave([8, 8]), bumpScale: 2}));
    const trim = lit(std({color: '#9a9a94', roughness: 0.8}));
    const pane = std({color: '#07090c', roughness: 0.12, metalness: 0.4});
    const house = (i: number, x: number, z: number, yaw: number) => {
      const [w, d, h] = [8.4 + R() * 1.6, 7, 4.6 + R() * 1.2];
      const o = new THREE.Group();
      o.position.set(x, G, z);
      o.rotation.y = yaw;
      g.add(o);
      mesh(new THREE.BoxGeometry(w, h, d), lit(std({color: paint[i % 5], map: wood, roughness: 0.9})), o, [0, h / 2, 0], false);
      const gable = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.4, 0), new THREE.Vector2(w / 2 + 0.4, 0), new THREE.Vector2(0, 2.5 + R())]);
      mesh(new THREE.ExtrudeGeometry(gable, {depth: d + 0.8, bevelEnabled: false}), roof, o, [0, h, -d / 2 - 0.4], false);
      mesh(new THREE.BoxGeometry(w * 0.55, 0.16, 1.9), roof, o, [w * 0.14, 2.6, d / 2 + 0.9], false);
      for (const q of [-0.1, 0.38]) mesh(new THREE.BoxGeometry(0.14, 2.6, 0.14), trim, o, [w * q, 1.3, d / 2 + 1.7], false);
      for (const [a, b, c, e] of [[-0.3, 1.5, 1.3, 1.4], [0.02, 1.15, 0.95, 2.1], [0.3, 1.5, 1.1, 1.3], [-0.26, 3.7, 1.1, 1.2], [0.24, 3.7, 1.1, 1.2]]) {
        mesh(new THREE.BoxGeometry(c + 0.2, e + 0.2, 0.08), trim, o, [w * a, b, d / 2 + 0.03], false);
        mesh(new THREE.BoxGeometry(c, e, 0.1), pane, o, [w * a, b, d / 2 + 0.04], false);
      }
      return w;
    };
    for (let i = 0; i < 6; i++) house(i, -93 - R() * 3, Z0 - 31 + i * 12.4 + R() * 2, Math.PI / 2);
    for (let i = 0; i < 10; i++) {
      const k = i % 2 ? 1 : -1;
      const x = -17 - Math.floor(i / 2) * 13.5 - R() * 2.5;
      const w = house(i, x, Z0 + k * (12.9 + R() * 1.4), k > 0 ? Math.PI : 0); // the front looks at the road
      // hedge along the walk
      const hedge = new THREE.BoxGeometry(w * 0.9, 0.9, 0.8, 60, 8, 8);
      const p = hedge.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const n = 0.09 * n1(p.getX(j) * 3.1 + p.getY(j) * 4, i) + 0.06 * n1(p.getX(j) * 9 + p.getZ(j) * 11 + p.getY(j) * 7, i + 9);
        p.setXYZ(j, p.getX(j) + n, p.getY(j) + n, p.getZ(j) + n);
      }
      hedge.computeVertexNormals();
      if (i % 3) mesh(hedge, lit(std({color: '#20281c', roughness: 1})), g, [x, G + 0.5, Z0 + k * 5.5], false);
    }

    // bare trees
    const bark = lit(std({color: '#37302a', roughness: 1}));
    const twigs: THREE.Matrix4[] = [];
    const grow = (from: V3, dir: V3, len: number, r: number, depth: number) => {
      const to = from.clone().addScaledVector(dir, len);
      twigs.push(new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), dir), v(r, len, r)));
      if (!depth) return;
      const n = depth > 3 ? 3 : 2;
      for (let i = 0; i < n; i++) grow(from.clone().addScaledVector(dir, len * (0.72 + 0.28 * R())), dir.clone().add(v(R() - 0.5, R() * 0.35 - 0.05, R() - 0.5).multiplyScalar(1.5)).normalize(), len * (0.6 + R() * 0.22), r * 0.62, depth - 1);
    };
    for (const [x, k] of [[-12.5, 1], [-22.5, -1], [-34, 1], [-47, -1], [-60, 1], [-73, -1], [-74, 1], [-84, -2.6], [-87, 0.9], [-86, 3.1], [-85, -5]]) grow(v(x, G, Z0 + k * (6.4 + R())), v(0.08 * (R() - 0.5), 1, -k * 0.1).normalize(), 2.3 + R() * 0.7, 0.16, 6);
    const branch = new THREE.CylinderGeometry(0.66, 1, 1, 7);
    g.add(merged(branch, twigs, bark));

    // lamps
    const iron = lit(std({color: '#23262a', roughness: 0.6, metalness: 0.5}));
    const shade = new THREE.CylinderGeometry(0.07, 0.24, 0.2, 24, 1, true);
    const cone = new THREE.CylinderGeometry(0.16, 2.9, HIGH, 48, 1, true);
    LAMPS.forEach((l, i) => {
      const b = bulb(i);
      mesh(new THREE.CylinderGeometry(0.06, 0.1, HIGH + 0.35, 12), iron, g, [l.x, G + HIGH / 2 + 0.17, Z0 + l.side * 3.5], false);
      const arm = mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.5, 10), iron, g, [l.x, G + HIGH + 0.27, Z0 + l.side * 2.8], false);
      arm.rotation.x = Math.PI / 2 + l.side * 0.1;
      mesh(shade, iron, g, [b.x, b.y + 0.12, b.z], false);
      const m = new THREE.MeshBasicMaterial({color: '#000'});
      mesh(new THREE.SphereGeometry(0.11, 20, 14), m, g, [b.x, b.y + 0.03, b.z], false);
      this.glass.push(m);
      const beam = new THREE.ShaderMaterial({
        uniforms: {uK: {value: 0}, uC: {value: WARM}},
        vertexShader: 'varying vec3 vN, vV; varying float vY; void main(){ vec4 p = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-p.xyz); vY = uv.y; gl_Position = projectionMatrix*p; }',
        fragmentShader: 'varying vec3 vN, vV; varying float vY; uniform vec3 uC; uniform float uK; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(uC*uK*e*(0.1 + 0.9*pow(vY, 2.6)), 1.0); }',
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      mesh(cone, beam, g, [b.x, b.y - HIGH / 2, b.z], false);
      this.beams.push(beam);
    });

    // wires overhead
    const wire = new THREE.MeshBasicMaterial({color: '#020304'});
    for (const [z, y] of [[4.9, 7.3], [5.3, 7.3], [5.1, 6.6]]) {
      const pts: V3[] = [];
      for (let i = 0; i <= 90; i++) pts.push(v(-4 - i, G + y - 0.5 * Math.sin(((i % 18) / 18) * Math.PI), Z0 + z));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, 0.018, 5), wire));
    }
    for (let x = -4; x > -94; x -= 18) {
      mesh(new THREE.CylinderGeometry(0.11, 0.15, 8, 10), bark, g, [x, G + 4, Z0 + 5.1], false);
      mesh(new THREE.BoxGeometry(0.1, 0.12, 1.5), bark, g, [x, G + 7.3, Z0 + 5.1], false);
    }

    // a parked car
    const car = new THREE.Group();
    const body = new THREE.Shape();
    body.moveTo(-2.1, 0.32);
    body.lineTo(-2.15, 0.72);
    body.quadraticCurveTo(-2.05, 0.92, -1.5, 0.95);
    body.quadraticCurveTo(-0.95, 1.42, -0.3, 1.43);
    body.quadraticCurveTo(0.5, 1.43, 0.95, 0.98);
    body.quadraticCurveTo(1.9, 0.9, 2.1, 0.7);
    body.lineTo(2.12, 0.32);
    mesh(new THREE.ExtrudeGeometry(body, {depth: 1.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.14, bevelSegments: 5, curveSegments: 16}).translate(0, 0, -0.75), night(this.lamps, {wet: 0.4})(std({color: '#20262e', roughness: 0.3, metalness: 0.3})), car, [0, 0, 0], false);
    for (const x of [-1.35, 1.3]) for (const z of [-0.84, 0.84]) mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 28), iron, car, [x, 0.32, z], false).rotation.x = Math.PI / 2;
    for (const z of [-0.66, 0.66]) mesh(new THREE.BoxGeometry(0.05, 0.13, 0.34), new THREE.MeshBasicMaterial({color: '#4a0805'}), car, [2.17, 0.72, z], false);
    mesh(new THREE.BoxGeometry(0.5, 0.34, 1.34), pane, car, [0.95, 1.2, 0], false).rotation.z = -0.72;
    car.position.set(-36, G, Z0 + 2.3);
    g.add(car);

    // the outside of your own wall
    const [y0, y1, z0, z1] = [0.9, 2.1, Z0 - 0.66, Z0 + 0.66];
    const side = lit(std({color: '#6d7276', map: wood.clone(), roughness: 0.9}));
    for (const [h, y, w, z] of [[y0 - G, (y0 + G) / 2, 12, Z0], [1.6, y1 + 0.8, 12, Z0], [y1 - y0, (y0 + y1) / 2, 6, z0 - 3], [y1 - y0, (y0 + y1) / 2, 6, z1 + 3]]) {
      const b = mesh(new THREE.PlaneGeometry(w, h), side, g, [-2.13, y, z], false);
      b.rotation.y = -Math.PI / 2;
      const uv = b.geometry.attributes.uv; // boards of one height on all four pieces
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 0.3, (y + (uv.getY(i) - 0.5) * h) * 0.28);
    }
    for (const [h, w, y, z] of [[0.12, 1.56, y0 - 0.03, Z0], [0.14, 1.56, y1 + 0.03, Z0], [1.3, 0.12, 1.5, z0 - 0.03], [1.3, 0.12, 1.5, z1 + 0.03]]) mesh(new THREE.BoxGeometry(0.06, h, w), trim, g, [-2.15, y, z], false);

    // the rest of your house and its neighbours, seen from his end of the street
    const top = new THREE.Shape([new THREE.Vector2(-6.5, 0), new THREE.Vector2(6.5, 0), new THREE.Vector2(0, 3.4)]);
    mesh(new THREE.ExtrudeGeometry(top, {depth: 0.5, bevelEnabled: false}), roof, g, [-1.75, 3.65, Z0], false).rotation.y = -Math.PI / 2;
    for (const k of [-1, 1]) house(k + 2, 1.6, Z0 + k * 14, -Math.PI / 2);
    for (let i = 0; i < 6; i++) house(i + 1, -107, Z0 - 24.8 + i * 12.4, Math.PI / 2); // closes the gaps at the far end

    // low sky, and fog that drifts across the road
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(260, 130), new THREE.MeshBasicMaterial({map: T.tex(512, 512, (c, w, h) => T.pixels(c, w, h, (x, y) => {
      const u = 1 - y / h;
      return Math.max(0, lerp(0.27, 0.05, Math.min(1, Math.max(0, (u - 0.44) * 2.6))) * (0.75 + 0.5 * fbm((x / w) * 5, (y / h) * 9, 3, 4)));
    }))}));
    (sky.material as THREE.MeshBasicMaterial).color.set('#a8c2ee');
    sky.position.set(-118, 6, Z0);
    sky.rotation.y = Math.PI / 2;
    const behind = sky.clone();
    behind.position.x = 34;
    behind.rotation.y = -Math.PI / 2;
    g.add(sky, behind);
    this.mist = new THREE.ShaderMaterial({
      uniforms: {uT: {value: 0}, uK: {value: 1}},
      vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vP; uniform float uT, uK;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
        void main(){ vec2 p = vec2(vP.z*0.22 + uT*0.16 + vP.x*3.7, vP.y*0.5 - uT*0.03 + vP.x*1.3); float a = n(p)*0.6 + n(p*2.3)*0.3 + n(p*5.1)*0.1;
          float up = max(vP.y - (${G.toFixed(2)}), 0.0); float low = exp(-up*0.55)*smoothstep(0.0, 1.1, up)*1.5;
          gl_FragColor = vec4(vec3(0.030, 0.029, 0.030)*uK*low*smoothstep(0.34, 0.78, a)*exp(-abs(vP.z)*0.07), 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const veils = new THREE.InstancedMesh(new THREE.PlaneGeometry(44, 7), this.mist, 12);
    const q = new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), Math.PI / 2);
    for (let i = 0; i < 12; i++) veils.setMatrixAt(i, new THREE.Matrix4().compose(v(-12 - i * 5.6, G + 3.5, Z0), q, v(1, 1, 1)));
    veils.frustumCulled = false;
    g.add(veils);
  }

  /** `on` is the strength of each lamp, nearest first. */
  show(t: number, on: number[] = [1, 1, 1, 1, 1]) {
    this.group.visible = true;
    on.forEach((k, i) => {
      const k2 = k * (i === 4 ? 1 - 0.1 * Math.max(0, n1(t * 9, 4)) : 1);
      this.lamps[i].w = 62 * k2;
      this.glass[i].color.copy(WARM).multiplyScalar(0.01 + 9 * k2);
      this.beams[i].uniforms.uK.value = 0.075 * k2;
    });
    this.mist.uniforms.uT.value = t;
    this.mist.uniforms.uK.value = 0.35 + 0.65 * (on.reduce((a, b) => a + b, 0) / 5);
  }
}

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

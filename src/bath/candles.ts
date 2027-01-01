import * as THREE from 'three';
import {mesh} from '../three/room';
import {n1, ss, v, V3} from '../three/util';

const TINTS = ['#e8401c', '#e88a1c', '#d9d0b8', '#c81f2c'];
const FLAME = [[0, 0], [0.0042, 0.004], [0.0058, 0.011], [0.0046, 0.02], [0.002, 0.03], [0, 0.038]].map(([a, b]) => new THREE.Vector2(a, b));

/** Candles in tall glasses: [x, height of the glass, z], all standing at the height `y`. */
export class Candles {
  readonly group = new THREE.Group();
  private wax: THREE.ShaderMaterial[] = [];
  private flames: THREE.Mesh[] = [];
  private smoke: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];

  constructor(list: [number, number, number][], y: number, env: THREE.Texture | null) {
    const g = this.group;
    const glass = new THREE.MeshPhysicalMaterial({color: '#fff', roughness: 0.05, transparent: true, opacity: 0.16, envMap: env, envMapIntensity: 0.5, depthWrite: false});
    const flame = new THREE.LatheGeometry(FLAME, 14);
    list.forEach(([x, h, z], i) => {
      const m = new THREE.ShaderMaterial({
        uniforms: {uOn: {value: 1}, uTint: {value: new THREE.Color(TINTS[i % 4])}},
        vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vE; void main(){ vY = uv.y; vec4 p = modelViewMatrix*vec4(position, 1.0); vN = normalMatrix*normal; vE = -p.xyz; gl_Position = projectionMatrix*p; }',
        fragmentShader: 'varying float vY; varying vec3 vN; varying vec3 vE; uniform float uOn; uniform vec3 uTint; void main(){ float k = pow(clamp(vY, 0.0, 1.0), 2.2); float e = pow(max(dot(normalize(vN), normalize(vE)), 0.0), 0.7); gl_FragColor = vec4(uTint*uTint*(0.012 + uOn*(0.10 + 2.3*k)*(0.35 + 0.65*e)) + vec3(1.0, 0.42, 0.08)*uOn*pow(k, 3.0)*0.9, 1.0); }',
      });
      this.wax.push(m);
      mesh(new THREE.CylinderGeometry(0.029, 0.027, h * 0.72, 30), m, g, [x, y + h * 0.36 + 0.004, z]);
      mesh(new THREE.CylinderGeometry(0.033, 0.03, h, 30, 1, true), glass, g, [x, y + h / 2 + 0.003, z], false).renderOrder = 2;
      mesh(new THREE.TorusGeometry(0.0325, 0.0016, 8, 30), glass, g, [x, y + h + 0.003, z], false).rotation.x = Math.PI / 2;
      const f = new THREE.Mesh(flame, new THREE.MeshBasicMaterial({color: new THREE.Color(6, 2.9, 0.85)}));
      f.position.set(x, y + h * 0.72 + 0.012, z);
      g.add(f);
      this.flames.push(f);
      const sm = new THREE.Mesh(
        new THREE.PlaneGeometry(0.2, 0.62),
        new THREE.ShaderMaterial({
          uniforms: {uT: {value: 0}, uK: {value: 0}},
          vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }',
          fragmentShader: `varying vec2 vU; uniform float uT, uK; void main(){ float y = vU.y; float x = (vU.x - 0.5)*0.2; float c = 0.018*y*sin(y*9.0 - uT*3.1) + 0.012*y*y*sin(y*23.0 - uT*5.3 + 1.3);
            float w = 0.0018 + 0.016*y*y; float a = exp(-pow((x - c)/w, 2.0)) + 0.5*exp(-pow((x - c - 0.5*w*sin(y*31.0 - uT*4.0))/(w*0.35), 2.0));
            gl_FragColor = vec4(vec3(0.36, 0.33, 0.31)*a*uK*(1.0 - y)*smoothstep(0.0, 0.03, y)*smoothstep(uT*0.55, uT*0.55 - 0.2, y), 1.0); }`,
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        }),
      );
      sm.position.set(x, y + h * 0.72 + 0.02 + 0.31, z);
      g.add(sm);
      this.smoke.push(sm);
    });
  }

  /** `dies` is the second each candle goes out (they smoke after that). Returns how much of the light is left, 0..1. */
  burn(t: number, eye: V3, dies: number[] = []) {
    let sum = 0;
    this.flames.forEach((f, i) => {
      const age = t - (dies[i] ?? 1e9);
      const on = 1 - ss(0, 0.14, age);
      const k = on * (0.9 + 0.1 * n1(t * 7, i * 5) + 0.07 * n1(t * 17, i * 5 + 1));
      sum += k / this.flames.length;
      f.visible = on > 0.02;
      f.scale.set(0.85 + 0.15 * k, k * (1 + 0.14 * n1(t * 9, i + 40)), 0.85 + 0.15 * k);
      f.rotation.set(0.12 * n1(t * 3, i + 50), 0, 0.14 * n1(t * 3.3, i + 60) + (1 - on) * 0.9);
      this.wax[i].uniforms.uOn.value = k;
      const s = this.smoke[i];
      s.visible = age > 0 && age < 4;
      s.material.uniforms.uT.value = age + 0.1;
      s.material.uniforms.uK.value = ss(0, 0.1, age) * (1 - ss(1.6, 4, age));
      s.rotation.y = Math.atan2(eye.x - s.getWorldPosition(v()).x, eye.z - s.getWorldPosition(v()).z);
    });
    return sum;
  }
}

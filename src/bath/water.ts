import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';

/** A dark water surface that mirrors the scene, bent by waves. Lies in the plane y = `position.y`. */
export class Water {
  readonly mesh: Reflector;
  private u: Record<string, THREE.IUniform>;

  /** `scale` is how many waves fit in a metre, `bend` how far they shift the mirror image, `deep` the colour of the water itself. */
  constructor(geo: THREE.BufferGeometry, o: {scale: number; bend: number; deep: THREE.ColorRepresentation; mirror?: number; size?: [number, number]}) {
    const [textureWidth, textureHeight] = o.size ?? [540, 960];
    this.mesh = new Reflector(geo, {
      textureWidth, textureHeight, multisample: 2, clipBias: 0.001,
      shader: {
        name: 'Water',
        uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, uT: {value: 0}, uDeep: {value: new THREE.Color(o.deep)}, uScale: {value: o.scale}, uBend: {value: o.bend}, uMirror: {value: o.mirror ?? 1}, uRing: {value: [new THREE.Vector4(), new THREE.Vector4()]}, uFlow: {value: new THREE.Vector2()}, uGlow: {value: new THREE.Color(0, 0, 0)}},
        vertexShader: 'uniform mat4 textureMatrix; varying vec4 vM; varying vec3 vW; void main(){ vM = textureMatrix*vec4(position, 1.0); vW = (modelMatrix*vec4(position, 1.0)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `
          uniform sampler2D tDiffuse; uniform vec3 uDeep, uGlow; uniform float uT, uScale, uBend, uMirror; uniform vec4 uRing[2]; uniform vec2 uFlow; varying vec4 vM; varying vec3 vW;
          float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
          float high(vec2 p){ vec2 q = p*uScale + uFlow*uT; return 0.55*n(q + 0.3*uT) + 0.3*n(q*2.1 - 0.42*uT + 9.0) + 0.15*n(q*4.7 + 0.7*uT + 3.0); }
          void main(){
            vec2 p = vW.xz; vec3 E = cameraPosition - vW; float d = length(E); E /= d;
            float e = 0.06/uScale; float far = 1.0/(1.0 + 0.02*d*d);
            vec2 s = vec2(high(p + vec2(e, 0.0)) - high(p - vec2(e, 0.0)), high(p + vec2(0.0, e)) - high(p - vec2(0.0, e)))/(2.0*e*uScale);
            for (int i = 0; i < 2; i++) { vec4 r = uRing[i]; if (r.w <= 0.0) continue; vec2 q = p - r.xy; float a = length(q); s += (q/max(a, 0.01))*r.w*cos(a*r.z - uT*7.0)*exp(-a*r.z*0.07)*smoothstep(0.0, 0.05, a); }
            vec3 N = normalize(vec3(-s.x*0.35, 1.0, -s.y*0.35));
            vec4 m = vM; m.xy += s*uBend*far*m.w;
            vec3 mir = texture2DProj(tDiffuse, m).rgb + 0.5*texture2DProj(tDiffuse, m + vec4(0.0, 0.004*m.w, 0.0, 0.0)).rgb;
            float f = 0.06 + 0.94*pow(1.0 - clamp(dot(N, E), 0.0, 1.0), 3.0);
            gl_FragColor = vec4(uDeep + uGlow + mir*0.67*clamp(f*uMirror, 0.0, 1.0), 1.0);
          }`,
      },
    });
    this.mesh.rotation.x = -Math.PI / 2;
    const m = this.mesh.material as THREE.ShaderMaterial;
    m.userData.carved = true; // otherwise it would also mirror the depth pass
    this.u = m.uniforms;
  }

  /** `rings` are circles that run out from a point: x, z, waves per metre (in radians), strength. */
  move(t: number, rings: [number, number, number, number][] = [], flow: [number, number] = [0, 0]) {
    this.u.uT.value = t;
    this.u.uFlow.value.set(...flow);
    (this.u.uRing.value as THREE.Vector4[]).forEach((r, i) => r.set(...(rings[i] ?? [0, 0, 0, 0])));
  }
}

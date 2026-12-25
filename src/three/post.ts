import * as THREE from 'three';

// Film pipeline: scene (HDR) -> contact shading -> light beams -> lens blur -> bloom -> grade -> grain.

export interface Look {
  exposure: number;
  sat: number;
  lift: [number, number, number];
  gain: [number, number, number];
  vignette: number;
  grain: number;
  bloom: number;
  ao: number;
  glitch: number;
}

export const LOOK: Look = {
  exposure: 1,
  sat: 1,
  lift: [0, 0, 0],
  gain: [1, 1, 1],
  vignette: 0.5,
  grain: 0.045,
  bloom: 0.55,
  ao: 1,
  glitch: 0,
};

export interface Beam {
  light: THREE.SpotLight;
  density: number;
}

const VERT = `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const HEAD = `
precision highp float; precision highp sampler2D; precision highp sampler2DShadow;
in vec2 vUv; out vec4 o;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056,0.00583715)))); }
float lum(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
`;

const DEPTH = `
uniform sampler2D tDepth; uniform mat4 uInvProj;
vec3 viewPos(vec2 uv){ float d = texture(tDepth, uv).r; vec4 p = uInvProj * vec4(vec3(uv,d)*2.0-1.0, 1.0); return p.xyz/p.w; }
`;

const AO = HEAD + DEPTH + `
uniform float uProj; uniform float uAspect;
void main(){
  vec3 P = viewPos(vUv);
  if (-P.z > 30.0) { o = vec4(1.0); return; }
  vec3 N = normalize(cross(dFdx(P), dFdy(P)));
  float R = 0.32, phi = ign(gl_FragCoord.xy)*6.2831853, occ = 0.0;
  float rad = min(R*uProj/(-P.z)*0.5, 0.16);
  for (int i=0;i<11;i++){
    float a = phi + float(i)*2.3999632, r = sqrt((float(i)+0.5)/11.0)*rad;
    vec3 v = viewPos(vUv + vec2(cos(a)*r/uAspect, sin(a)*r)) - P;
    float d2 = dot(v,v), vn = dot(v,N) - 0.012;
    float f = max(R*R - d2, 0.0);
    occ += f*f*f * max(vn/(0.01+d2), 0.0);
  }
  float ao = max(0.0, 1.0 - occ*(4.2/pow(R,6.0))/11.0*0.16);
  o = vec4(ao, -P.z, 0.0, 1.0);
}`;

const AOBLUR = HEAD + `
uniform sampler2D tMap; uniform vec2 uPx;
void main(){
  vec2 c = texture(tMap, vUv).rg; float s = 0.0, w = 0.0;
  for (int x=-2;x<2;x++) for (int y=-2;y<2;y++){
    vec2 t = texture(tMap, vUv + (vec2(float(x),float(y))+0.5)*uPx).rg;
    float k = max(0.0, 1.0 - abs(t.y-c.y)*6.0) + 0.001; s += t.x*k; w += k;
  }
  o = vec4(s/w, c.y, 0.0, 1.0);
}`;

const VOL = HEAD + DEPTH + `
uniform mat4 uCamWorld; uniform vec3 uCam; uniform float uTime;
uniform sampler2DShadow tS0; uniform sampler2DShadow tS1; uniform mat4 uM[2]; uniform vec3 uLP[2]; uniform vec3 uLD[2]; uniform vec3 uLC[2]; uniform vec4 uLK[2];
float h3(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float sh(int k, vec4 c){ vec3 p = c.xyz/c.w; if (p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0||p.z>1.0) return 1.0;
  p.z -= 0.0015; return k==0 ? texture(tS0,p) : texture(tS1,p); }
void main(){
  vec3 V = viewPos(vUv); vec3 W = (uCamWorld*vec4(V,1.0)).xyz; vec3 dir = W-uCam; float L = min(length(dir), 9.0); dir = normalize(dir);
  const int N = 20; float st = L/float(N); float j = ign(gl_FragCoord.xy); vec3 acc = vec3(0.0);
  for (int i=0;i<N;i++){
    vec3 p = uCam + dir*st*(float(i)+j);
    float d = 0.55 + 0.9*vn(p*2.1 + vec3(uTime*0.12, uTime*0.05, -uTime*0.09));
    for (int k=0;k<2;k++){
      if (uLK[k].z <= 0.0) continue;
      vec3 l = uLP[k]-p; float dist = length(l); l /= dist;
      float c = dot(-l, uLD[k]); float cone = smoothstep(uLK[k].x, uLK[k].y, c); if (cone<=0.0) continue;
      float a = cone/(0.35+dist*dist);
      float ph = 0.35 + 1.3*pow(0.5+0.5*dot(dir, l), 4.0);
      acc += uLC[k]*a*ph*d*uLK[k].z*sh(k, uM[k]*vec4(p,1.0));
    }
  }
  o = vec4(acc*st*0.055, 1.0);
}`;

const BLUR = HEAD + `
uniform sampler2D tMap; uniform vec2 uDir;
void main(){ vec3 c = texture(tMap,vUv).rgb*0.2270270;
  c += (texture(tMap,vUv+uDir*1.3846154).rgb+texture(tMap,vUv-uDir*1.3846154).rgb)*0.3162162;
  c += (texture(tMap,vUv+uDir*3.2307692).rgb+texture(tMap,vUv-uDir*3.2307692).rgb)*0.0702703; o = vec4(c,1.0); }`;

const COCF = `
uniform vec3 uLens; // focus distance, strength, max radius (full-res px)
float coc(float z){ return clamp((1.0 - uLens.x/max(z,0.05))*uLens.y, -uLens.z, uLens.z); }
`;

const HALF = HEAD + DEPTH + COCF + `
uniform sampler2D tMain; uniform sampler2D tAO; uniform sampler2D tVol; uniform float uAO;
void main(){
  vec3 c = min(texture(tMain,vUv).rgb, vec3(40.0)); float ao = mix(1.0, texture(tAO,vUv).r, uAO);
  c = c*ao + texture(tVol,vUv).rgb; o = vec4(c, coc(-viewPos(vUv).z));
}`;

const DOF = HEAD + `
uniform sampler2D tMap; uniform vec2 uPx; uniform float uMax;
void main(){
  vec4 c0 = texture(tMap,vUv); float cs = abs(c0.a)*0.5; vec3 c = c0.rgb; float t = 1.0, sz = cs;
  float ang = ign(gl_FragCoord.xy)*6.2831853; float mx = uMax*0.5;
  const int N = 40;
  if (mx > 0.6) for (int i=0;i<N;i++){
    float r = sqrt((float(i)+0.6)/float(N))*mx; ang += 2.3999632;
    vec4 s = texture(tMap, vUv + vec2(cos(ang),sin(ang))*uPx*r);
    float ss = abs(s.a)*0.5; if (s.a > c0.a) ss = min(ss, cs*2.0);
    float m = smoothstep(r-1.2, r+1.2, ss);
    c += mix(c/t, s.rgb, m); sz = max(sz, m*ss); t += 1.0;
  }
  o = vec4(c/t, sz*2.0);
}`;

/** Smooths the grain the random disc leaves behind. */
const SOFT = HEAD + `
uniform sampler2D tMap; uniform vec2 uPx;
void main(){ o = texture(tMap,vUv)*0.2;
  for (int i=0;i<4;i++) o += texture(tMap, vUv + (vec2(float(i&1),float(i>>1))*2.0-1.0)*uPx*1.25)*0.2; }`;

const BRIGHT = HEAD + `
uniform sampler2D tMap; uniform vec2 uPx;
void main(){ vec3 c = vec3(0.0);
  for (int i=0;i<4;i++){ vec3 s = texture(tMap, vUv + (vec2(float(i&1),float(i>>1))-0.5)*uPx*2.0).rgb; c += s/(1.0+lum(s)*0.25); }
  c *= 0.25; float l = lum(c); o = vec4(c*smoothstep(0.7, 1.9, l), 1.0); }`;

const COMP = HEAD + DEPTH + COCF + `
uniform sampler2D tMain; uniform sampler2D tAO; uniform sampler2D tVol; uniform sampler2D tDof;
uniform sampler2D tB0; uniform sampler2D tB1; uniform sampler2D tB2; uniform sampler2D tB3;
uniform float uAO, uBloom, uExposure, uSat; uniform vec3 uLift, uGain;
vec3 fit(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
vec3 aces(vec3 c){
  const mat3 I = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
  const mat3 O = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
  return clamp(O*fit(I*(c/0.6)), 0.0, 1.0); }
void main(){
  vec3 c = min(texture(tMain,vUv).rgb, vec3(40.0))*mix(1.0, texture(tAO,vUv).r, uAO) + texture(tVol,vUv).rgb;
  vec4 d = texture(tDof,vUv); float k = max(abs(coc(-viewPos(vUv).z)), d.a*0.9);
  c = mix(c, d.rgb, smoothstep(0.8, 2.6, k));
  c += (texture(tB0,vUv).rgb*0.45 + texture(tB1,vUv).rgb*0.35 + texture(tB2,vUv).rgb*0.3 + texture(tB3,vUv).rgb*0.25)*uBloom;
  c = aces(c*uExposure*0.62);
  c = mix(vec3(lum(c)), c, uSat);
  c = pow(max(c,0.0), vec3(1.0/2.2));
  c = c*uGain + uLift*(1.0-c);
  o = vec4(clamp(c,0.0,1.0), 1.0);
}`;

const PRESENT = HEAD + DEPTH + `
uniform sampler2D tMap; uniform mat4 uReproj; uniform float uMB, uVig, uGrain, uSeed, uGlitch, uCA; uniform vec2 uRes;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 tap(vec2 uv){
  if (uGlitch > 0.0){
    float row = floor(uv.y*38.0), r = hash(vec2(row, uSeed)), r2 = hash(vec2(row*1.7, uSeed+3.0));
    float off = r > 0.62 ? (r2-0.5)*0.22*uGlitch : 0.0; uv.x += off;
    float s = 0.016*uGlitch;
    return vec3(texture(tMap,uv+vec2(s,0.0)).r, texture(tMap,uv).g, texture(tMap,uv-vec2(s,0.0)).b);
  }
  vec2 d = (uv-0.5)*uCA; return vec3(texture(tMap,uv+d).r, texture(tMap,uv).g, texture(tMap,uv-d).b);
}
void main(){
  vec3 c;
  if (uMB > 0.0){
    float z = texture(tDepth,vUv).r; vec4 p = uReproj*vec4(vec3(vUv,z)*2.0-1.0,1.0); vec2 v = clamp((vUv-(p.xy/p.w*0.5+0.5))*uMB, vec2(-0.16), vec2(0.16));
    float j = ign(gl_FragCoord.xy); c = vec3(0.0); for (int i=0;i<12;i++) c += texture(tMap, vUv - v*((float(i)+j)/12.0-0.5)).rgb; c /= 12.0;
  } else c = tap(vUv);
  vec2 q = (vUv-0.5)*vec2(0.86,1.0); float vg = smoothstep(0.28, 0.80, length(q)); c *= 1.0 - vg*uVig;
  float l = lum(c); float n = hash(gl_FragCoord.xy + uSeed*vec2(17.13, 9.71)) + hash(gl_FragCoord.yx + uSeed*vec2(5.31, 23.7)) - 1.0;
  c += n*uGrain*(0.35 + 0.65*(1.0-l));
  o = vec4(clamp(c,0.0,1.0), 1.0);
}`;

export class Post {
  main: THREE.WebGLRenderTarget;
  private ao: THREE.WebGLRenderTarget;
  private ao2: THREE.WebGLRenderTarget;
  private vol: THREE.WebGLRenderTarget;
  private vol2: THREE.WebGLRenderTarget;
  private half: THREE.WebGLRenderTarget;
  private dof: THREE.WebGLRenderTarget;
  private dof2: THREE.WebGLRenderTarget;
  private ldr: THREE.WebGLRenderTarget;
  private bloom: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget][] = [];
  private mats: Record<string, THREE.ShaderMaterial> = {};
  private quad: THREE.Mesh;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private noShadow: THREE.DepthTexture;
  private black: THREE.DataTexture;
  private depthOnly = new THREE.MeshBasicMaterial({colorWrite: false});

  constructor(private r: THREE.WebGLRenderer, private w: number, private h: number, samples: number) {
    const rt = (sw: number, sh: number, type: THREE.TextureDataType = THREE.HalfFloatType, filter: THREE.MinificationTextureFilter & THREE.MagnificationTextureFilter = THREE.LinearFilter) =>
      new THREE.WebGLRenderTarget(Math.max(2, Math.round(sw)), Math.max(2, Math.round(sh)), {type, minFilter: filter, magFilter: filter, depthBuffer: false});
    this.main = new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, samples, depthBuffer: true});
    this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.ao = rt(w / 2, h / 2);
    this.ao2 = rt(w / 2, h / 2);
    this.vol = rt(w / 4, h / 4);
    this.vol2 = rt(w / 4, h / 4);
    this.half = rt(w / 2, h / 2);
    this.dof = rt(w / 2, h / 2);
    this.dof2 = rt(w / 2, h / 2);
    this.ldr = rt(w, h, THREE.UnsignedByteType);
    for (let i = 0, s = 4; i < 4; i++, s *= 2) this.bloom.push([rt(w / s, h / s), rt(w / s, h / s)]);
    // A depth texture that is always "lit", for shots with fewer than two beams.
    const lit = new THREE.WebGLRenderTarget(4, 4);
    this.noShadow = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.noShadow.compareFunction = THREE.LessEqualCompare;
    this.noShadow.minFilter = this.noShadow.magFilter = THREE.LinearFilter;
    lit.depthTexture = this.noShadow;
    r.setRenderTarget(lit);
    r.clear();
    r.setRenderTarget(null);
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.black.needsUpdate = true;
    const m = (name: string, frag: string, uniforms: Record<string, unknown>) => {
      const u: Record<string, THREE.IUniform> = {};
      for (const k of Object.keys(uniforms)) u[k] = {value: uniforms[k]};
      this.mats[name] = new THREE.ShaderMaterial({glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false});
    };
    const D = {tDepth: this.main.depthTexture, uInvProj: new THREE.Matrix4()};
    const lens = new THREE.Vector3(3, 0, 0);
    m('ao', AO, {...D, uProj: 1, uAspect: w / h});
    m('aoblur', AOBLUR, {tMap: this.ao.texture, uPx: new THREE.Vector2(2 / w, 2 / h)});
    m('vol', VOL, {
      ...D, uCamWorld: new THREE.Matrix4(), uCam: new THREE.Vector3(), uTime: 0, tS0: this.noShadow, tS1: this.noShadow,
      uM: [new THREE.Matrix4(), new THREE.Matrix4()], uLP: [new THREE.Vector3(), new THREE.Vector3()], uLD: [new THREE.Vector3(), new THREE.Vector3()],
      uLC: [new THREE.Vector3(), new THREE.Vector3()], uLK: [new THREE.Vector4(), new THREE.Vector4()],
    });
    m('blur', BLUR, {tMap: null, uDir: new THREE.Vector2()});
    m('half', HALF, {...D, tMain: this.main.texture, tAO: this.ao2.texture, tVol: this.vol.texture, uLens: lens, uAO: 1});
    m('dof', DOF, {tMap: this.half.texture, uPx: new THREE.Vector2(2 / w, 2 / h), uMax: 0});
    m('soft', SOFT, {tMap: this.dof.texture, uPx: new THREE.Vector2(2 / w, 2 / h)});
    m('bright', BRIGHT, {tMap: this.half.texture, uPx: new THREE.Vector2(2 / w, 2 / h)});
    m('comp', COMP, {
      ...D, tMain: this.main.texture, tAO: this.ao2.texture, tVol: this.vol.texture, tDof: this.dof2.texture, uLens: lens,
      tB0: this.bloom[0][0].texture, tB1: this.bloom[1][0].texture, tB2: this.bloom[2][0].texture, tB3: this.bloom[3][0].texture,
      uAO: 1, uBloom: 1, uExposure: 1, uSat: 1, uLift: new THREE.Vector3(), uGain: new THREE.Vector3(1, 1, 1),
    });
    m('present', PRESENT, {
      tDepth: D.tDepth, uInvProj: D.uInvProj, tMap: this.ldr.texture, uReproj: new THREE.Matrix4(), uMB: 0, uVig: 0, uGrain: 0, uSeed: 0, uGlitch: 0, uCA: 0.0022, uRes: new THREE.Vector2(w, h),
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mats.ao);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  private pass(name: string, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = this.mats[name];
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }

  /** `prev` is the camera a moment earlier: its difference from `cam` becomes motion blur. */
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, prev: THREE.Matrix4 | null, look: Look, lens: {focus: number; blur: number; max: number}, beams: Beam[], time: number, seed: number) {
    const {r, mats: M, w, h} = this;
    const k = h / 1920;
    r.setRenderTarget(this.main);
    r.clear();
    // Depth first, so covered-up walls skip the costly lighting. Heads bend in their own shader, so they sit this one out.
    const later: THREE.Object3D[] = [];
    scene.traverseVisible((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m && (m.transparent || m.userData.carved)) later.push(o);
    });
    for (const o of later) o.visible = false;
    scene.overrideMaterial = this.depthOnly;
    r.shadowMap.autoUpdate = false;
    r.render(scene, cam);
    r.shadowMap.autoUpdate = true;
    scene.overrideMaterial = null;
    for (const o of later) o.visible = true;
    r.autoClear = false;
    r.render(scene, cam);
    r.autoClear = true;

    M.ao.uniforms.uInvProj.value.copy(cam.projectionMatrixInverse);
    M.ao.uniforms.uProj.value = cam.projectionMatrix.elements[5];
    this.pass('ao', this.ao);
    this.pass('aoblur', this.ao2);

    const v = M.vol.uniforms;
    let any = false;
    for (let i = 0; i < 2; i++) {
      const b = beams[i];
      const K: THREE.Vector4 = v.uLK.value[i];
      const on = Boolean(b && b.density > 0 && b.light.visible && b.light.intensity > 0);
      const map = on && b.light.castShadow ? b.light.shadow.map?.depthTexture : null;
      v[`tS${i}`].value = map ?? this.noShadow;
      if (!on) {
        K.set(0, 0, 0, 0);
        continue;
      }
      any = true;
      const L = b.light;
      v.uM.value[i].copy(L.shadow.matrix);
      L.getWorldPosition(v.uLP.value[i]);
      v.uLD.value[i].setFromMatrixPosition(L.target.matrixWorld).sub(v.uLP.value[i]).normalize();
      v.uLC.value[i].set(L.color.r, L.color.g, L.color.b).multiplyScalar(L.intensity);
      K.set(Math.cos(L.angle), Math.cos(L.angle * (1 - L.penumbra)), b.density, 0);
    }
    if (any) {
      v.uCamWorld.value.copy(cam.matrixWorld);
      v.uCam.value.setFromMatrixPosition(cam.matrixWorld);
      v.uTime.value = time;
      this.pass('vol', this.vol);
      M.blur.uniforms.tMap.value = this.vol.texture;
      M.blur.uniforms.uDir.value.set(4 / w, 0);
      this.pass('blur', this.vol2);
      M.blur.uniforms.tMap.value = this.vol2.texture;
      M.blur.uniforms.uDir.value.set(0, 4 / h);
      this.pass('blur', this.vol);
    }
    M.half.uniforms.tVol.value = M.comp.uniforms.tVol.value = any ? this.vol.texture : this.black;

    (M.half.uniforms.uLens.value as THREE.Vector3).set(lens.focus, lens.blur * k, lens.max * k);
    M.half.uniforms.uAO.value = M.comp.uniforms.uAO.value = look.ao;
    this.pass('half', this.half);
    M.dof.uniforms.uMax.value = Math.min(lens.max, lens.blur * 4) * k;
    this.pass('dof', this.dof);
    this.pass('soft', this.dof2);

    this.pass('bright', this.bloom[0][0]);
    for (let i = 0; i < 4; i++) {
      const [a, b] = this.bloom[i];
      M.blur.uniforms.tMap.value = i ? this.bloom[i - 1][0].texture : a.texture;
      M.blur.uniforms.uDir.value.set(1 / a.width, 0);
      this.pass('blur', b);
      M.blur.uniforms.tMap.value = b.texture;
      M.blur.uniforms.uDir.value.set(0, 1 / a.height);
      this.pass('blur', a);
    }

    const c = M.comp.uniforms;
    c.uBloom.value = look.bloom;
    c.uExposure.value = look.exposure;
    c.uSat.value = look.sat;
    c.uLift.value.set(...look.lift);
    c.uGain.value.set(...look.gain);
    this.pass('comp', this.ldr);

    const p = M.present.uniforms;
    p.uMB.value = prev ? 1 : 0;
    if (prev) p.uReproj.value.copy(prev).multiply(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
    p.uVig.value = look.vignette;
    p.uGrain.value = look.grain;
    p.uGlitch.value = look.glitch;
    p.uSeed.value = seed;
    this.pass('present', null);
  }
}

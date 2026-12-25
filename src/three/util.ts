import * as THREE from 'three';

export type V3 = THREE.Vector3;
export const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix = (a: V3, b: V3, t: number) => a.clone().lerp(b, t);
/** Eased 0..1 ramps between two times: smooth both ends, fast-in-soft-landing, slow-in-fast-exit. */
export const ss = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const eout = (a: number, b: number, x: number, p = 3) => 1 - Math.pow(1 - clamp((x - a) / (b - a)), p);
export const ein = (a: number, b: number, x: number, p = 3) => Math.pow(clamp((x - a) / (b - a)), p);
/** A hit that jumps to 1 and dies away. */
export const hit = (t0: number, x: number, decay: number) => (x < t0 ? 0 : Math.exp(-(x - t0) / decay));

export const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const h1 = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Smooth 1D noise in -1..1, for hand-held cameras and trembling. */
export const n1 = (x: number, seed = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(h1(i + seed * 57), h1(i + 1 + seed * 57), u) * 2 - 1;
};
/** Smooth 2D noise in 0..1, optionally tiling every `per` cells. */
export const n2 = (x: number, y: number, seed = 0, per = 0) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const w = (n: number) => (per ? ((n % per) + per) % per : n);
  const g = (a: number, b: number) => h1(w(a) * 1.37 + w(b) * 57.31 + seed * 13.7);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const q = fy * fy * (3 - 2 * fy);
  return lerp(lerp(g(xi, yi), g(xi + 1, yi), u), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), u), q);
};
export const fbm = (x: number, y: number, seed = 0, oct = 4, per = 0) => {
  let s = 0;
  let a = 0.5;
  for (let i = 0, f = 1; i < oct; i++, f *= 2, a *= 0.5) s += a * n2(x * f, y * f, seed + i, per * f);
  return s / (1 - Math.pow(0.5, oct));
};

/**
 * ستايل الكرتون بتاع لمة الشلة (نفس وصفة fighter3d / toon3d):
 * - خامة MeshToonMaterial بنور على 3 درجات بس [150, 215, 255].
 * - كل مجسم حتت مكوّرة (RoundedBox / كبسولة / كورة) مدموجة في شكل واحد بألوانه (vertex colors).
 * - خط غامق حوالين كل حاجة: نفس الشكل منفوخ شوية ومقلوب (BackSide).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const INK = '#1b1226';

let steps = null;
export function toonMat(o = {}) {
  if (!steps) {
    steps = new THREE.DataTexture(new Uint8Array([150, 215, 255].flatMap((v) => [v, v, v, 255])), 3, 1);
    steps.magFilter = steps.minFilter = THREE.NearestFilter;
    steps.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ gradientMap: steps, ...o });
}

const outlines = new Map();
/** خامة الخط الغامق؛ thick = قد إيه بننفخ الشكل */
export function outlineMat(thick = 0.026) {
  let m = outlines.get(thick);
  if (m) return m;
  m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 24 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  transformed += normalize(normal) * ${thick.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => 'outline' + thick;
  outlines.set(thick, m);
  return m;
}

// ---------------------------------------------------------------- الحتت
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _s = new THREE.Vector3();

/** حتة: شكل + لون + مكان + دوران (rz ثم rx ثم ry) + مقاس */
export function at(geo, color, x, y, z, rz = 0, rx = 0, ry = 0, sx = 1, sy = 1, sz = 1) {
  _q.setFromAxisAngle(_p.set(0, 1, 0), ry);
  if (rx) _q.multiply(_q2.setFromAxisAngle(_p.set(1, 0, 0), rx));
  if (rz) _q.multiply(_q2.setFromAxisAngle(_p.set(0, 0, 1), rz));
  return { geo, color, m: new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)) };
}

/** بيدمج الحتت في شكل واحد بألوانه */
export function bake(parts) {
  const geos = parts.map(({ geo, color, m }) => {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
    return g;
  });
  const out = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  out.computeBoundingSphere();
  return out;
}

/** حتت مدموجة بحدودها الغامقة. mat اختياري (عشان وميض الإصابة لكل شخصية) */
export function prop(parts, { mat = null, thick = 0.026, shadow = true } = {}) {
  const geo = bake(parts);
  const m = new THREE.Mesh(geo, mat || sharedVC());
  m.castShadow = shadow;
  const g = new THREE.Group();
  g.add(m, new THREE.Mesh(geo, outlineMat(thick)));
  g.userData.body = m;
  return g;
}

let vc = null;
export const sharedVC = () => (vc ||= toonMat({ vertexColors: true }));

// ---------------------------------------------------------------- أشكال مكوّرة
export const RB = (w, h, d, r = 0.04, seg = 1) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
export const sph = (r, w = 12, h = 8) => new THREE.SphereGeometry(r, w, h);
/** كبسولة واقفة نازلة من 0 لـ -len */
export function capDown(r, len, seg = 8) {
  const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 2, seg);
  g.translate(0, -len / 2, 0);
  return g;
}
export const cyl = (r0, r1, h, seg = 12) => new THREE.CylinderGeometry(r0, r1, h, seg);
export const cone = (r, h, seg = 10) => new THREE.ConeGeometry(r, h, seg);

/** لون أفتح (k>0) أو أغمق (k<0) */
export const shade = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#000000'), Math.abs(k)).getHexString();

export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (a) => a[Math.floor(Math.random() * a.length)];

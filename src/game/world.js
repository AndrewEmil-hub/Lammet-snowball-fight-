/**
 * الساحة: أرض تلج، وحيطان من قوالب تلج (على شبكة متر × متر عشان مرحلة البناء)،
 * وشجر صنوبر عليه تلج ورجالة تلج حوالين الساحة. كل الديكور مدموج في شكل واحد (رسمة واحدة + الحدود).
 */
import * as THREE from 'three';
import { at, prop, RB, sph, cyl, cone, shade, rnd, pick, toonMat } from './toon.js';

export const CELL = 1; // مقاس خانة الشبكة
export const BLOCK_H = 0.44; // ارتفاع صف القوالب
export const WALL_ROWS = 3; // 3 صفوف = 1.32 متر: الواقف باين من صدره، والمتوطّي مستخبي

const SNOW = '#ffffff';
const SNOW_SH = '#e6efff';
const PINES = ['#2a9e74', '#23876a', '#35b07a'];

// الحيطان في الماتش ده (x, z بالخانة؛ len = عدد القوالب؛ dir = 'x' أو 'z')
const LAYOUT = [
  // ناحية اللاعب
  { x: -5, z: 7, len: 3, dir: 'x' },
  { x: 4, z: 8, len: 3, dir: 'x' },
  { x: 0, z: 4, len: 2, dir: 'x' },
  // النص
  { x: -9, z: 1, len: 3, dir: 'z' },
  { x: 9, z: -1, len: 3, dir: 'z' },
  { x: -3, z: 0, len: 2, dir: 'x' },
  { x: 4, z: 1, len: 2, dir: 'x' },
  // ناحية الكمبيوتر
  { x: -6, z: -6, len: 3, dir: 'x' },
  { x: 0, z: -7, len: 3, dir: 'x' },
  { x: 6, z: -5, len: 3, dir: 'x' },
  { x: -2, z: -3, len: 2, dir: 'x' },
  { x: 3, z: -3, len: 2, dir: 'x' },
  { x: -10, z: -8, len: 2, dir: 'z' },
  { x: 10, z: -9, len: 2, dir: 'z' },
];

export class World {
  constructor(scene, { hi = true } = {}) {
    this.scene = scene;
    this.bounds = { minX: -12, maxX: 12, minZ: -12, maxZ: 12 };
    this.walls = [];
    this.disposables = [];
    this.light(hi);
    this.ground();
    for (const w of LAYOUT) this.addWall(w);
    this.decor();
  }

  light(hi) {
    const sc = this.scene;
    // نفس ثيم التلج في معركة السطوح
    sc.background = skyTex(['#4b9ff0', '#a5d8ff', '#f4fbff']);
    this.disposables.push(sc.background);
    sc.fog = new THREE.Fog('#dcefff', 30, 75);
    sc.add(new THREE.HemisphereLight('#eef5ff', '#b9c4f0', 1.8));
    const sun = new THREE.DirectionalLight('#fff3dc', 1.85);
    sun.position.set(12, 22, 9);
    if (hi) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      const c = sun.shadow.camera;
      c.left = c.bottom = -20;
      c.right = c.top = 20;
      c.near = 1;
      c.far = 60;
      sun.shadow.bias = -0.0015;
      sun.shadow.normalBias = 0.03;
    }
    sc.add(sun, sun.target);
  }

  ground() {
    const g = new THREE.PlaneGeometry(140, 140, 1, 1);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, toonMat({ color: '#f4f8ff' }));
    m.receiveShadow = true;
    this.scene.add(m);
    this.disposables.push(g, m.material);
    // خط النص (حدود الملعب بين الفريقين) نقط زرقا فاتحة
    const parts = [];
    for (let x = -11.5; x <= 11.5; x += 1.3) parts.push(at(cyl(0.16, 0.16, 0.03, 10), '#bcd6ff', x, 0.015, 0));
    const line = prop(parts, { thick: 0.0, shadow: false });
    line.children[1].visible = false;
    this.add(line);
  }

  /** حيطة من قوالب تلج متقطعة على الشبكة */
  addWall({ x, z, len, dir, rows = WALL_ROWS }) {
    const parts = [];
    const along = dir === 'x';
    for (let r = 0; r < rows; r++) {
      // كل صف متزحزح نص قالب زي الطوب
      const off = r % 2 ? 0.5 : 0;
      const n = r % 2 ? len - 1 : len;
      for (let i = 0; i < n; i++) {
        const a = (i - (len - 1) / 2 + off) * CELL;
        const w = CELL * 0.96 + rnd(-0.02, 0.02);
        const col = (i + r) % 2 ? SNOW : SNOW_SH;
        const y = BLOCK_H * (r + 0.5);
        parts.push(at(RB(along ? w : 0.72, BLOCK_H * 0.96, along ? 0.72 : w, 0.12, 1), col, along ? a : 0, y, along ? 0 : a, 0, 0, 0));
      }
      // أطراف الصفوف المتزحزحة: نص قالب
      if (r % 2) {
        for (const s of [-1, 1]) {
          const a = s * ((len - 1) / 2 + 0.25) * CELL;
          parts.push(at(RB(along ? 0.46 : 0.72, BLOCK_H * 0.96, along ? 0.72 : 0.46, 0.1, 1), SNOW_SH, along ? a : 0, BLOCK_H * (r + 0.5), along ? 0 : a));
        }
      }
    }
    // مخدة تلج فوق
    parts.push(at(RB(along ? len * CELL + 0.1 : 0.86, 0.16, along ? 0.86 : len * CELL + 0.1, 0.08, 2), SNOW, 0, rows * BLOCK_H + 0.02, 0));
    const mesh = prop(parts, { thick: 0.03 });
    mesh.children[0].receiveShadow = true;
    mesh.position.set(x * CELL, 0, z * CELL);
    this.add(mesh);
    const hx = (along ? len * CELL : 0.72) / 2;
    const hz = (along ? 0.72 : len * CELL) / 2;
    const h = rows * BLOCK_H + 0.1;
    const box = new THREE.Box3(new THREE.Vector3(x - hx, 0, z - hz), new THREE.Vector3(x + hx, h, z + hz));
    const wall = { box, mesh, center: new THREE.Vector3(x, 0, z), along, len, hp: rows * len * 2 };
    this.walls.push(wall);
    return wall;
  }

  decor() {
    const P = [];
    const { minX, maxX, minZ, maxZ } = this.bounds;
    // كتل تلج على الحدود
    const bank = (x, z) => P.push(at(sph(1, 10, 7), pick([SNOW, SNOW_SH]), x, 0, z, 0, 0, rnd(0, 3), rnd(0.9, 1.5), rnd(0.45, 0.8), rnd(0.9, 1.5)));
    for (let x = minX - 1; x <= maxX + 1; x += rnd(1.3, 1.9)) {
      bank(x, minZ - 1.4);
      bank(x, maxZ + 1.4);
    }
    for (let z = minZ; z <= maxZ; z += rnd(1.3, 1.9)) {
      bank(minX - 1.4, z);
      bank(maxX + 1.4, z);
    }
    // شجر صنوبر برة
    const pine = (x, z, h) => {
      const col = pick(PINES);
      P.push(at(cyl(h * 0.05, h * 0.06, h * 0.3, 8), '#9a5f3a', x, h * 0.12, z));
      for (let k = 0; k < 3; k++) {
        const r = h * (0.3 - k * 0.075);
        const y = h * (0.28 + k * 0.22);
        P.push(at(cone(r, h * 0.34, 9), k % 2 ? shade(col, 0.1) : col, x, y, z));
        P.push(at(cone(r * 0.62, h * 0.14, 9), SNOW, x, y + h * 0.1, z));
      }
    };
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2 + rnd(-0.05, 0.05);
      const rx = (maxX + rnd(4, 11)) * Math.sin(a);
      const rz = (maxZ + rnd(4, 11)) * Math.cos(a);
      pine(rx, rz, rnd(3.5, 6.5));
    }
    // رجالة تلج (ديكور) في الأركان
    for (const [x, z] of [
      [-14.5, 6],
      [14.5, -5],
      [-14, -12],
      [14.2, 11],
    ]) {
      P.push(at(sph(0.6, 12, 9), SNOW, x, 0.5, z), at(sph(0.44, 12, 9), SNOW, x, 1.2, z), at(sph(0.32, 12, 9), SNOW, x, 1.76, z));
      P.push(at(cone(0.07, 0.36, 8), '#ff8a1c', x, 1.75, z + 0.4, 0, Math.PI / 2));
      P.push(at(cyl(0.36, 0.36, 0.07, 14), '#2a2140', x, 2.04, z), at(cyl(0.24, 0.24, 0.38, 14), '#2a2140', x, 2.24, z));
      P.push(at(cyl(0.25, 0.25, 0.09, 14), '#e2453b', x, 2.1, z));
      P.push(at(new THREE.TorusGeometry(0.33, 0.07, 6, 14), '#e2453b', x, 1.48, z, 0, Math.PI / 2));
      for (const s of [-1, 1]) P.push(at(sph(0.045, 6, 4), '#2a2140', x + s * 0.12, 1.86, z + 0.28));
    }
    const d = prop(P, { thick: 0.04 });
    d.children[0].castShadow = false;
    this.add(d);
  }

  add(o) {
    this.scene.add(o);
    o.traverse((m) => {
      if (m.isMesh) this.disposables.push(m.geometry);
    });
  }

  groundHeight() {
    return 0;
  }

  /** نقطة (بنصف قطر r) جوه حيطة؟ */
  pointHitsSolid(p, r = 0) {
    for (const w of this.walls) {
      const b = w.box;
      if (p.x > b.min.x - r && p.x < b.max.x + r && p.y > b.min.y - r && p.y < b.max.y + r && p.z > b.min.z - r && p.z < b.max.z + r) return w;
    }
    return null;
  }

  /** فيه حيطة بين نقطتين؟ */
  segmentBlocked(a, b) {
    _dir.subVectors(b, a);
    const len = _dir.length();
    _ray.set(a, _dir.divideScalar(len));
    for (const w of this.walls) {
      if (_ray.intersectBox(w.box, _hit) && _hit.distanceTo(a) < len) return true;
    }
    return false;
  }

  /** بيزق دايرة (لاعب) برة الحيطان وجوه حدود الملعب */
  resolveCircle(pos, r) {
    for (const w of this.walls) {
      const b = w.box;
      const cx = Math.max(b.min.x, Math.min(pos.x, b.max.x));
      const cz = Math.max(b.min.z, Math.min(pos.z, b.max.z));
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          pos.x = cx + (dx / d) * r;
          pos.z = cz + (dz / d) * r;
        } else {
          // جوه الصندوق خالص: اطلع من أقرب ناحية
          const opts = [
            [b.min.x - r - pos.x, 0],
            [b.max.x + r - pos.x, 0],
            [0, b.min.z - r - pos.z],
            [0, b.max.z + r - pos.z],
          ].sort((u, v) => Math.abs(u[0] + u[1]) - Math.abs(v[0] + v[1]));
          pos.x += opts[0][0];
          pos.z += opts[0][1];
        }
      }
    }
    const B = this.bounds;
    pos.x = Math.max(B.minX + r, Math.min(B.maxX - r, pos.x));
    pos.z = Math.max(B.minZ + r, Math.min(B.maxZ - r, pos.z));
  }

  dispose() {
    for (const d of this.disposables) d.dispose?.();
  }
}

const _dir = new THREE.Vector3();
const _hit = new THREE.Vector3();
const _ray = new THREE.Ray();

function skyTex(stops) {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, stops[0]);
  gr.addColorStop(0.55, stops[1]);
  gr.addColorStop(1, stops[2]);
  g.fillStyle = gr;
  g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

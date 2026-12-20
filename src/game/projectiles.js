import * as THREE from 'three';
import { GRAVITY, BALL_RADIUS, simulateArc } from './ballistics.js';
import { at, prop, sph, toonMat, outlineMat } from './toon.js';

const MAX_BALLS = 24;
const MAX_CHUNKS = 160;

export class Snowballs {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.balls = [];
    this.free = [];
    for (let i = 0; i < MAX_BALLS; i++) {
      const m = prop([at(sph(BALL_RADIUS * 1.15, 10, 8), '#ffffff', 0, 0, 0)], { thick: 0.02 });
      m.visible = false;
      scene.add(m);
      this.free.push({ mesh: m, pos: new THREE.Vector3(), vel: new THREE.Vector3(), owner: null, life: 0 });
    }
    // فتافيت التلج لما الكورة تتفرتك
    this.chunkMat = toonMat({ color: '#ffffff' });
    this.chunkGeo = new THREE.IcosahedronGeometry(0.07, 0);
    this.chunks = new THREE.InstancedMesh(this.chunkGeo, this.chunkMat, MAX_CHUNKS);
    this.chunks.frustumCulled = false;
    this.chunkData = Array.from({ length: MAX_CHUNKS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, s: 1 }));
    this.nextChunk = 0;
    this._m = new THREE.Matrix4();
    for (let i = 0; i < MAX_CHUNKS; i++) this.chunks.setMatrixAt(i, this._m.makeScale(0, 0, 0));
    scene.add(this.chunks);
    this.onHit = null; // (target, ball) => void
  }

  throw(owner, from, vel) {
    const b = this.free.pop() || this.balls.shift();
    if (!b) return;
    b.pos.copy(from);
    b.vel.copy(vel);
    b.owner = owner;
    b.life = 0;
    b.mesh.visible = true;
    b.mesh.position.copy(from);
    this.balls.push(b);
  }

  splash(p, n = 12, up = 1) {
    for (let i = 0; i < n; i++) {
      const c = this.chunkData[this.nextChunk];
      this.nextChunk = (this.nextChunk + 1) % MAX_CHUNKS;
      c.p.copy(p);
      c.v.set((Math.random() - 0.5) * 4, Math.random() * 3.5 * up + 1, (Math.random() - 0.5) * 4);
      c.life = 0.5 + Math.random() * 0.35;
      c.s = 0.6 + Math.random() * 0.9;
    }
  }

  update(dt, targets) {
    const STEP = 1 / 120;
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.life += dt;
      let t = dt;
      let done = false;
      while (t > 0 && !done) {
        const h = Math.min(STEP, t);
        t -= h;
        b.vel.y -= GRAVITY * h;
        b.pos.addScaledVector(b.vel, h);
        for (const c of targets) {
          if (c.side !== b.owner.side && c.hitTest(b.pos, BALL_RADIUS)) {
            this.onHit?.(c, b);
            this.splash(b.pos, 16);
            done = true;
            break;
          }
        }
        if (done) break;
        const w = this.world.pointHitsSolid(b.pos, BALL_RADIUS);
        if (w) {
          this.onWall?.(w, b);
          this.splash(b.pos, 10);
          done = true;
        } else if (b.pos.y <= BALL_RADIUS) {
          b.pos.y = BALL_RADIUS;
          this.splash(b.pos, 8, 0.6);
          done = true;
        }
      }
      if (done || b.life > 5) {
        b.mesh.visible = false;
        this.balls.splice(i, 1);
        this.free.push(b);
      } else b.mesh.position.copy(b.pos);
    }

    const m = this._m;
    for (let i = 0; i < MAX_CHUNKS; i++) {
      const c = this.chunkData[i];
      if (c.life <= 0) continue;
      c.life -= dt;
      c.v.y -= GRAVITY * 0.8 * dt;
      c.p.addScaledVector(c.v, dt);
      if (c.p.y < 0.03) {
        c.p.y = 0.03;
        c.v.multiplyScalar(0.3);
      }
      const s = c.life > 0 ? c.s * Math.min(1, c.life * 3) : 0;
      m.makeScale(s, s, s).setPosition(c.p);
      this.chunks.setMatrixAt(i, m);
    }
    this.chunks.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const b of [...this.balls, ...this.free]) {
      b.mesh.removeFromParent();
      b.mesh.children[0].geometry.dispose();
    }
    this.chunks.removeFromParent();
    this.chunkGeo.dispose();
    this.chunkMat.dispose();
  }
}

/** قوس التصويب: نقط بيضا وحلقة دهبي مكان الوقعة */
export class AimArc {
  constructor(scene, world) {
    this.world = world;
    this.N = 48;
    this.pts = Array.from({ length: 90 }, () => new THREE.Vector3());
    this.dotGeo = new THREE.SphereGeometry(0.075, 8, 6);
    this.dotMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.dots = new THREE.InstancedMesh(this.dotGeo, this.dotMat, this.N);
    this.dots.frustumCulled = false;
    // حدود غامقة لكل نقطة (نفس الشكل أكبر ومقلوب) عشان تبان قدام السما والتلج
    this.inkGeo = new THREE.SphereGeometry(0.105, 8, 6);
    this.inkMat = new THREE.MeshBasicMaterial({ color: '#1b1226', side: THREE.BackSide });
    this.ink = new THREE.InstancedMesh(this.inkGeo, this.inkMat, this.N);
    this.ink.frustumCulled = false;
    this.ink.instanceMatrix = this.dots.instanceMatrix;
    this.ringGeo = new THREE.TorusGeometry(0.42, 0.06, 6, 24);
    this.ringGeo.rotateX(Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({ color: '#ffc83d' });
    this.ring = new THREE.Mesh(this.ringGeo, this.ringMat);
    this.ringInk = new THREE.Mesh(this.ringGeo, outlineMat(0.03));
    this.ring.add(this.ringInk);
    this.group = new THREE.Group().add(this.dots, this.ink, this.ring);
    this.group.visible = false;
    scene.add(this.group);
    this._m = new THREE.Matrix4();
    this.t = 0;
  }

  show(from, vel, dt) {
    this.group.visible = true;
    this.t += dt;
    const { count, hit } = simulateArc(from, vel, this.world, this.pts, 0.03);
    // نقطة كل كام خطوة، والنقط بتمشي لقدام عشان تحس بالحركة
    const stride = 2;
    const shift = (this.t * 12) % stride;
    let k = 0;
    for (let i = 1; i < count && k < this.N; i += stride) {
      const a = this.pts[Math.min(count - 1, Math.floor(i + shift))];
      const s = 1 - (k / this.N) * 0.5;
      this._m.makeScale(s, s, s).setPosition(a);
      this.dots.setMatrixAt(k++, this._m);
    }
    for (let i = k; i < this.N; i++) this.dots.setMatrixAt(i, this._m.makeScale(0, 0, 0));
    this.dots.instanceMatrix.needsUpdate = true;
    this.ring.visible = !!hit;
    if (hit) {
      this.ring.position.set(hit.x, Math.max(0.04, hit.y < 0.2 ? 0.04 : hit.y), hit.z);
      const p = 1 + Math.sin(this.t * 10) * 0.08;
      this.ring.scale.set(p, p, p);
    }
  }

  hide() {
    this.group.visible = false;
  }

  dispose() {
    this.group.removeFromParent();
    this.dotGeo.dispose();
    this.dotMat.dispose();
    this.inkGeo.dispose();
    this.inkMat.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
  }
}

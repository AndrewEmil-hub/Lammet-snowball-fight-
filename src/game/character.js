/**
 * عيّل لابس جاكيت منفوخ وطاقية صوف وكوفية، بنفس ستايل شخصيات لمة الشلة:
 * كل حتة بتتحرك (رجل، دراع، الجسم من فوق) شكل واحد بألوانه وحواليه خط غامق.
 * الوش ناحية -Z (نفس اتجاه yaw = 0).
 */
import * as THREE from 'three';
import { at, prop, RB, sph, capDown, cyl, toonMat, shade } from './toon.js';

export const STAND_H = 1.8;
export const CROUCH_H = 1.2;
export const BODY_R = 0.38;

const SKINS = ['#f2c49b', '#d9a477', '#b97f55', '#f7d7b5'];

/** look: { team, accent, skin } */
function upperParts({ team, accent, skin }) {
  const light = shade(team, 0.35);
  const dark = shade(team, -0.3);
  return [
    // الجاكيت المنفوخ
    at(RB(0.56, 0.56, 0.4, 0.17, 2), team, 0, 0.3, 0),
    at(RB(0.6, 0.12, 0.44, 0.06, 2), dark, 0, 0.06, 0),
    at(RB(0.58, 0.07, 0.42, 0.035), light, 0, 0.32, 0),
    at(RB(0.05, 0.46, 0.03, 0.015), shade(team, -0.45), 0, 0.3, -0.205),
    // الكوفية وديلها
    at(new THREE.TorusGeometry(0.17, 0.065, 8, 16), accent, 0, 0.6, 0, 0, Math.PI / 2),
    at(RB(0.12, 0.3, 0.06, 0.03), accent, 0.12, 0.45, -0.2, 0.12),
    at(RB(0.13, 0.05, 0.065, 0.02), shade(accent, -0.25), 0.11, 0.36, -0.205, 0.12),
    // الراس
    at(sph(0.25, 16, 12), skin, 0, 0.88, 0),
    at(sph(0.035, 8, 6), '#141018', -0.085, 0.92, -0.225),
    at(sph(0.035, 8, 6), '#141018', 0.085, 0.92, -0.225),
    at(sph(0.012, 6, 4), '#ffffff', -0.075, 0.935, -0.255),
    at(sph(0.012, 6, 4), '#ffffff', 0.095, 0.935, -0.255),
    at(sph(0.045, 8, 6), '#ff8a7a', 0, 0.85, -0.25),
    at(sph(0.045, 8, 6), '#ff9aa8', -0.15, 0.83, -0.18, 0, 0, 0, 1, 0.6, 0.6),
    at(sph(0.045, 8, 6), '#ff9aa8', 0.15, 0.83, -0.18, 0, 0, 0, 1, 0.6, 0.6),
    at(RB(0.1, 0.022, 0.02, 0.008), '#5b2a1e', 0, 0.77, -0.235),
    // الطاقية الصوف
    at(new THREE.SphereGeometry(0.265, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), team, 0, 0.92, 0, 0, 0, 0, 1, 1.15, 1),
    at(cyl(0.27, 0.27, 0.09, 18), light, 0, 0.95, 0),
    at(sph(0.08, 10, 8), light, 0, 1.25, 0),
  ];
}

/** دراع نازل من الكتف (0,0,0) لتحت: كم + جوانتي */
function armParts({ team, accent }) {
  return [at(capDown(0.095, 0.46), team, 0, 0, 0), at(sph(0.105, 10, 8), accent, 0, -0.47, 0)];
}
function legParts() {
  return [at(capDown(0.11, 0.5), '#2b3550', 0, 0, 0), at(RB(0.2, 0.16, 0.3, 0.07), '#4a2f22', 0, -0.48, -0.04)];
}

export class Character {
  constructor(scene, { team = '#2f8bff', accent = '#ffc83d', skin = null, name = '', hp = 3, side = 0 } = {}) {
    this.name = name;
    this.maxHp = hp;
    this.hp = hp;
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.crouch = 0; // 0 = واقف، 1 = متوطّي
    this.wantCrouch = false;
    this.moving = 0;
    this.walkT = Math.random() * 10;
    this.throwT = -1; // >=0 أثناء حركة الرمي
    this.charge = 0; // شد الدراع لورا
    this.flash = 0;
    this.knock = new THREE.Vector3();
    this.downT = -1;
    this.holding = true;
    this.canHold = true; // اللاعب: فيه كور ولا لأ
    this.side = side;

    const look = { team, accent, skin: skin || SKINS[Math.floor(Math.random() * SKINS.length)] };
    this.mat = toonMat({ vertexColors: true });
    const o = { mat: this.mat };

    this.root = new THREE.Group();
    this.model = new THREE.Group();
    this.root.add(this.model);

    this.upper = prop(upperParts(look), o);
    this.upper.position.y = 0.6;
    this.armL = new THREE.Group();
    this.armR = new THREE.Group();
    this.armL.add(prop(armParts(look), o));
    this.armR.add(prop(armParts(look), o));
    this.armL.position.set(-0.36, 0.52, 0);
    this.armR.position.set(0.36, 0.52, 0);
    this.upper.add(this.armL, this.armR);
    // كورة التلج في الإيد
    this.handBall = prop([at(sph(0.13, 10, 8), '#ffffff', 0, 0, 0)], { thick: 0.018 });
    this.handBall.position.set(0, -0.56, -0.02);
    this.armR.add(this.handBall);

    this.legL = prop(legParts(), o);
    this.legR = prop(legParts(), o);
    this.legL.position.set(-0.13, 0.62, 0);
    this.legR.position.set(0.13, 0.62, 0);
    this.model.add(this.upper, this.legL, this.legR);

    // ضل دايرة ناعمة تحت الرجلين (رخيص وبيبان كرتون)
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), blobMat());
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.position.y = 0.02;
    this.root.add(this.blob);

    scene.add(this.root);
  }

  get alive() {
    return this.hp > 0;
  }
  get height() {
    return THREE.MathUtils.lerp(STAND_H, CROUCH_H, this.crouch);
  }
  /** نقطة الإيد اللي بترمي (في العالم) */
  handPos(out = new THREE.Vector3()) {
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    // جنب الكتف اليمين وفوق الراس شوية
    return out.set(this.pos.x + c * 0.3 - s * 0.25, this.pos.y + this.height - 0.05, this.pos.z - s * 0.3 - c * 0.25);
  }
  headPos(out = new THREE.Vector3()) {
    return out.set(this.pos.x, this.pos.y + this.height - 0.25, this.pos.z);
  }

  /** هل نقطة (كورة نصف قطرها r) خبطت في الجسم؟ كبسولة واقفة */
  hitTest(p, r) {
    if (!this.alive) return false;
    const dx = p.x - this.pos.x;
    const dz = p.z - this.pos.z;
    const y = p.y - this.pos.y;
    if (y < -r || y > this.height + r) return false;
    const rr = BODY_R + r;
    return dx * dx + dz * dz < rr * rr;
  }

  hit(dir) {
    if (!this.alive) return false;
    this.hp--;
    this.flash = 1;
    this.knock.set(dir.x, 0, dir.z).normalize().multiplyScalar(0.35);
    if (this.hp <= 0) this.downT = 0;
    return true;
  }

  startThrow() {
    this.throwT = 0;
    this.charge = 0;
    this.holding = false;
  }

  update(dt) {
    this.crouch = THREE.MathUtils.damp(this.crouch, this.wantCrouch && this.alive ? 1 : 0, 14, dt);
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;

    if (this.downT >= 0) {
      // وقع على ضهره
      this.downT += dt;
      const k = Math.min(1, this.downT / 0.45);
      this.model.rotation.x = (Math.PI / 2) * (1 - Math.pow(1 - k, 3));
      this.model.position.y = 0.25 * k;
      this.upper.position.y = 0.6;
      this.upper.rotation.x = 0;
      this.legL.rotation.x = this.legR.rotation.x = 0;
      this.armL.rotation.set(0, 0, -1.2 * k);
      this.armR.rotation.set(0, 0, 1.2 * k);
      this.handBall.visible = false;
      this.setFlash(dt);
      return;
    }

    // جري / وقفة
    const spd = this.moving;
    this.walkT += dt * (4 + spd * 7);
    const sw = Math.sin(this.walkT) * Math.min(1, spd) * 0.75;
    const bob = Math.abs(Math.cos(this.walkT)) * Math.min(1, spd) * 0.05 + Math.sin(this.walkT * 0.35) * 0.012;
    const cr = this.crouch;
    // متوطّي: قاعد على ركبه ومايل لقدام (الراس بتستخبى ورا الحيطة)
    this.upper.position.y = 0.6 - cr * 0.42 + bob;
    this.upper.rotation.x = -cr * 0.5;
    this.legL.position.y = this.legR.position.y = 0.62 - cr * 0.4;
    this.legL.scale.y = this.legR.scale.y = 1 - cr * 0.3;
    this.legL.rotation.x = sw * (1 - cr) + cr * 1.2;
    this.legR.rotation.x = -sw * (1 - cr) + cr * 1.2;
    this.armL.rotation.set(-sw * 0.8, 0, -0.12 - cr * 0.3);

    // الدراع اليمين: شد لورا ثم رمي
    let rx = sw * 0.8;
    let rz = 0.12;
    if (this.charge > 0) {
      rx = -(2.3 + this.charge * 0.6);
      rz = 0.25;
    }
    if (this.throwT >= 0) {
      this.throwT += dt;
      const k = Math.min(1, this.throwT / 0.25);
      rx = THREE.MathUtils.lerp(-2.9, 1.4, k);
      if (this.throwT > 0.45) {
        this.throwT = -1;
        this.holding = this.canHold;
      }
    }
    this.armR.rotation.x = THREE.MathUtils.damp(this.armR.rotation.x, rx, this.throwT >= 0 ? 40 : 18, dt);
    this.armR.rotation.z = rz;
    this.handBall.visible = this.holding;

    // رجعة لورا لما يتضرب
    this.knock.multiplyScalar(Math.exp(-8 * dt));
    this.model.rotation.x = -this.knock.length() * 0.9;
    this.setFlash(dt);
  }

  setFlash(dt) {
    this.flash = Math.max(0, this.flash - dt * 4);
    this.mat.emissive.setRGB(this.flash * 0.9, this.flash * 0.9, this.flash * 0.95);
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      if (o.isMesh && o !== this.blob) o.geometry.dispose();
    });
    this.blob.geometry.dispose();
    this.mat.dispose();
  }
}

let _blob = null;
function blobMat() {
  if (_blob) return _blob;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(40,40,90,0.42)');
  gr.addColorStop(1, 'rgba(40,40,90,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  _blob = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
  return _blob;
}

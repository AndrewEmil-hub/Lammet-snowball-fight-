/**
 * عقل الكمبيوتر: يجري على حيطة تداريه من اللاعب، يتوطّى ويعمل كور، يقوم يصوّب ويرمي، ويرجع يستخبى.
 * لو اللاعب لف عليه وبقى شايفه، يدوّر على حيطة تانية. ولو اللاعب مستخبي ورا حيطة، يرمي قوس عالي من فوقها.
 */
import * as THREE from 'three';
import { solveLaunch, launchVelocity, flightTime, simulateArc } from './ballistics.js';
import { rnd } from './toon.js';

export const DIFFICULTY = {
  // err: غلط التصويب لكل متر مسافة. gap: أقل وقت بين رمية أي خصم والتاني (عشان ميرموش كلهم مع بعض)
  easy: { err: 0.2, react: [0.9, 1.3], hide: [2.0, 3.4], burst: 1, speed: 3.4, gap: 1.6, lead: 0.3 },
  normal: { err: 0.13, react: [0.65, 0.95], hide: [1.4, 2.6], burst: 2, speed: 4.0, gap: 0.9, lead: 0.6 },
  hard: { err: 0.07, react: [0.4, 0.65], hide: [0.8, 1.7], burst: 3, speed: 4.6, gap: 0.45, lead: 0.85 },
};

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _t = new THREE.Vector3();
const _v = new THREE.Vector3();
const arcPts = Array.from({ length: 140 }, () => new THREE.Vector3());

export class Bot {
  constructor(char, world, cfg) {
    this.c = char;
    this.world = world;
    this.cfg = cfg;
    this.state = 'seek';
    this.timer = rnd(0, 0.6);
    this.spot = null;
    this.wall = null;
    this.ammo = 3;
    this.burstLeft = 0;
    this.stuckT = 0;
    this.lastPos = new THREE.Vector3();
    this.refillT = 0;
  }

  /** أحسن مكان استخبى فيه من اللاعب */
  pickCover(player, bots) {
    let best = null;
    let bestScore = Infinity;
    for (const w of this.world.walls) {
      if (w === this.wall && this.state !== 'seek') continue;
      const b = w.box;
      const along = w.along;
      // الناحية البعيدة عن اللاعب
      const side = along ? Math.sign(w.center.z - player.pos.z) || -1 : Math.sign(w.center.x - player.pos.x) || 1;
      for (let k = 0; k < 2; k++) {
        const slide = rnd(-0.35, 0.35) * (w.len - 0.6);
        const spot = along
          ? new THREE.Vector3(w.center.x + slide, 0, side > 0 ? b.max.z + 0.5 : b.min.z - 0.5)
          : new THREE.Vector3(side > 0 ? b.max.x + 0.5 : b.min.x - 0.5, 0, w.center.z + slide);
        if (spot.z > 0.6) continue; // الكمبيوتر بيفضل في نصه
        const dp = spot.distanceTo(player.pos);
        if (dp < 5) continue;
        // لازم الحيطة تداري راسه وهو متوطّي
        if (!this.world.segmentBlocked(player.headPos(_a), _b.set(spot.x, 0.85, spot.z))) continue;
        let score = spot.distanceTo(this.c.pos) + Math.abs(dp - 11) * 0.6;
        for (const o of bots) if (o !== this && o.c.alive && o.spot && o.spot.distanceTo(spot) < 2) score += 12;
        score += rnd(0, 2.5);
        if (score < bestScore) {
          bestScore = score;
          best = { spot, wall: w };
        }
      }
    }
    return best;
  }

  update(dt, player, bots, game) {
    const c = this.c;
    if (!c.alive) {
      c.moving = 0;
      return;
    }
    this.timer -= dt;
    const cfg = this.cfg;
    const faceTo = (p) => {
      const want = Math.atan2(-(p.x - c.pos.x), -(p.z - c.pos.z));
      let d = want - c.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      c.yaw += d * Math.min(1, dt * 10);
    };

    if (!player.alive) {
      // اللاعب وقع: احتفال صغير
      c.wantCrouch = false;
      c.moving = 0;
      c.charge = 0;
      faceTo(player.pos);
      return;
    }

    switch (this.state) {
      case 'seek': {
        if (!this.spot || this.timer < -6) {
          const pick = this.pickCover(player, bots);
          this.timer = 0;
          if (!pick) {
            // مفيش غطا: ارمي من مكانك
            this.state = 'aim';
            this.timer = rnd(...cfg.react);
            break;
          }
          this.spot = pick.spot;
          this.wall = pick.wall;
          this.stuckT = 0;
        }
        c.wantCrouch = false;
        c.charge = 0;
        _v.subVectors(this.spot, c.pos).setY(0);
        const d = _v.length();
        if (d < 0.25) {
          this.state = 'hide';
          this.timer = rnd(...cfg.hide);
          c.moving = 0;
          break;
        }
        _v.multiplyScalar(1 / d);
        const sp = cfg.speed;
        this.lastPos.copy(c.pos);
        c.pos.addScaledVector(_v, Math.min(d, sp * dt));
        this.world.resolveCircle(c.pos, 0.4);
        c.moving = c.pos.distanceTo(this.lastPos) / dt / 5;
        if (c.moving < 0.15) {
          this.stuckT += dt;
          if (this.stuckT > 0.7) this.spot = null; // اتزنق: دوّر على غيره
        } else this.stuckT = 0;
        const want = Math.atan2(-_v.x, -_v.z);
        let dy = want - c.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        c.yaw += dy * Math.min(1, dt * 8);
        break;
      }
      case 'hide': {
        c.wantCrouch = true;
        c.moving = 0;
        c.charge = 0;
        faceTo(player.pos);
        this.refillT += dt;
        if (this.refillT > 0.8 && this.ammo < 4) {
          this.ammo++;
          this.refillT = 0;
        }
        // اللاعب شايفني؟ يبقى أغيّر مكاني
        if (!this.world.segmentBlocked(player.headPos(_a), _b.set(c.pos.x, 0.85, c.pos.z))) {
          this.spot = null;
          this.state = 'seek';
          break;
        }
        if (this.timer <= 0 && this.ammo > 0 && game.clock - game.lastBotThrow > cfg.gap) {
          game.lastBotThrow = game.clock; // حجز دوره في الرمي
          this.state = 'aim';
          this.timer = rnd(...cfg.react);
          this.burstLeft = Math.max(1, Math.round(rnd(1, cfg.burst + 0.49)));
        }
        break;
      }
      case 'aim': {
        c.wantCrouch = false;
        c.moving = 0;
        faceTo(player.pos);
        c.charge = Math.min(1, c.charge + dt * 2);
        if (this.timer <= 0) {
          this.throwAt(player, game);
          this.ammo--;
          this.burstLeft--;
          this.state = 'recover';
          this.timer = 0.45;
        }
        break;
      }
      case 'recover': {
        c.charge = 0;
        faceTo(player.pos);
        if (this.timer <= 0) {
          if (this.burstLeft > 0 && this.ammo > 0) {
            this.state = 'aim';
            this.timer = rnd(...cfg.react) * 0.6;
          } else if (Math.random() < 0.3 || !this.spot) {
            this.spot = null;
            this.state = 'seek';
          } else {
            this.state = 'hide';
            this.timer = rnd(...cfg.hide);
          }
        }
        break;
      }
    }
  }

  /** اتضرب: يتوطّى على طول */
  flinch() {
    if (this.state === 'aim') {
      this.state = 'hide';
      this.timer = rnd(...this.cfg.hide) * 0.7;
      this.c.charge = 0;
    }
  }

  throwAt(player, game) {
    const c = this.c;
    const from = c.handPos(_a);
    // صوّب على صدر اللاعب، وتوقّع هو رايح فين
    _t.copy(player.pos).setY(player.height * 0.6);
    const d0 = Math.hypot(_t.x - from.x, _t.z - from.z);
    const speed = THREE.MathUtils.clamp(Math.sqrt(9.8 * 1.5 * d0) * 1.12, 11, 23);
    let sol = solveLaunch(from, _t, speed);
    if (sol) {
      const tf = flightTime(d0, sol.pitch, speed);
      _t.addScaledVector(game.playerVel, tf * this.cfg.lead);
    }
    // غلط على قد المسافة والصعوبة
    const err = this.cfg.err * d0;
    _t.x += (Math.random() + Math.random() - 1) * err;
    _t.z += (Math.random() + Math.random() - 1) * err;
    sol = solveLaunch(from, _t, speed, false);
    if (sol) {
      // لو القوس الواطي هيخبط في حيطة، جرّب العالي (من فوق الحيطة)
      const v = launchVelocity(sol.yaw, sol.pitch, speed, _v);
      const { hit } = simulateArc(from, v, this.world, arcPts, 0.03);
      if (hit && hit.distanceTo(_t) > 1.6) {
        const hi = solveLaunch(from, _t, speed, true);
        if (hi) sol = hi;
      }
    } else sol = { yaw: Math.atan2(-(_t.x - from.x), -(_t.z - from.z)), pitch: Math.PI / 4 };
    c.yaw = sol.yaw;
    c.startThrow();
    game.balls.throw(c, from.clone(), launchVelocity(sol.yaw, sol.pitch, speed));
  }
}

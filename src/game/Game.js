import * as THREE from 'three';
import { World } from './world.js';
import { Character } from './character.js';
import { Snowballs, AimArc } from './projectiles.js';
import { Bot, DIFFICULTY } from './ai.js';
import { Controls } from './controls.js';
import { Hud } from './hud.js';
import { launchVelocity } from './ballistics.js';

const PLAYER_HP = 5;
const BOT_HP = 3;
const MAX_AMMO = 6;
const FOES = [
  { name: 'حمادة', team: '#ff3b5c', accent: '#22c55e' },
  { name: 'بندق', team: '#ff7a1a', accent: '#38bdf8' },
  { name: 'شوشو', team: '#c026d3', accent: '#ffd23f' },
];

const _v = new THREE.Vector3();
const _f = new THREE.Vector3();
const _t = new THREE.Vector3();
const _hand = new THREE.Vector3();

export class Game {
  constructor(container, opts = {}) {
    this.opts = opts;
    this.difficulty = opts.difficulty || 'normal';
    this.hi = (opts.quality || autoQuality()) === 'high';

    this.root = document.createElement('div');
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(this.root);

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: this.hi, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.hi ? 2 : 1.5));
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = this.hi;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.root.appendChild(r.domElement);

    this.hud = new Hud(this.root);
    this.controls = new Controls(this.root, this.hud);
    this.controls.onPause = () => this.togglePause();
    this.hud.pauseBtn.addEventListener('click', () => this.togglePause());
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);

    this.resize = () => {
      const w = this.root.clientWidth || 1;
      const hgt = this.root.clientHeight || 1;
      r.setSize(w, hgt, false);
      this.camera.aspect = w / hgt;
      // الموبايل بالطول: وسّع زاوية الرؤية شوية
      this.camera.fov = this.camera.aspect < 1 ? 72 : 60;
      this.camera.updateProjectionMatrix();
      if (this.scene) this.render();
    };
    this.ro = new ResizeObserver(this.resize);
    this.ro.observe(this.root);
    this.onVis = () => {
      if (document.hidden && this.state === 'play') this.pause(true);
    };
    document.addEventListener('visibilitychange', this.onVis);
    this.onLock = () => {
      // خرج من قفل الماوس (Esc) أثناء اللعب = وقفة
      if (!document.pointerLockElement && this.state === 'play' && this.controls.wasLocked) this.pause(true);
      this.controls.wasLocked = !!document.pointerLockElement;
    };
    document.addEventListener('pointerlockchange', this.onLock);

    this.setup();
    this.resize();
    this.showStart();
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  setup() {
    if (this.scene) this.teardownScene();
    this.scene = new THREE.Scene();
    this.world = new World(this.scene, { hi: this.hi });
    this.balls = new Snowballs(this.scene, this.world);
    this.arc = new AimArc(this.scene, this.world);

    this.player = new Character(this.scene, { team: '#2f8bff', accent: '#ffc83d', hp: PLAYER_HP, side: 0, name: 'إنت' });
    this.player.pos.set(0, 0, 10);
    this.player.yaw = 0;
    this.playerVel = new THREE.Vector3();
    this.aimPitch = 0.12;
    this.ammo = MAX_AMMO;
    this.refillT = 0;
    this.power = 0;
    this.charging = false;
    this.cooldown = 0;
    this.shake = 0;
    this.stats = { thrown: 0, hits: 0, taken: 0, time: 0 };
    this.clock = 0;
    this.lastBotThrow = -1;

    const cfg = DIFFICULTY[this.difficulty];
    this.bots = FOES.map((f, i) => {
      const c = new Character(this.scene, { team: f.team, accent: f.accent, hp: BOT_HP, side: 1, name: f.name });
      c.pos.set((i - 1) * 6, 0, -10);
      c.yaw = Math.PI;
      const b = new Bot(c, this.world, cfg);
      b.color = f.team;
      return b;
    });
    this.chars = [this.player, ...this.bots.map((b) => b.c)];

    this.balls.onHit = (target, ball) => this.onHit(target, ball);
    this.hud.setHearts(this.player.hp, PLAYER_HP);
    this.hud.setFoes(this.bots);
    this.hud.setAmmo(this.ammo, MAX_AMMO);
    this.hud.setPower(0);
    this.hud.makeTags(this.bots);
    this.controls.setCrouch(false);
    this.endT = -1;
    this.updateCamera(1);
  }

  // ---------------------------------------------------------------- الشاشات
  showStart() {
    this.state = 'menu';
    this.controls.enabled = false;
    const o = this.hud.overlay(`
      <div class="big">☃️</div>
      <h1>حرب التلج</h1>
      <p>إنت لوحدك قدام 3 من الشلة. إستخبى، اعمل كور، واضرب!</p>
      <div class="sb-how">
        <b>🕹️</b><span class="sb-touch-only">اسحب في نص الشاشة الشمال عشان تمشي، واسحب في اليمين عشان تلف وتصوّب.</span>
        <span class="sb-desk-only">WASD أو الأسهم للمشي، والماوس للتصويب.</span>
        <b>❄</b><span><span class="sb-touch-only">دوس مطوّل على "ارمي" واسحب صباعك تظبط القوس</span><span class="sb-desk-only">دوس كليك مطوّل تشد</span>، وسيب عشان ترمي. كل ما تشد أكتر الكورة تروح أبعد.</span>
        <b>🙇</b><span>اتوطّى ورا حيطة التلج عشان تستخبى وتعمل كور جديدة <span class="sb-desk-only">(C)</span>.</span>
      </div>
      <div class="sb-diff">
        <button data-d="easy">سهل</button><button data-d="normal">عادي</button><button data-d="hard">صعب</button>
      </div>
      <button class="sb-go">يلا بينا ❄️</button>
      ${this.opts.onExit ? '<button class="sb-ghost" data-exit>رجوع</button>' : ''}
    `);
    const mark = () => o.querySelectorAll('[data-d]').forEach((b) => b.classList.toggle('on', b.dataset.d === this.difficulty));
    mark();
    o.querySelectorAll('[data-d]').forEach((b) =>
      b.addEventListener('click', () => {
        this.difficulty = b.dataset.d;
        for (const bot of this.bots) bot.cfg = DIFFICULTY[this.difficulty];
        mark();
      }),
    );
    o.querySelector('.sb-go').addEventListener('click', () => this.start());
    o.querySelector('[data-exit]')?.addEventListener('click', () => this.opts.onExit?.());
  }

  start() {
    this.hud.closeOverlay();
    this.state = 'play';
    this.controls.enabled = true;
    this.hud.toast('يلا! ❄️', '#ffffff');
  }

  restart() {
    this.setup();
    this.start();
  }

  togglePause() {
    if (this.state === 'play') this.pause(true);
    else if (this.state === 'pause') this.pause(false);
  }
  pause(on) {
    if (on) {
      this.state = 'pause';
      this.controls.enabled = false;
      this.controls.reset();
      this.charging = false;
      this.player.charge = 0;
      const o = this.hud.overlay(`
        <h1>⏸ واقفين</h1>
        <button class="sb-go" data-resume>كمّل</button>
        <button class="sb-ghost" data-restart>من الأول</button>
        ${this.opts.onExit ? '<button class="sb-ghost" data-exit>خروج</button>' : ''}`);
      o.querySelector('[data-resume]').addEventListener('click', () => this.pause(false));
      o.querySelector('[data-restart]').addEventListener('click', () => this.restart());
      o.querySelector('[data-exit]')?.addEventListener('click', () => this.opts.onExit?.());
    } else {
      this.hud.closeOverlay();
      this.state = 'play';
      this.controls.enabled = true;
      this.last = performance.now();
    }
  }

  finish(won) {
    this.state = 'end';
    this.controls.enabled = false;
    this.controls.reset();
    this.arc.hide();
    const s = this.stats;
    const acc = s.thrown ? Math.round((s.hits / s.thrown) * 100) : 0;
    const result = { won, difficulty: this.difficulty, hits: s.hits, thrown: s.thrown, taken: s.taken, accuracy: acc, seconds: Math.round(s.time) };
    try {
      this.opts.onResult?.(result);
    } catch (e) {
      console.error(e);
    }
    const o = this.hud.overlay(`
      <div class="big">${won ? '🏆' : '🥶'}</div>
      <h1>${won ? 'كسبت!' : 'اتجمّدت!'}</h1>
      <p>${won ? 'وقّعت الشلة كلها في التلج 😎' : 'المرة الجاية استخبى أكتر 😅'}</p>
      <div class="sb-stats">
        <div><b>${s.hits}</b>إصابات</div><div><b>${acc}%</b>دقة</div><div><b>${Math.round(s.time)}ث</b>وقت</div>
      </div>
      <button class="sb-go" data-again>العب تاني</button>
      ${this.opts.onExit ? '<button class="sb-ghost" data-exit>خروج</button>' : ''}`);
    o.querySelector('[data-again]').addEventListener('click', () => this.restart());
    o.querySelector('[data-exit]')?.addEventListener('click', () => this.opts.onExit?.());
  }

  // ---------------------------------------------------------------- الإصابات
  onHit(target, ball) {
    target.hit(ball.vel);
    if (target === this.player) {
      this.stats.taken++;
      this.shake = 0.35;
      this.hud.hurtFlash();
      this.hud.setHearts(this.player.hp, PLAYER_HP);
      vibrate(60);
      if (!this.player.alive) {
        this.endT = 1.4;
        this.endWon = false;
      }
    } else {
      this.stats.hits++;
      const bot = this.bots.find((b) => b.c === target);
      bot?.flinch();
      vibrate(25);
      if (!target.alive) {
        this.hud.toast(`${target.name} وقع! 💥`);
        this.hud.setFoes(this.bots);
        if (this.bots.every((b) => !b.c.alive)) {
          this.endT = 1.4;
          this.endWon = true;
        }
      } else this.hud.toast(pickOne(['إصابة! 🎯', 'في الجون! ❄️', 'جامدة! 💪']));
    }
  }

  // ---------------------------------------------------------------- الفريم
  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.state === 'play' || this.state === 'end') this.update(dt);
    else if (this.state === 'menu') this.idle(dt);
    this.render();
  }

  idle(dt) {
    // الكاميرا بتلف حوالين الساحة ورا شاشة البداية
    this.menuT = (this.menuT || 0) + dt * 0.12;
    const a = this.menuT;
    this.camera.position.set(Math.sin(a) * 19, 9, Math.cos(a) * 19);
    this.camera.lookAt(0, 0.5, 0);
    for (const c of this.chars) c.update(dt);
  }

  update(dt) {
    const p = this.player;
    const C = this.controls;
    const look = C.poll();
    const playing = this.state === 'play' && p.alive;
    if (this.state === 'play') this.stats.time += dt;
    this.clock += dt;

    if (playing) {
      // تصويب
      p.yaw -= look.dx * 0.0062;
      this.aimPitch = THREE.MathUtils.clamp(this.aimPitch - look.dy * 0.0042, -0.3, 0.95);
      // مشي بالنسبة لاتجاه الكاميرا
      p.wantCrouch = C.crouch;
      const sp = p.wantCrouch ? 2.2 : 5.2;
      const s = Math.sin(p.yaw);
      const c = Math.cos(p.yaw);
      const mx = C.move.x;
      const my = C.move.y;
      _v.set(-s * my + c * mx, 0, -c * my - s * mx).multiplyScalar(sp);
      this.playerVel.lerp(_v, Math.min(1, dt * 12));
      _t.copy(p.pos);
      p.pos.addScaledVector(this.playerVel, dt);
      this.world.resolveCircle(p.pos, 0.4);
      p.moving = p.pos.distanceTo(_t) / dt / 5;

      // كور جديدة لما تتوطّى
      if (p.wantCrouch && this.ammo < MAX_AMMO) {
        this.refillT += dt;
        if (this.refillT > 0.55) {
          this.refillT = 0;
          this.ammo++;
        }
      } else this.refillT = 0;

      // الرمي: شد وسيب
      this.cooldown -= dt;
      if (C.throwHeld && this.ammo > 0 && this.cooldown <= 0) {
        if (!this.charging) {
          this.charging = true;
          this.power = 0.2;
        }
        this.power = Math.min(1, this.power + dt / 0.85);
        p.charge = this.power;
        p.wantCrouch = false; // لازم تقوم عشان ترمي
        const v = this.throwVel(_f);
        this.arc.show(p.handPos(_hand), v, dt);
      } else if (this.charging) {
        this.charging = false;
        this.arc.hide();
        if (this.ammo > 0) this.playerThrow();
        p.charge = 0;
        this.power = 0;
      } else this.arc.hide();

      this.hud.setPower(this.charging ? this.power : 0);
      this.hud.setAmmo(this.ammo, MAX_AMMO);
      p.canHold = this.ammo > 0;
      if (p.throwT < 0) p.holding = this.ammo > 0;
      this.hud.setHint(this.ammo === 0 ? (C.crouch ? 'بتعمل كور... ❄️' : 'خلصت الكور! اتوطّى 🙇') : '');
    } else {
      p.moving = 0;
      this.playerVel.set(0, 0, 0);
      this.arc.hide();
      this.hud.setHint('');
    }

    for (const b of this.bots) b.update(dt, p, this.bots, this);
    for (const c of this.chars) c.update(dt);
    this.balls.update(dt, this.chars);
    this.updateCamera(dt);
    this.updateTags();

    if (this.endT > 0 && this.state === 'play') {
      this.endT -= dt;
      if (this.endT <= 0) this.finish(this.endWon);
    }
  }

  throwVel(out) {
    const speed = 11 + 13 * this.power;
    return launchVelocity(this.player.yaw, this.aimPitch + 0.16, speed, out);
  }

  playerThrow() {
    const p = this.player;
    const v = this.throwVel(new THREE.Vector3());
    // جزء صغير من سرعة اللاعب نفسه
    v.addScaledVector(this.playerVel, 0.3);
    this.balls.throw(p, p.handPos(new THREE.Vector3()), v);
    p.startThrow();
    this.ammo--;
    this.cooldown = 0.28;
    this.stats.thrown++;
  }

  updateCamera(dt) {
    const p = this.player;
    const cam = this.camera;
    const tall = cam.aspect < 1; // موبايل بالطول: الكاميرا أعلى وباصة لتحت أكتر عشان السما متاكلش نص الشاشة
    const pitch = this.aimPitch * 0.55 - (tall ? 0.24 : 0.08);
    const yaw = p.yaw;
    _f.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const right = _v.set(Math.cos(yaw), 0, -Math.sin(yaw));
    // فوق الكتف اليمين
    _t.copy(p.pos).addScaledVector(right, 1.0);
    _t.y += p.height + 0.35;
    const dist = tall ? 5.4 : 3.9;
    const want = _hand.copy(_t).addScaledVector(_f, -dist);
    want.y = Math.max(0.6, want.y + (tall ? 0.7 : 0.4));
    if (dt >= 1) cam.position.copy(want);
    else cam.position.lerp(want, 1 - Math.exp(-dt * 18));
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const k = this.shake * 0.5;
      cam.position.x += (Math.random() - 0.5) * k;
      cam.position.y += (Math.random() - 0.5) * k;
    }
    cam.lookAt(_t.addScaledVector(_f, 10));
  }

  updateTags() {
    const w = this.root.clientWidth;
    const hh = this.root.clientHeight;
    this.bots.forEach((b, i) => {
      const c = b.c;
      _v.set(c.pos.x, c.pos.y + c.height + 0.35, c.pos.z).project(this.camera);
      const vis = c.alive && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1;
      const hidden = vis && this.world.segmentBlocked(this.camera.position, c.headPos(_t));
      this.hud.updateTag(i, ((_v.x + 1) / 2) * w, ((1 - _v.y) / 2) * hh, vis, c.hp, c.maxHp, hidden);
    });
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  teardownScene() {
    for (const c of this.chars) c.dispose();
    this.balls.dispose();
    this.arc.dispose();
    this.world.dispose();
    this.scene.clear();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.onVis);
    document.removeEventListener('pointerlockchange', this.onLock);
    this.controls.dispose();
    this.teardownScene();
    this.hud.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    this.root.remove();
  }
}

function autoQuality() {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  return cores <= 4 || mem <= 3 ? 'normal' : 'high';
}
function vibrate(ms) {
  try {
    navigator.vibrate?.(ms);
  } catch {}
}
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];

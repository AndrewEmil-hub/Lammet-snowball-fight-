/**
 * التحكم:
 * موبايل — الإيد الشمال: جويستيك بيظهر مكان ما تلمس في نص الشاشة الشمال.
 *          الإيد اليمين: اسحب في أي حتة عشان تلف وتصوّب. زرار الرمي: دوس واسحب (بيصوّب وانت شادد)، وسيب عشان ترمي.
 * كمبيوتر — WASD/الأسهم للمشي، الماوس للتصويب (بعد أول كليك)، كليك شمال مطوّل = رمي، C أو Shift = اتوطّى.
 */
export class Controls {
  constructor(root, ui) {
    this.root = root;
    this.ui = ui; // { throwBtn, crouchBtn, stick, knob, pauseBtn }
    this.move = { x: 0, y: 0 };
    this.look = { dx: 0, dy: 0 };
    this.throwHeld = false;
    this.crouch = false;
    this.keys = new Set();
    this.stickId = null;
    this.lookId = null;
    this.stickO = { x: 0, y: 0 };
    this.stickV = { x: 0, y: 0 };
    this.lastLook = { x: 0, y: 0 };
    this.locked = false;
    this.enabled = false;
    this.onPause = null;
    this.onCrouchChange = null;

    this.handlers = [];
    const on = (el, ev, fn, opt) => {
      el.addEventListener(ev, fn, opt);
      this.handlers.push([el, ev, fn, opt]);
    };
    on(root, 'pointerdown', (e) => this.down(e));
    on(window, 'pointermove', (e) => this.moveEv(e), { passive: false });
    on(window, 'pointerup', (e) => this.up(e));
    on(window, 'pointercancel', (e) => this.up(e));
    on(root, 'contextmenu', (e) => e.preventDefault());
    on(window, 'keydown', (e) => this.key(e, true));
    on(window, 'keyup', (e) => this.key(e, false));
    on(document, 'pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.root;
      if (!this.locked) this.throwHeld = false;
    });
    on(document, 'mousemove', (e) => {
      if (this.locked && this.enabled) {
        this.look.dx += e.movementX * 0.45;
        this.look.dy += e.movementY * 0.45;
      }
    });
    on(document, 'mousedown', (e) => {
      if (this.locked && this.enabled && e.button === 0) this.throwHeld = true;
    });
    on(document, 'mouseup', (e) => {
      if (this.locked && e.button === 0) this.throwHeld = false;
    });
  }

  setCrouch(v) {
    this.crouch = v;
    this.ui.crouchBtn.classList.toggle('on', v);
    this.onCrouchChange?.(v);
  }

  down(e) {
    if (!this.enabled) return;
    const t = e.target;
    if (t.closest('.sb-pause')) return;
    if (t.closest('.sb-overlay')) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') {
      // ماوس: اقفل المؤشر عشان التصويب يبقى زي ألعاب الكمبيوتر
      if (!this.locked && this.root.requestPointerLock && !t.closest('.sb-btn')) {
        try {
          const r = this.root.requestPointerLock();
          r?.catch?.(() => {});
        } catch {}
        return;
      }
      if (this.locked) return;
    }
    if (t.closest('.sb-crouch')) {
      this.setCrouch(!this.crouch);
      return;
    }
    if (t.closest('.sb-throw')) {
      this.throwHeld = true;
      this.throwId = e.pointerId;
      if (this.lookId === null) {
        this.lookId = e.pointerId;
        this.lastLook = { x: e.clientX, y: e.clientY };
      }
      this.ui.throwBtn.classList.add('held');
      return;
    }
    const r = this.root.getBoundingClientRect();
    const x = e.clientX - r.left;
    if (x < r.width * 0.45 && this.stickId === null) {
      this.stickId = e.pointerId;
      this.stickO = { x: e.clientX, y: e.clientY };
      this.stickV = { x: 0, y: 0 };
      const s = this.ui.stick;
      s.style.left = `${x}px`;
      s.style.top = `${e.clientY - r.top}px`;
      s.classList.add('on');
      this.ui.knob.style.transform = 'translate(-50%,-50%)';
    } else if (this.lookId === null) {
      this.lookId = e.pointerId;
      this.lastLook = { x: e.clientX, y: e.clientY };
    }
  }

  moveEv(e) {
    if (e.pointerId === this.stickId) {
      e.preventDefault();
      const R = 52;
      let dx = e.clientX - this.stickO.x;
      let dy = e.clientY - this.stickO.y;
      const d = Math.hypot(dx, dy);
      if (d > R) {
        dx *= R / d;
        dy *= R / d;
      }
      this.stickV = { x: dx / R, y: -dy / R };
      this.ui.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    }
    if (e.pointerId === this.lookId) {
      e.preventDefault();
      this.look.dx += e.clientX - this.lastLook.x;
      this.look.dy += e.clientY - this.lastLook.y;
      this.lastLook = { x: e.clientX, y: e.clientY };
    }
  }

  up(e) {
    if (e.pointerId === this.stickId) {
      this.stickId = null;
      this.stickV = { x: 0, y: 0 };
      this.ui.stick.classList.remove('on');
    }
    if (e.pointerId === this.lookId) this.lookId = null;
    if (e.pointerId === this.throwId) {
      this.throwId = null;
      this.throwHeld = false;
      this.ui.throwBtn.classList.remove('held');
    }
  }

  key(e, down) {
    const k = e.code;
    if (down && (k === 'Escape' || k === 'KeyP')) {
      this.onPause?.();
      return;
    }
    if (!this.enabled) return;
    if (down && (k === 'KeyC' || k === 'ShiftLeft' || k === 'ControlLeft')) {
      if (!e.repeat) this.setCrouch(!this.crouch);
      return;
    }
    if (k === 'Space') {
      e.preventDefault();
      this.throwHeld = down;
      return;
    }
    if (down) this.keys.add(k);
    else this.keys.delete(k);
  }

  /** بيقرا الحركة في الفريم ده */
  poll() {
    const K = this.keys;
    let x = this.stickV.x;
    let y = this.stickV.y;
    if (K.has('KeyA') || K.has('ArrowLeft')) x -= 1;
    if (K.has('KeyD') || K.has('ArrowRight')) x += 1;
    if (K.has('KeyW') || K.has('ArrowUp')) y += 1;
    if (K.has('KeyS') || K.has('ArrowDown')) y -= 1;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    this.move.x = x;
    this.move.y = y;
    const look = { ...this.look };
    this.look.dx = this.look.dy = 0;
    return look;
  }

  reset() {
    this.stickId = this.lookId = this.throwId = null;
    this.stickV = { x: 0, y: 0 };
    this.throwHeld = false;
    this.keys.clear();
    this.ui.stick.classList.remove('on');
    this.ui.throwBtn.classList.remove('held');
    if (this.locked) document.exitPointerLock?.();
  }

  dispose() {
    this.reset();
    for (const [el, ev, fn, opt] of this.handlers) el.removeEventListener(ev, fn, opt);
  }
}

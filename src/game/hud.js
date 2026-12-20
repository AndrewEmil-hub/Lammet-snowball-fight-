/** واجهة اللعبة (HTML فوق الـ 3D) بنفس شكل لمة الشلة: خط Cairo، زراير دهبي، وكروت بنفسجي شفاف */
const CSS = `
.sb-root{position:absolute;inset:0;overflow:hidden;font-family:'Cairo Variable','Cairo',system-ui,sans-serif;color:#f7f4ff;
  user-select:none;-webkit-user-select:none;touch-action:none;-webkit-tap-highlight-color:transparent;direction:rtl;background:#120c2b}
.sb-root canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.sb-ui{position:absolute;inset:0;pointer-events:none}
.sb-ui>*{pointer-events:auto}
.sb-top{position:absolute;top:calc(env(safe-area-inset-top,0px) + 10px);left:12px;right:12px;display:flex;align-items:center;gap:10px;pointer-events:none}
.sb-top>*{pointer-events:auto}
.sb-chip{display:inline-flex;align-items:center;gap:4px;padding:4px 12px;border-radius:999px;background:rgba(18,12,43,.55);
  border:1px solid rgba(255,255,255,.18);font-weight:800;font-size:16px;backdrop-filter:blur(4px)}
.sb-hearts span{font-size:18px;transition:transform .2s,opacity .2s}
.sb-hearts span.off{opacity:.25;filter:grayscale(1);transform:scale(.8)}
.sb-foes{margin-inline-start:auto;display:flex;gap:6px}
.sb-foe{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:15px;font-weight:900;border:2px solid #1b1226;
  box-shadow:0 3px 0 rgba(0,0,0,.35)}
.sb-foe.down{filter:grayscale(1) brightness(.6)}
.sb-pause{width:44px;height:44px;border-radius:12px;background:rgba(18,12,43,.55);border:1px solid rgba(255,255,255,.18);
  font-size:20px;color:#fff;display:grid;place-items:center;cursor:pointer}
.sb-btn{position:absolute;border-radius:50%;display:grid;place-items:center;font-weight:900;cursor:pointer;
  border:3px solid #1b1226;box-shadow:0 6px 0 rgba(0,0,0,.35);transition:transform .08s}
.sb-throw{right:calc(env(safe-area-inset-right,0px) + 22px);bottom:calc(env(safe-area-inset-bottom,0px) + 34px);width:96px;height:96px;
  background:radial-gradient(circle at 50% 35%,#ffe27a,#ffc83d 45%,#ff9f1c);color:#2a1600;font-size:15px;
  --p:0;}
.sb-throw::before{content:'';position:absolute;inset:-9px;border-radius:50%;
  background:conic-gradient(#ff3b5c calc(var(--p)*1turn),rgba(255,255,255,.18) 0);-webkit-mask:radial-gradient(circle,transparent 58%,#000 60%);mask:radial-gradient(circle,transparent 58%,#000 60%)}
.sb-throw.held{transform:scale(.94) translateY(3px);box-shadow:0 3px 0 rgba(0,0,0,.35)}
.sb-throw.empty{filter:grayscale(.85) brightness(.85)}
.sb-throw b{font-size:30px;line-height:1}
.sb-crouch{right:calc(env(safe-area-inset-right,0px) + 132px);bottom:calc(env(safe-area-inset-bottom,0px) + 30px);width:66px;height:66px;
  background:rgba(255,255,255,.9);color:#1b1226;font-size:12px;line-height:1.1;text-align:center}
.sb-crouch.on{background:#38bdf8;transform:translateY(3px);box-shadow:0 3px 0 rgba(0,0,0,.35)}
.sb-crouch b{display:block;font-size:22px}
.sb-ammo{position:absolute;right:calc(env(safe-area-inset-right,0px) + 22px);bottom:calc(env(safe-area-inset-bottom,0px) + 146px);
  width:96px;display:flex;flex-wrap:wrap;justify-content:center;gap:4px;pointer-events:none}
.sb-ammo i{width:14px;height:14px;border-radius:50%;background:#fff;border:2px solid #1b1226;transition:opacity .15s,transform .15s}
.sb-ammo i.off{opacity:.22;transform:scale(.7)}
.sb-stick{position:absolute;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;background:rgba(255,255,255,.14);
  border:2px solid rgba(255,255,255,.35);opacity:0;transition:opacity .12s;pointer-events:none}
.sb-stick.on{opacity:1}
.sb-knob{position:absolute;left:50%;top:50%;width:54px;height:54px;border-radius:50%;background:rgba(255,255,255,.85);
  border:3px solid #1b1226;transform:translate(-50%,-50%)}
.sb-hint{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 150px);transform:translateX(-50%);padding:6px 16px;border-radius:999px;
  background:rgba(18,12,43,.7);font-weight:800;font-size:15px;white-space:nowrap;opacity:0;transition:opacity .25s;pointer-events:none}
.sb-hint.on{opacity:1}
.sb-toast{position:absolute;left:50%;top:22%;transform:translate(-50%,-50%) scale(.6);font-size:34px;font-weight:900;color:#ffc83d;
  -webkit-text-stroke:2px #1b1226;paint-order:stroke fill;text-shadow:0 4px 0 #1b1226;opacity:0;pointer-events:none;white-space:nowrap}
.sb-toast.on{animation:sbPop .9s ease-out forwards}
@keyframes sbPop{0%{opacity:0;transform:translate(-50%,-50%) scale(.5)}15%{opacity:1;transform:translate(-50%,-50%) scale(1.15)}
  30%{transform:translate(-50%,-50%) scale(1)}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-80%) scale(1)}}
.sb-hurt{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(239,68,68,.55));transition:opacity .35s}
.sb-hurt.on{opacity:1;transition:none}
.sb-tag{position:absolute;left:0;top:0;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;gap:2px;pointer-events:none;
  font-size:12px;font-weight:800;text-shadow:0 1px 2px #000;will-change:transform}
.sb-tag .pips{display:flex;gap:3px}
.sb-tag .pips i{width:9px;height:9px;border-radius:50%;background:#22c55e;border:1.5px solid #1b1226}
.sb-tag .pips i.off{background:#3b3355}
.sb-overlay{position:absolute;inset:0;display:grid;place-items:center;background:rgba(18,12,43,.62);backdrop-filter:blur(3px);z-index:5;padding:16px}
.sb-card{width:min(420px,100%);max-height:100%;overflow:auto;background:linear-gradient(180deg,#2a1f5c,#1c1442);border:1px solid rgba(255,255,255,.13);
  border-radius:20px;padding:20px;box-shadow:0 10px 30px rgba(0,0,0,.45);text-align:center}
.sb-card h1{margin:0 0 4px;font-size:30px;font-weight:900}
.sb-card p{margin:6px 0;color:#d6cff5;font-size:15px;line-height:1.6}
.sb-card .big{font-size:56px;line-height:1.1}
.sb-how{display:grid;grid-template-columns:auto 1fr;gap:6px 10px;text-align:right;margin:12px 0;font-size:14px;color:#d6cff5}
.sb-how b{font-size:20px;text-align:center}
.sb-diff{display:flex;gap:8px;justify-content:center;margin:12px 0}
.sb-diff button{flex:1;min-height:42px;border-radius:14px;background:rgba(255,255,255,.11);border:1px solid rgba(255,255,255,.13);color:#f7f4ff;
  font:inherit;font-weight:800;cursor:pointer}
.sb-diff button.on{background:#7c5cff;border-color:#a78bfa}
.sb-go{display:flex;align-items:center;justify-content:center;width:100%;min-height:60px;margin-top:10px;border:none;border-radius:20px;cursor:pointer;
  font:inherit;font-size:21px;font-weight:900;color:#2a1600;background:linear-gradient(180deg,#ffc83d,#ff9f1c);box-shadow:0 6px 0 #b86a00,0 10px 24px rgba(255,170,30,.35)}
.sb-go:active{transform:translateY(4px);box-shadow:0 2px 0 #b86a00}
.sb-ghost{display:flex;align-items:center;justify-content:center;width:100%;min-height:50px;margin-top:10px;border-radius:14px;cursor:pointer;
  font:inherit;font-size:17px;font-weight:800;color:#f7f4ff;background:transparent;border:1px solid rgba(255,255,255,.18)}
.sb-stats{display:flex;justify-content:center;gap:10px;margin:10px 0}
.sb-stats div{flex:1;background:rgba(255,255,255,.07);border-radius:14px;padding:8px 4px}
.sb-stats b{display:block;font-size:24px;color:#ffc83d}
@media (min-aspect-ratio:4/3){.sb-card{width:min(640px,100%)}}
@media (max-height:500px){.sb-card{padding:12px 16px}.sb-card .big{font-size:34px}.sb-card h1{font-size:22px}.sb-card p{font-size:13px;margin:2px 0}
  .sb-how{font-size:12.5px;gap:3px 8px;margin:6px 0}.sb-how b{font-size:16px}.sb-diff{margin:6px 0}.sb-diff button{min-height:36px}
  .sb-go{min-height:48px;font-size:18px;margin-top:6px}.sb-ghost{min-height:40px;margin-top:6px}.sb-stats{margin:6px 0}}
@media (hover:hover) and (pointer:fine){.sb-touch-only{display:none}}
@media (hover:none),(pointer:coarse){.sb-desk-only{display:none}}
`;

let styleRefs = 0;
let styleEl = null;
function addStyle() {
  if (styleRefs++ === 0) {
    styleEl = document.createElement('style');
    styleEl.dataset.pack = 'snowball';
    styleEl.textContent = CSS;
    document.head.appendChild(styleEl);
  }
}
function removeStyle() {
  if (--styleRefs === 0) styleEl?.remove();
}

const h = (tag, cls, html = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};

export class Hud {
  constructor(root) {
    addStyle();
    this.root = root;
    root.classList.add('sb-root');
    const ui = (this.ui = h('div', 'sb-ui'));
    const top = h('div', 'sb-top');
    this.pauseBtn = h('button', 'sb-pause', '⏸');
    this.hearts = h('div', 'sb-chip sb-hearts');
    this.foes = h('div', 'sb-foes');
    top.append(this.hearts, this.foes, this.pauseBtn);
    this.stick = h('div', 'sb-stick');
    this.knob = h('div', 'sb-knob');
    this.stick.append(this.knob);
    this.throwBtn = h('div', 'sb-btn sb-throw', '<div><b>❄</b>ارمي</div>');
    this.crouchBtn = h('div', 'sb-btn sb-crouch', '<div><b>🙇</b>اتوطّى</div>');
    this.ammo = h('div', 'sb-ammo');
    this.hint = h('div', 'sb-hint');
    this.toastEl = h('div', 'sb-toast');
    this.hurt = h('div', 'sb-hurt');
    this.tags = h('div', '');
    ui.append(this.hurt, this.tags, top, this.stick, this.ammo, this.crouchBtn, this.throwBtn, this.hint, this.toastEl);
    root.append(ui);
    this.tagEls = [];
  }

  setHearts(hp, max) {
    this.hearts.innerHTML = Array.from({ length: max }, (_, i) => `<span class="${i < hp ? '' : 'off'}">❤️</span>`).join('');
  }
  setFoes(bots) {
    this.foes.innerHTML = '';
    for (const b of bots) {
      const e = h('div', 'sb-foe' + (b.c.alive ? '' : ' down'), b.c.alive ? b.c.name[0] : '✕');
      e.style.background = b.c.alive ? b.color : '#555';
      this.foes.append(e);
    }
  }
  setAmmo(n, max) {
    if (this._ammo === n) return;
    this._ammo = n;
    this.ammo.innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < n ? '' : 'off'}"></i>`).join('');
    this.throwBtn.classList.toggle('empty', n === 0);
  }
  setPower(p) {
    this.throwBtn.style.setProperty('--p', p.toFixed(3));
  }
  setHint(text) {
    if (this._hint === text) return;
    this._hint = text;
    if (text) this.hint.textContent = text;
    this.hint.classList.toggle('on', !!text);
  }
  toast(text, color = '#ffc83d') {
    const t = this.toastEl;
    t.textContent = text;
    t.style.color = color;
    t.classList.remove('on');
    void t.offsetWidth;
    t.classList.add('on');
  }
  hurtFlash() {
    this.hurt.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => this.hurt.classList.remove('on')));
  }

  /** اسم وطاقة فوق راس كل خصم */
  makeTags(bots) {
    this.tags.innerHTML = '';
    this.tagEls = bots.map((b) => {
      const e = h('div', 'sb-tag', `<span>${b.c.name}</span><div class="pips"></div>`);
      this.tags.append(e);
      return e;
    });
  }
  updateTag(i, x, y, visible, hp, max, hidden = false) {
    const e = this.tagEls[i];
    if (!e) return;
    e.style.display = visible ? '' : 'none';
    if (!visible) return;
    e.style.opacity = hidden ? '0.4' : '1';
    e.style.transform = `translate(${x}px, ${y}px) translate(-50%,-100%)`;
    const key = hp + '/' + max;
    if (e._k !== key) {
      e._k = key;
      e.querySelector('.pips').innerHTML = Array.from({ length: max }, (_, k) => `<i class="${k < hp ? '' : 'off'}"></i>`).join('');
    }
  }

  overlay(html) {
    this.closeOverlay();
    const o = (this.ov = h('div', 'sb-overlay', `<div class="sb-card">${html}</div>`));
    this.root.append(o);
    return o;
  }
  closeOverlay() {
    this.ov?.remove();
    this.ov = null;
  }

  dispose() {
    this.closeOverlay();
    this.ui.remove();
    this.root.classList.remove('sb-root');
    removeStyle();
  }
}

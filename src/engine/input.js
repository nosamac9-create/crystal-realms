// Keyboard + mouse + touch input for the third-person controller.
export class Input {
  constructor(el) {
    this.el = el;
    this.keys = new Set();
    this.look = { dx: 0, dy: 0 };
    this.zoom = 0;
    this.joy = { x: 0, y: 0, active: false };
    this.jumpQueued = false;
    this.enabled = true;
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    const kd = (e) => {
      if (!this.enabled || e.target.closest?.('input,textarea,select,[contenteditable]')) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === ' ') { this.jumpQueued = true; e.preventDefault(); }
    };
    const ku = (e) => this.keys.delete(e.key.toLowerCase());
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    addEventListener('blur', () => this.keys.clear());
    // mouse/touch look on the canvas
    const ptrs = new Map();
    el.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      this.look.dx += e.clientX - p.x; this.look.dy += e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
    });
    const up = (e) => {
      const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
      if (p && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 6 && performance.now() - p.t < 300) this.onTap?.(e);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  }
  // movement intent: x = strafe, y = forward
  axis() {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.has('w') || k.has('arrowup')) y += 1;
    if (k.has('s') || k.has('arrowdown')) y -= 1;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    if (this.joy.active) { x = this.joy.x; y = this.joy.y; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y, run: k.has('shift') || (this.joy.active && Math.hypot(this.joy.x, this.joy.y) > 0.85) };
  }
  consumeLook() { const d = { ...this.look }; this.look.dx = this.look.dy = 0; return d; }
  consumeJump() { const j = this.jumpQueued; this.jumpQueued = false; return j; }
  consumeZoom() { const z = this.zoom; this.zoom = 0; return z; }
}

// On-screen joystick for tablets (left thumb). Writes into input.joy.
export function mountJoystick(input, host) {
  const base = document.createElement('div');
  base.className = 'joy';
  base.innerHTML = '<div class="joy-knob"></div>';
  host.appendChild(base);
  const knob = base.firstChild;
  let id = null, cx = 0, cy = 0;
  const R = 52;
  base.addEventListener('pointerdown', (e) => {
    id = e.pointerId; base.setPointerCapture(id);
    const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    move(e); e.stopPropagation();
  });
  const move = (e) => {
    if (e.pointerId !== id) return;
    let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy);
    if (l > R) { dx = (dx / l) * R; dy = (dy / l) * R; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    input.joy = { x: dx / R, y: -dy / R, active: true };
  };
  base.addEventListener('pointermove', move);
  const end = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; input.joy = { x: 0, y: 0, active: false }; };
  base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
  return base;
}

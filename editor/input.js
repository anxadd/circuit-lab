// Turns mouse, pen and touch into actions on the sheet. No tools or modes:
//   drag from a pin or a wire   draw a wire
//   drag a part                 move it
//   drag empty paper            pan; two fingers or the wheel zoom
//   tap                         select, or place the chosen part
import { UNIT as U, pinDefs, pinsOf, boxOf, walk, key } from './geometry.js';

export function attachInput(svg, app) {
  const pointers = new Map();
  let act = null, pinch = null;
  const local = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const toSheet = ([x, y]) => [app.view.x + x / app.view.k, app.view.y + y / app.view.k];
  const grid = (p) => p.map((v) => Math.round(v / U));

  function hit(e) {
    const [x, y] = toSheet(local(e)), touch = e.pointerType !== 'mouse', k = app.view.k;
    const reach = (touch ? 20 : 9) / k, near = [], doc = app.doc;
    const look = (q, extra) => { const d = Math.hypot(q[0] * U - x, q[1] * U - y); if (d < reach) near.push({ d, at: q, ...extra }); };
    for (const p of doc.parts) for (const q of pinsOf(p, app.library[p.type])) look(q);
    for (const w of doc.wires) { look(w[0]); look(w[w.length - 1]); }
    const pin = near.sort((a, b) => a.d - b.d)[0];
    let part = null;
    for (const p of doc.parts) {
      const [a, b, c, d] = boxOf(p, app.library[p.type]).map((v) => v * U), m = touch ? 8 / k : 2;
      if (x > a - m && x < c + m && y > b - m && y < d + m) part = p;
    }
    // The middle of a part always grabs the part, even with a pin close by.
    if (part && pin) {
      const def = app.library[part.type], [a, b, c, d] = boxOf(part, def), mx = ((a + c) / 2) * U, my = ((b + d) / 2) * U;
      if (pinDefs(def, part.params).length > 1 && Math.hypot(mx - x, my - y) < pin.d + 6) return { part };
    }
    if (pin) return { pin: pin.at, part };
    if (part) return { part };
    let best = null;
    doc.wires.forEach((w, i) => {
      for (let j = 1; j < w.length; j++) {
        const [p, q] = [w[j - 1], w[j]], cx = Math.max(Math.min(p[0], q[0]) * U, Math.min(Math.max(p[0], q[0]) * U, x)), cy = Math.max(Math.min(p[1], q[1]) * U, Math.min(Math.max(p[1], q[1]) * U, y));
        const d = Math.hypot(cx - x, cy - y);
        if (d < (touch ? 16 : 7) / k && d < (best?.d ?? Infinity)) best = { d, wire: i, at: grid([cx, cy]) };
      }
    });
    return best ? { wire: best.wire, at: best.at } : {};
  }

  // Where a wire being drawn would land: a nearby pin, a wire end, a wire, or the grid.
  function landing(e, from) {
    const p = toSheet(local(e)), g = grid(p), reach = (e.pointerType !== 'mouse' ? 24 : 14) / app.view.k;
    let best = { d: reach, at: g, joins: false };
    const look = (q, bias) => { const d = Math.hypot(q[0] * U - p[0], q[1] * U - p[1]) + bias; if (d < best.d && key(...q) !== key(...from)) best = { d, at: q, joins: true }; };
    for (const part of app.doc.parts) for (const q of pinsOf(part, app.library[part.type])) look(q, 0);
    for (const w of app.doc.wires) { look(w[0], 0); look(w[w.length - 1], 0); for (const q of walk(w)) look(q, 4); }
    return best;
  }

  svg.addEventListener('pointerdown', (e) => {
    if (e.button > 1) return;
    svg.focus({ preventScroll: true });
    try { svg.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    pointers.set(e.pointerId, local(e));
    if (pointers.size === 2) {
      app.cancelDrag(); act = null;
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mid: toSheet([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), k: app.view.k };
      return;
    }
    if (pointers.size > 2) return;
    const h = e.button === 1 ? {} : hit(e);
    act = { h, start: local(e), startSheet: toSheet(local(e)), view: { ...app.view }, moved: false };
    if (app.wireFrom) act.finish = true;
  });

  svg.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) {
      if (app.armed) app.showGhost(grid(toSheet(local(e))));
      else if (app.wireFrom) app.previewWire(app.wireFrom, landing(e, app.wireFrom));
      else if (e.pointerType === 'mouse') { const h = hit(e); svg.style.cursor = h.pin ? 'crosshair' : h.part ? 'move' : h.wire != null ? 'pointer' : 'default'; app.showTarget(h.pin || null); }
      return;
    }
    pointers.set(e.pointerId, local(e));
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const k = app.clampZoom((pinch.k * Math.hypot(a[0] - b[0], a[1] - b[1])) / pinch.d);
      app.setView({ k, x: pinch.mid[0] - m[0] / k, y: pinch.mid[1] - m[1] / k });
      return;
    }
    if (!act) return;
    const p = local(e), dx = p[0] - act.start[0], dy = p[1] - act.start[1];
    if (!act.moved && Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 4 : 9)) return;
    act.moved = true;
    if (app.armed) return app.showGhost(grid(toSheet(p)));
    if (act.finish) return app.previewWire(app.wireFrom, landing(e, app.wireFrom));
    const from = act.h.pin || (act.h.wire != null ? act.h.at : null);
    if (from) { act.from = from; return app.previewWire(from, landing(e, from)); }
    if (act.h.part) {
      const s = toSheet(p), o = act.h.part;
      return app.previewMove(o.id, o.x + Math.round((s[0] - act.startSheet[0]) / U), o.y + Math.round((s[1] - act.startSheet[1]) / U));
    }
    app.setView({ k: act.view.k, x: act.view.x - dx / act.view.k, y: act.view.y - dy / act.view.k });
  });

  const up = (e) => {
    const was = act;
    pointers.delete(e.pointerId);
    if (pinch) { if (!pointers.size) pinch = null; act = null; return; }
    act = null;
    if (!was) return;
    if (e.type === 'pointercancel') return app.cancelDrag();
    if (app.armed) return app.place(grid(toSheet(local(e))), e.shiftKey);
    if (was.finish) return app.finishWire(app.wireFrom, landing(e, app.wireFrom), true);
    if (was.moved) {
      if (was.from) return app.finishWire(was.from, landing(e, was.from), false);
      if (was.h.part) return app.finishMove();
      return;
    }
    if (was.h.pin && !(was.h.part && pinDefs(app.library[was.h.part.type], was.h.part.params).length === 1)) return app.startWire(was.h.pin);
    if (was.h.part) return app.select({ part: was.h.part.id });
    if (was.h.wire != null) return app.select({ wire: was.h.wire });
    app.select(null);
  };
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  svg.addEventListener('pointerleave', () => { if (!pointers.size) { app.showGhost(null); app.showTarget(null); } });
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = local(e), s = toSheet(p), k = app.clampZoom(app.view.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : e.deltaMode ? 0.05 : 0.0015)));
    app.setView({ k, x: s[0] - p[0] / k, y: s[1] - p[1] / k });
  }, { passive: false });
}

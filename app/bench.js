// The workbench: the assembly you are working on, with its separate parts floating around it. Click a part to change it.
import * as T from './vendor/three.module.js';
import { MODULES, GRADES, PARTS, slotsIn, slotName, missing } from './sim/parts.js';
import { usual } from './sim/kart.js';
import { partModel, freeModel } from './partmesh.js';
import { buildEngine, buildKart, freeKart, colours } from './kartmesh.js';
import { KITS, Batch, mtx } from './kit.js';
const SOLO = { turbo: ['turbo', 1], cooler: ['intercooler', [1, .6, .3]], radiator: ['radiator', [1, 1, .3]], motor: ['motor', 1], battery: ['battery', 1], gearbox: ['gearbox', 1] };
export function makeBench(scene, el, pick) {
  const root = new T.Group(); root.visible = false; scene.add(root); const cloth = new T.Mesh(new T.PlaneGeometry(40, 20), new T.MeshBasicMaterial({ color: '#262b63', toneMapped: false })); cloth.position.set(0, 2, -2.2); root.add(cloth);
  { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), q = g.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#55577c'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); cloth.material.map = new T.CanvasTexture(c); cloth.scale.set(.32, .32, 1); const back = new T.Mesh(cloth.geometry, new T.MeshBasicMaterial({ color: '#0d0f28' })); back.position.set(0, 2, -2.3); root.add(back); }
   let items = [], core = null, coreKey = '', now = {}, spot = [0, 0, 1, 1];
  const fit = (g, size) => { const b = new T.Box3().setFromObject(g), c = b.getCenter(new T.Vector3()), r = b.getSize(new T.Vector3()).length() / 1.5, o = new T.Group(); g.position.sub(c); o.add(g); o.scale.setScalar(size / r); const w = new T.Group(); w.add(o); w.rotation.x = .3; w.userData.spin = o; return w; };
  function centre(b, spec, m) { // what the parts make once they are joined
    if (['engine', 'intake', 'exhaust'].includes(m)) return b.parts.block && spec.design.kind !== 'electric' ? fit(buildEngine(spec.design, false, colours(spec.design), missing(b, 'engine').length > 0), 1) : null;
    if (SOLO[m]) return missing(b, m).length || !slotsIn(b, m).some(s => b.parts[s]) ? null : fit(new Batch(KITS.kart).part(SOLO[m][0], mtx([0, 0, 0], SOLO[m][1])).build(colours(spec.design)), 1);
    const k = buildKart(spec, { driver: false, lite: true }), g = fit(k, 1.25); g.userData.kart = k; return g;
  }
  const drop = g => { if (g.userData.kart) freeKart(g.userData.kart); freeModel(g); };
  return {
    show(on) { root.visible = on; el.hidden = !on; },
    set(b, spec, m, slot) {
      const slots = slotsIn(b, m), old = new Map(items.map(i => [i.slot, i])); now = { m, slot }; items = slots.map(s => { const p = b.parts[s], key = p ? p.id + p.t : 'none'; let i = old.get(s); if (i?.key === key) { old.delete(s); return i; } const g = partModel(p || usual(s), 1, !p); root.add(g); return { slot: s, key, g, p, pop: i && p ? 1 : 0, phase: Math.random() * 6 }; }); for (const i of old.values()) drop(i.g);
      const ck = m + JSON.stringify([b.parts, b.paint, b.trim, b.rims, b.block2, b.pos]); if (ck !== coreKey) { coreKey = ck; if (core) drop(core); core = centre(b, spec, m); if (core) root.add(core); }
      el.innerHTML = items.map(i => `<button data-slot="${i.slot}" class="${i.slot === slot ? 'on' : ''} ${i.p ? '' : 'gap'}" style="--g:${i.p ? GRADES[i.p.t].colour : 'transparent'}">${slotName(i.slot).replace(', ', ' ')}</button>`).join(''); this.place(...spot);
    },
    place(l, t, w, h) { // the free part of the screen, in pixels
      spot = [l, t, w, h]; const n = items.length; this.size = Math.min(w * .25, h * .2, n > 6 ? 90 : 128); const rx = w / 2 - Math.min(n > 6 ? 72 : this.size * .72, w * .2), ry = h / 2 - Math.min(82, h * .15);
      items.forEach((i, k) => { const a = -Math.PI / 2 + k / n * Math.PI * 2; i.x = l + w / 2 + Math.cos(a) * rx; i.y = t + h / 2 + Math.sin(a) * ry - 10; const b = el.children[k]; if (b) { b.style.left = i.x + 'px'; b.style.top = i.y + this.size * .5 + 'px'; } });
    },
    frame(cam, dt, clock) { // everything floats on a flat sheet facing the camera, so pixels turn straight into metres
      const d = 5, H = innerHeight, k = 2 * d * Math.tan(cam.fov * Math.PI / 360) / H, y0 = 2, at = (g, x, y, z) => g.position.set((x - innerWidth / 2) * k, y0 - (y - H / 2) * k, z); cam.clearViewOffset(); cam.position.set(0, y0, d); cam.lookAt(0, y0, 0); cam.updateProjectionMatrix();
      for (const i of items) { i.pop = Math.max(0, i.pop - dt * 3); const on = i.slot === now.slot; at(i.g, i.x, i.y + Math.sin(clock * 1.3 + i.phase) * 3, on ? .5 : 0); i.s = (i.s || .3) + ((on ? 1.18 : now.slot ? .88 : 1) - (i.s || .3)) * Math.min(1, dt * 9); i.g.scale.setScalar(this.size * k * i.s * (1 + i.pop * i.pop * .7)); i.g.userData.spin.rotation.y = Math.sin(clock * .5 + i.phase) * .5 + i.pop * 4; }
      if (core) { const [l, t, w, h] = spot; at(core, l + w / 2, t + h / 2 - 10, -.4); core.scale.setScalar(Math.min(w * .42, h * .36) * k); core.userData.spin.rotation.y = clock * .35 + .6; }
    },
    hit(x, y) { let best = null, bd = this.size * .6; for (const i of items) { const d = Math.hypot(i.x - x, i.y - y); if (d < bd) { bd = d; best = i.slot; } } if (best && root.visible) pick(best); },
  };
}

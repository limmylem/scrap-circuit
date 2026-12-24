// Pictures and models of single parts, coloured by grade.
import * as T from './vendor/three.module.js';
import { KITS, Batch, mtx } from './kit.js';
import { GRADES, PARTS } from './sim/parts.js';
import { kit, numbers } from './sim/kart.js';
import { material, buildEngine, FIX } from './kartmesh.js';
const METAL = ['#8a6a55', '#c3c9d6', '#b9d3ea', '#e6cfa0', '#cfc0ea'], GOLD = ['#7c5a3c', '#c8923f', '#e8a83f', '#ffc64a', '#f0b4ff'];
const looks = t => r => material(r, { metal: METAL[t], block: METAL[t], pipe: ['#8d5f45', '#b58f78', '#a9a6b8', '#cf9d6a', '#a78fd0'][t], gold: GOLD[t], accent: GRADES[t].colour, paint: GRADES[t].colour, rim: METAL[t], suit: GRADES[t].colour }[r] || FIX[r] || '#ffffff');
const SHAPE = { crank: 'p_crank', pistons: 'p_piston', rods: 'p_rod', head: 'head', head2: 'head_two', cam: 'p_cam', springs: 'p_springs', flywheel: 'flywheel', bearings: 'p_bearing', ecu: 'p_ecu', reeds: 'p_reeds', rotors: 'rotor_face', shaft: 'p_shaft', seals: 'p_seals', ports: 'p_ports', filter: 'p_filter', throttle: 'p_throttle', runners: 'p_runners', fuel: 'p_fuel', header: 'p_header', pipe: 'p_pipe', muffler: 'muffler', comp: 'p_wheel', turbine: 'p_scroll', cartridge: 'p_core', gate: 'p_gate', icCore: 'p_iccore', icTanks: 'p_tank', icHoses: 'p_hose', radCore: 'radiator', radFan: 'p_fan', radPump: 'p_pump', housing: 'motor', winding: 'p_stator', magnets: 'p_magnets', mbear: 'p_bearing', inverter: 'p_inverter', cells: 'p_cells', bus: 'p_bus', gbox: 'gearbox', gears: 'p_gears', clutch: 'p_clutch', sprocket: 'p_sprocket', diff: 'p_diff', chain: 'p_chain', rails: 'p_rails', braces: 'p_braces', floor: 'p_floor', axles: 'p_axles', coils: 'p_coils', dampers: 'p_dampers', rim: 'rim', discs: 'p_disc', pads: 'p_pads', seat: 'seat', wingF: 'wing_front', wingR: 'wing_rear', ballast: 'ballast' };
const TURN = { crank: [.35, .9, 0], cam: [.35, .9, 0], shaft: [.35, .9, 0], cartridge: [.3, .9, 0], gears: [.2, .5, 0], rotors: [.2, .5, 0], housing: [.3, .7, 0], pipe: [.2, 1.1, 0], muffler: [.3, 1, 0], rim: [1.1, 0, .5], tyre: [1.1, 0, .5], rails: [.9, .6, 0], floor: [.9, .6, 0], axles: [.6, .5, 0], magnets: [.3, .8, 0], flywheel: [.2, .5, 0], comp: [.6, .4, 0], wingF: [.7, .5, 0], wingR: [.7, .5, 0], shell: [.35, .7, 0], seat: [.15, .7, 0] };
const STRETCH = { 'crank.short': [.8, .8, 1], 'crank.long': [1.15, 1.15, 1], 'crank.giant': [1.4, 1.4, 1], 'runners.long': [1, 1.25, 1], 'runners.short': [1, .75, 1], 'runners.stub': [1, .5, 1], 'pipe.long': [1, 1, 1.3], 'pipe.short': [1, 1, .75], 'gbox.1': [1, 1, .7], 'gbox.3': [1, 1, .85], 'gbox.6': [1, 1, 1.2], 'gbox.7': [1, 1, 1.35], 'rails.short': [1, 1, .8], 'rails.long': [1, 1, 1.2], 'rails.xl': [1, 1, 1.4], 'axles.narrow': [.8, 1, 1], 'axles.wide': [1.15, 1, 1], 'axles.xl': [1.35, 1, 1], 'coils.low': [1.1, .65, 1.1], 'coils.rally': [1, 1.2, 1], 'coils.dune': [1, 1.45, 1], 'cells.1': [.6, 1, .6], 'cells.4': [1.2, 1, 1.2], 'cells.7': [1.5, 1.05, 1.5], 'flywheel.light': [1, 1, .6], 'flywheel.heavy': [1.15, 1.15, 1.8] };
const TYRE = { n: .55, m: .8, w: 1.1 };
const SIZE = { s: .72, sd: .72, m: .86, md: .86, l: 1, ld: 1, xl: 1.12, xld: 1.12, 26: .66, 34: .74, 44: .82, 56: .9, 70: 1, 92: 1.12, 28: .75, 36: .85, 46: .95, 58: 1.08, 5: .7, 10: .85, 20: 1.05 };

// One part as a group about `size` across, centred on the origin. Cached geometry is never shared, so free it after use.
export function partModel(p, size = 1, ghost) {
  const { slot } = PARTS[p.id], v = p.id.slice(slot.length + 1), g = new T.Group(), inner = new T.Group(), B = new Batch(KITS.kart); let k = slot === 'gbox' ? .95 : SIZE[v] || 1;
  if (slot === 'block') { const e = buildEngine(numbers(kit(1, { block: v, pistons: v.startsWith('rot') ? null : 's' })), false, looks(p.t), true); inner.add(e); k = 1; }
  else { const m = mtx([0, 0, 0], STRETCH[p.id] || 1);
    if (p.id.startsWith('pipe.cham')) B.part('chamber', mtx([0, 0, 0], [.34, .34, v === 'chamL' ? 1.1 : .85])); else if (p.id === 'fuel.carb') B.part('p_carb', m); else if (slot === 'tyre') { const [c, w] = v.split('-'); B.part('tyre_' + c, mtx([0, 0, 0], [1, TYRE[w], 1])); }
    else if (slot === 'shell') { if (v === 'cage') for (const s of [-1, 1]) for (const pts of [[[s * .4, 0, -.4], [s * .38, .7, -.4], [s * .3, 1.05, -.3], [s * .3, 1, .3], [s * .38, .5, .6], [s * .4, 0, .7]], [[-.3, 1.03, s * .3], [.3, 1.03, s * .3]]]) B.geo(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q => new T.Vector3(...q))), 30, .035, 10), 'paint'); else B.part('nose', mtx([0, 0, 0], v === 'tub' ? [1.35, 1.15, 1] : 1)); }
    else B.part(SHAPE[slot], m); B.build(looks(p.t), inner); }
  if (ghost) inner.traverse(o => { if (o.isMesh) { o.material = GHOST; o.castShadow = false; } });
  const box = new T.Box3().setFromObject(inner), c = box.getCenter(new T.Vector3()), r = box.getSize(new T.Vector3()).length() / 1.5; inner.position.sub(c); const spin = new T.Group(); spin.add(inner); spin.scale.setScalar(size * k / r); const tilt = new T.Group(); tilt.rotation.set(...(TURN[slot] || [.35, .6, 0])); tilt.add(spin); g.add(tilt); g.userData = { spin }; return g;
}
const GHOST = new T.MeshBasicMaterial({ color: '#8f9bff', transparent: true, opacity: .16, depthWrite: false });
export const freeModel = g => { g.removeFromParent(); g.traverse(o => o.geometry?.dispose()); };

// Small pictures for the parts lists, drawn once each when first asked for.
export function makeThumbs(gl, env) {
  const N = 144, sc = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 20), rt = new T.WebGLRenderTarget(N, N, { samples: 4, type: T.UnsignedByteType, colorSpace: T.SRGBColorSpace }), done = new Map(), px = new Uint8Array(N * N * 4), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  cam.position.set(0, 0, 3.4); sc.environment = env; sc.environmentIntensity = .9; const key = new T.DirectionalLight('#fff3df', 2.2); key.position.set(2, 3, 3); sc.add(key, new T.HemisphereLight('#ffffff', '#6a6fa8', 1.1));
  return p => { const id = p.id + p.t; if (done.has(id)) return done.get(id); const m = partModel(p); m.traverse(o => { o.castShadow = false; }); sc.add(m); const was = gl.getRenderTarget(), a = gl.getClearAlpha(), sh = gl.shadowMap.enabled; gl.setClearAlpha(0); gl.shadowMap.enabled = false; gl.setRenderTarget(rt); gl.clear(); gl.render(sc, cam); gl.readRenderTargetPixels(rt, 0, 0, N, N, px); gl.setRenderTarget(was); gl.setClearAlpha(a); gl.shadowMap.enabled = sh; freeModel(m);
    const img = g.createImageData(N, N); for (let y = 0; y < N; y++) img.data.set(px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); g.putImageData(img, 0, 0); const url = c.toDataURL(); done.set(id, url); return url; };
}

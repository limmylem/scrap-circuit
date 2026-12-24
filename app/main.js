import * as T from './vendor/three.module.js';
import { THEMES } from './themes.js';
import { makeTerrain, GARAGE } from './sim/terrain.js';
import { STARTER, buildSpec, cleanDesign } from './sim/kart.js';
import { PARTS, GRADES, topGrade, cleanPart, partName, priceOf, facts, slotName } from './sim/parts.js';
import { newState, step, DT } from './sim/vehicle.js';
import { EVENTS, TIERS, TESTS, testEvent, rivals, makeRace, bump } from './sim/race.js';
import { makeLog, analyse } from './sim/telemetry.js';
import { drawReport } from './report.js';
import { makeWorld } from './world.js';
import { collide } from './sim/scenery.js';
import { buildKart, poseKart, freeKart } from './kartmesh.js';
import { makeGarage } from './garage.js';
import { makeBench } from './bench.js';
import { makeThumbs } from './partmesh.js';
import { loadKits } from './kit.js';
import { makePost, studioLight } from './render.js';
import * as snd from './sound.js';
const $ = id => document.getElementById(id), money = n => '$' + Math.round(n).toLocaleString('en-US'), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---- Save game ----
const KEY = 'scrap-circuit-v1', claim = (s, b) => ({ ...b, parts: Object.fromEntries(Object.entries(b.parts).map(([k, p]) => { if (p.u && s.parts.some(q => q.u === p.u && q.id === p.id)) return [k, p]; const u = (s.next = (s.next || 1) + 1).toString(36), q = { id: p.id, t: p.t, q: p.q, u }; s.parts.push(q); return [k, { ...q }]; })) }); // every part on the kart belongs to the player
const FRESH = () => { const s = { v: 2, cash: 300, stock: { steel: 20, alloy: 0, exotic: 0 }, parts: [], next: 1, worn: {}, draft: null, prints: [], health: 1, best: {}, look: 'midnight', sound: true, manual: false, quality: 'high', intro: false, raced: 0, loot: null, allGrades: false }; s.built = claim(s, cleanDesign(STARTER)); return s; };
const OLD_TOOLS = { reeds: 400, couple: 900, gauge: 1200, rotor: 2200, volt: 2600, multi: 250, layout: 450, knobby: 200, paddle: 350, forged: 600, alloy: 800, heads: 700, wings: 500, gears: 650 };
const load = raw => {
  if (!raw || typeof raw !== 'object') return FRESH(); const s = { ...FRESH(), ...raw }; if (!THEMES[s.look]) s.look = 'midnight'; if (!Number.isFinite(s.cash)) s.cash = 300; s.stock = { steel: 0, alloy: 0, exotic: 0, ...s.stock }; if (!s.best || typeof s.best !== 'object') s.best = {};
  if (raw.v !== 2) { // karts used to be sliders: keep the winnings and colours, pay back tools, and start again from the first kart
    for (const t of Array.isArray(raw.tools) ? raw.tools : []) s.cash += OLD_TOOLS[t] || 500; const f = FRESH(), was = cleanDesign(raw.built || STARTER); Object.assign(s, { v: 2, parts: f.parts, next: f.next, worn: {}, draft: null, prints: [], health: 1, loot: null, allGrades: false, moved: !!raw.built, built: { ...f.built, name: was.name, paint: was.paint, trim: was.trim, rims: was.rims, block2: was.block2, decals: was.decals } }); for (const k of ['tools', 'crates', 'sold', 'strips']) delete s[k]; return s; }
  const seen = new Set(); s.parts = (Array.isArray(s.parts) ? s.parts : []).map(cleanPart).filter(p => p?.u && !seen.has(p.u) && seen.add(p.u)); s.next = Math.max(Number.isFinite(s.next) ? s.next : 1, ...s.parts.map(p => parseInt(p.u, 36) || 0)); s.built = claim(s, cleanDesign(s.built)); s.prints = (Array.isArray(s.prints) ? s.prints : []).map(cleanDesign); if (!s.worn || typeof s.worn !== 'object') s.worn = {}; if (!Number.isFinite(s.health)) s.health = 1;
  if (s.loot) { const pick = (Array.isArray(s.loot.parts) ? s.loot.parts : []).map(cleanPart).filter(Boolean); s.loot = pick.length ? { from: String(s.loot.from).slice(0, 28), parts: pick } : null; } return s;
};
let save; try { save = load(JSON.parse(localStorage.getItem(KEY))); } catch { save = FRESH(); }
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage blocked: play on without saving */ } };
let toastT; const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2400); };

// ---- Scene ----
let gl; try { gl = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch { $('loading').textContent = 'This game needs WebGL. Turn on hardware acceleration and reload.'; throw new Error('no webgl'); }
gl.shadowMap.enabled = true; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
const cam = new T.PerspectiveCamera(62, 1, .1, 9000), island = new T.Scene(), shop = new T.Scene();
await loadKits().catch(e => { $('loading').textContent = 'Could not load the 3D models. Check your connection and reload.'; throw e; });
const shopSky = new T.HemisphereLight('#fff6e4', '#6b5a48', 1.3);
const post = makePost(gl), env = studioLight(gl), calm = studioLight(gl, true), draw = (s, c) => { if (save.quality === 'high') window.lastDraw = post(s, c, THEMES[save.look]); else { gl.setRenderTarget(null); gl.render(s, c); } }; island.environment = shop.environment = env; shop.environmentIntensity = .7;
const ter = makeTerrain(), world = makeWorld(island, ter);
const lights = [-1, 1].map(s => { const l = new T.SpotLight('#fff2d0', 0, 70, .5, .6, 1.2); island.add(l, l.target); return l; });

// Workshop set for the garage view.
const wall = new T.MeshStandardMaterial({ roughness: .95 }), floor = new T.MeshStandardMaterial({ roughness: .8 }), wood = new T.MeshStandardMaterial({ color: '#8d6a45', roughness: .9 }), rubber = new T.MeshStandardMaterial({ color: '#2b2b2e', roughness: .95 }), pop = new T.MeshStandardMaterial({ roughness: .7 });
{ const b = (m, p, s, g) => { const o = new T.Mesh(g || new T.BoxGeometry(1, 1, 1), m); o.position.set(...p); o.scale.set(...s); o.castShadow = o.receiveShadow = true; shop.add(o); return o; };
  b(floor, [0, -.1, 0], [30, .2, 30]); b(wall, [0, 4, -6], [30, 8, .3]); b(wall, [-9, 4, 0], [.3, 8, 30]); b(wall, [9, 4, 0], [.3, 8, 30]); b(wall, [0, 4, 8], [30, 8, .3]);
  b(wood, [-3.4, 1, -5.2], [4.6, .12, 1.1]); for (const x of [-5.5, -1.3]) b(wood, [x, .5, -5.2], [.14, 1, .9]); b(pop, [-4.4, 1.32, -5.2], [.9, .5, .5]); b(pop, [-2.4, 1.22, -5.1], [.5, .3, .6]);
  const tyre = new T.TorusGeometry(.36, .15, 10, 22).rotateX(Math.PI / 2); for (const [x, z, n] of [[3.4, -4.9, 5], [4.5, -4.8, 3], [-6.4, -4.6, 4]]) for (let i = 0; i < n; i++) b(rubber, [x + (i % 2) * .05, .15 + i * .28, z], [1, 1, 1], tyre);
  b(pop, [2, 3.6, -5.82], [3.2, 1.4, .06]); for (let i = 0; i < 9; i++) b(rubber, [-5.4 + i * .5, 2.6 + (i % 3) * .1, -5.8], [.09, .7 - (i % 4) * .12, .05]); b(pop, [6.2, 1, -5], [1.3, 2, .8]); for (let i = 0; i < 4; i++) b(rubber, [6.2, .4 + i * .42, -4.58], [1, .04, .03]);
  shop.add(shopSky); const k = new T.SpotLight('#fff0d4', 160, 30, .7, .6, 1.8); k.position.set(4, 7, 5); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.bias = -.0005; k.shadow.normalBias = .03; shop.add(k, k.target); const f = new T.DirectionalLight('#dbe9ff', .9); f.position.set(-5, 5, 6); shop.add(f); }
const table = new T.Group(); island.traverse(o => { if (o.material?.isMeshStandardMaterial && !o.material.envMap) o.material.envMap = calm; }); shop.add(table);

function setLook(id) {
  save.look = id; const t = THEMES[id]; world.theme(t); island.environmentIntensity = t.env; document.documentElement.dataset.look = id; for (const [k, v] of Object.entries(t.ui)) document.documentElement.style.setProperty('--' + k, v);
  wall.color.set(t.walls[2]); floor.color.set(t.land.city).multiplyScalar(.8); pop.color.set(t.ui.accent); shop.background = new T.Color(t.ui.panel); shopSky.intensity = t.night ? .45 : 1.3; wall.color.multiplyScalar(t.night ? .5 : 1); island.traverse(o => { if (o.material?.envMap === calm) o.material.envMapIntensity = t.night ? .8 : .25; }); for (const l of lights) l.intensity = id === 'midnight' ? 55 : 0;
  for (const b of document.querySelectorAll('[data-look].look')) b.setAttribute('aria-pressed', b.dataset.look === id); persist();
}
const lookButtons = () => Object.entries(THEMES).map(([id, t]) => `<button class="look" data-look="${id}" aria-pressed="${id === save.look}"><i style="background:linear-gradient(${t.sky[0]},${t.sky[1]} 60%,${t.land.city} 60%,${t.road})"></i><b>${t.name}</b><span>${t.blurb}</span></button>`).join('');
document.addEventListener('click', e => { const b = e.target.closest?.('.look'); if (b) setLook(b.dataset.look); });

// ---- Player and traffic ----
let mode = 'title', spec = buildSpec(save.built), me = newState(), mesh, race = null, paused = false, camMode = 0, acc = 0, clock = 0, shake = 0, others = [], traffic = [], respawn = null, deadTold = false, testing = null, rec = null, report = null;
const keepHealth = () => { if (!testing) save.health = me.health; }, testBest = {};
const cp = new T.Vector3(), look = new T.Vector3();
const spawnGarage = () => { const x = GARAGE.x - 14, z = GARAGE.z; me = newState(x, z, Math.PI, ter.height(x, z)); me.health = save.health; snapCam(); };
const snapCam = () => { cp.set(me.x - Math.sin(me.heading) * 6, me.y + 3, me.z - Math.cos(me.heading) * 6); look.set(me.x, me.y + 1, me.z); };
function fitKart(design = save.built) { spec = buildSpec(design); if (mesh) freeKart(mesh); mesh = buildKart(spec); island.add(mesh); snd.setEngine(spec); }
function setTraffic() { // locals cruising the ring road and downtown
  clearOthers(); traffic = [['ring', 1], ['city', 1], ['ring', 0]].map(([road, tier], i) => { const ev = { ...EVENTS.find(e => e.road === road), laps: 1e6 }, r = makeRace(ter, ev, tier, rivals(ev.id, tier, i + 2).slice(0, 2)); r.countdown = 0; r.racers.forEach((x, k) => { x.skill *= .6; x.lane = -2.6; x.prog = 40 + i * 330 + k * 60; r.reset(x); }); return r; });
  others = traffic.flatMap(r => r.racers); for (const o of others) { o.mesh = buildKart(o.spec, { lite: true }); island.add(o.mesh); }
}
function clearOthers() { for (const o of others) freeKart(o.mesh); others = []; traffic = []; }

// ---- Input ----
const keys = new Set(), touch = {}, pressed = new Set(); let pad = {};
addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (/^(Arrow|Space|Tab)/.test(e.code) && mode === 'drive' && !paused) e.preventDefault(); if (!e.repeat) { pressed.add(e.code); hot(e.code); } keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
for (const b of $('touch').querySelectorAll('button')) { const k = b.dataset.k; b.onpointerdown = e => { e.preventDefault(); touch[k] = 1; b.setPointerCapture(e.pointerId); }; b.onpointerup = b.onpointercancel = () => { touch[k] = 0; }; }
const k = (...c) => c.some(x => keys.has(x)) ? 1 : 0; let steerK = 0;
function input(dt) {
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean), bt = i => g?.buttons[i]?.value || 0, want = (k('KeyA', 'ArrowLeft') || touch.left || 0) - (k('KeyD', 'ArrowRight') || touch.right || 0);
  steerK += clamp(want - steerK, -5 * dt, 5 * dt); const ax = g && Math.abs(g.axes[0]) > .12 ? -g.axes[0] : 0;
  const edge = (i, c) => { const now = bt(i) > .5, was = pad[i]; pad[i] = now; return now && !was ? c && hot(c) || 1 : 0; };
  if (g) { edge(3, 'KeyC'); edge(1, 'KeyR'); edge(9, 'Escape'); edge(2, 'KeyE'); }
  return { throttle: Math.max(k('KeyW', 'ArrowUp'), touch.gas || 0, bt(7)), brake: Math.max(k('KeyS', 'ArrowDown'), touch.brake || 0, bt(6)), steer: ax || steerK, hand: k('Space') || bt(0) > .5, manual: save.manual, up: pressed.has('KeyX') || edge(5), down: pressed.has('KeyZ') || edge(4) };
}
function hot(c) {
  if (c === 'Escape') { if (mode === 'drive') paused ? closeModal() : pauseMenu(); return; }
  if (mode !== 'drive' || paused) return;
  if (c === 'KeyC') camMode = (camMode + 1) % 3; if ((c === 'KeyM' || c === 'Tab') && !testing) raceMenu(); if (c === 'KeyR') resetKart(); if (c === 'KeyG' && (!race || testing)) enterGarage(); if (c === 'KeyE' && respawn) respawn();
}
function resetKart() { if (race) { race.reset(race.me); } else { let best = null, bd = 1e9; for (const r of Object.values(ter.roads)) r.pts.forEach((p, i) => { const d = Math.hypot(p.x - me.x, p.z - me.z); if (d < bd && r.pts[i + 1]) { bd = d; best = [p, r.pts[i + 1]]; } }); const [p, q] = best, h = me.health, t = me.temp, c = me.charge; me = newState(p.x, p.z, Math.atan2(q.x - p.x, q.z - p.z), ter.height(p.x, p.z)); me.health = h; me.temp = t; me.charge = c; } snapCam(); }

// ---- Screens ----
const show = id => { for (const s of ['title', 'garage', 'hud']) $(s).hidden = s !== id; $('modal').hidden = true; paused = false; };
const modal = html => { paused = true; snd.quiet(); $('sheet').innerHTML = html; $('modal').hidden = false; $('sheet').querySelector('button')?.focus(); };
const closeModal = () => { $('modal').hidden = true; paused = false; $('view').focus(); };
const thumb = makeThumbs(gl, env), workbench = makeBench(shop, $('labels'), k => garage.pick(k)); let benchOn = false;
const benchPlace = () => { const L = document.querySelector('#garage .left').getBoundingClientRect(), R = document.querySelector('#garage .right').getBoundingClientRect(), B = document.querySelector('#garage .build').getBoundingClientRect(); if (innerWidth > 940) workbench.place(L.right, 52, R.left - L.right, B.top - 52); else workbench.place(0, 0, innerWidth, L.top); };
$('labels').onclick = e => { const b = e.target.closest('button'); if (b) garage.pick(b.dataset.slot); }; $('view').addEventListener('click', e => { if (mode === 'garage' && benchOn) workbench.hit(e.clientX, e.clientY); }); addEventListener('resize', () => { if (mode === 'garage') benchPlace(); });
let preview; const garage = makeGarage(save, { persist, toast, leave: () => drive(), test: d => testDrive(d), outline, thumb, clunk: () => { snd.thud(5); snd.blip(620, .05); }, bench: (b, s, m, k) => { benchOn = !!b; table.visible = !b; workbench.show(benchOn); if (b) { benchPlace(); workbench.set(b, s, m, k); } }, sound: s => { if (s.problems.some(p => p.tab !== 'layout')) return; snd.setEngine(s); rev = 1.4; }, preview: s => { const key = JSON.stringify([{ ...s.design, name: 0 }, s.build.pos, s.build.parts]); if (preview?.key === key) return; if (preview) freeKart(preview.m); preview = { key, m: buildKart(s, { driver: false }), s }; table.add(preview.m); } });
let rev = 0;
function enterGarage(tab) { keepHealth(); testing = null; me.health = save.health; clearOthers(); race = null; mode = 'garage'; show('garage'); snd.quiet(); garage.open(typeof tab === 'string' ? tab : null); persist(); if (!garage.spec().problems.length) snd.setEngine(garage.spec()); if (save.loot) lootModal(); else if (save.moved) { delete save.moved; save.intro = true; persist(); movedModal(); } else if (!save.intro) { save.intro = true; persist(); modalHelp(); } }
function drive() { mode = 'drive'; show('hud'); fitKart(); me.health = save.health; deadTold = false; spawnGarage(); if (!others.length) setTraffic(); $('view').focus(); }
// Private practice with the design on the bench. Nothing is paid for and nothing wears out.
function testDrive(design, road = 'test') {
  clearOthers(); testing = { design, road, lap: 0, from: 0, best: 0, last: 0 }; mode = 'drive'; show('hud'); fitKart(design); race = makeRace(ter, testEvent(road), 0, [{ name: 'You', spec, me: true, lane: 0, skill: 1 }]); race.countdown = 0; race.me = race.racers[0]; me = race.me.s; rec = null; deadTold = false; snapCam(); $('view').focus();
}
function testLap() { // called every physics step while practising
  const t = testing, n = Math.floor(race.me.prog / race.n); if (n === t.lap - 1 || n < 0) return;
  if (t.lap) { t.last = race.time - t.from; t.best = Math.min(t.best || 1e9, t.last); const l = testBest[t.road] ||= new Map(), key = t.design.name; l.set(key, Math.min(l.get(key) || 1e9, t.last)); snd.blip(880, .2); } t.lap = n + 1; t.from = race.time;
}
// Winning lets you take one part off the runner-up's kart.
const lootCards = () => `<div class="loot">${save.loot.parts.map((p, i) => `<button class="part" data-loot="${i}"><img src="${thumb(p)}" alt="" width="84" height="84"><span><b>${partName(p)}</b><small>${slotName(PARTS[p.id].slot)}. ${facts(p).map(f => f.join(' ')).join(', ')}</small></span><strong>${money(priceOf(p))}</strong></button>`).join('')}</div>`;
function lootModal() { modal(`<h2>Take a part</h2><p>You beat ${esc(save.loot.from)}. Choose one part from that kart to keep.</p>${lootCards()}`); }
function takeLoot(i) { const p = save.loot?.parts[i]; if (!p) return; garage.add(p); save.loot = null; persist(); snd.blip(880, .2); toast(`Yours: ${partName(p)}`); if (mode === 'garage') { closeModal(); garage.open(); } else { const box = $('sheet').querySelector('.loot'); box.previousElementSibling.textContent = `You took the ${partName(p)}. It is on your shelf in the garage.`; box.remove(); } }
function pickLoot(from) { const all = Object.values(from.spec.build.parts).filter(p => PARTS[p.id].slot !== 'ballast').map(p => [p.t * 2 + Math.random() * 3, p]).sort((a, b) => b[0] - a[0]), seen = new Set(), out = []; for (const [, p] of all) { const s = PARTS[p.id].slot; if (!seen.has(s) && out.length < 3) { seen.add(s); out.push({ id: p.id, t: p.t, q: Math.round((.45 + Math.random() * .55) * 100) / 100 }); } } return out; }
function outline(s, view, w, h, k) { // flat picture of the kart for placing decals
  const c = document.createElement('canvas'), R = Math.min(2, devicePixelRatio || 1); c.width = w * k * R; c.height = h * k * R; const g = c.getContext('2d'), mask = c.cloneNode(), mg = mask.getContext('2d'); for (const x of [g, mg]) x.scale(k * R, k * R); const m = buildKart({ ...s, design: { ...s.design, decals: [] } }, { driver: false, lite: true }), tris = [], v = [new T.Vector3(), new T.Vector3(), new T.Vector3()], z0 = -s.b - .75, W = s.track + .5; m.updateMatrixWorld(true);
  m.traverse(o => { if (!o.isMesh) return; const P = o.geometry.attributes.position, I = o.geometry.index.array, col = o.material.color, painted = o.parent === m.userData.body && (o.name === 'paint' || o.name === 'accent'); for (let i = 0; i < I.length; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(P, I[i + j]).applyMatrix4(o.matrixWorld); const q = v.map(p => view === 'top' ? [p.z - z0, W / 2 - p.x, p.y] : view === 'left' ? [w - (p.z - z0), 1.3 - p.y, p.x] : [p.z - z0, 1.3 - p.y, -p.x]), ar = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]); if (ar >= -1e-7) continue; const e1 = v[1].clone().sub(v[0]), nn = e1.cross(v[2].clone().sub(v[0])).normalize(), lit = .5 + .5 * Math.max(0, nn.y * .7 + (view === 'top' ? .2 : .55)); tris.push([(q[0][2] + q[1][2] + q[2][2]), q, `rgb(${[col.r, col.g, col.b].map(x => Math.min(255, Math.pow(Math.min(1, x), 1 / 2.2) * 255 * lit * (painted ? 1 : .55)) | 0)})`, painted]); } });
  tris.sort((a, b) => a[0] - b[0]); g.lineWidth = .003; for (const [, q, col, painted] of tris) { mg.globalCompositeOperation = painted ? 'source-over' : 'destination-out'; mg.beginPath(); mg.moveTo(q[0][0], q[0][1]); mg.lineTo(q[1][0], q[1][1]); mg.lineTo(q[2][0], q[2][1]); mg.fill(); g.fillStyle = g.strokeStyle = col; g.beginPath(); g.moveTo(q[0][0], q[0][1]); g.lineTo(q[1][0], q[1][1]); g.lineTo(q[2][0], q[2][1]); g.closePath(); g.fill(); g.stroke(); } freeKart(m); return { img: c, mask };
}
const KEYS = `<dl class="keys"><dt>W A S D / arrows</dt><dd>Drive, brake, reverse</dd><dt>Space</dt><dd>Handbrake</dd><dt>R</dt><dd>Back onto the road</dd><dt>M</dt><dd>Races</dd><dt>G</dt><dd>Tow to your garage</dd><dt>C</dt><dd>Change camera</dd><dt>X / Z</dt><dd>Shift up / down with manual gears</dd><dt>Esc</dt><dd>Menu</dd></dl><p class="note">A gamepad works too.</p>`;
function modalHelp() { modal(`<h2>Welcome to your garage</h2><p>That is your kart: a rusty single and ${money(save.cash)}. It is made of ${save.parts.length} separate parts, and every one can be swapped.</p><p>The bench shows what an assembly is made of. <b>Click any part</b> to see what else would fit there and what it would change. Trying parts is free, and so is <b>Test it</b>. You only pay when you press <b>Buy and fit</b>.</p><p>Parts come in five grades: Scrap, Stock, Sport, Race and Works. Win races to open better grades and to take parts from the karts you beat. Under <b>Layout</b> you decide where everything sits, and that weight changes how the kart drives.</p><p>For a first upgrade, try Stock valve springs. Yours limit how fast the engine can spin.</p><h3>Controls</h3>${KEYS}<div class="row" style="margin-top:18px"><button class="go" data-a="close">Start building</button></div>`); }
function movedModal() { modal(`<h2>Karts are made of parts now</h2><p>There are no more sliders. You build engines, turbos, gearboxes and the rest from separate parts, each with its own grade, and then decide where they sit on the kart.</p><p>Your cash, metal and race results are safe, and your old shop tools were paid back. You start again with the first kart, in your own colours.</p><div class="row"><button class="go" data-a="close">Start building</button></div>`); }
function pauseMenu() {
  modal(`<h2>${race ? race.event.name : 'Paused'}</h2>${testing ? `<p>Try <b>${esc(testing.design.name)}</b> on any ground. It costs nothing and nothing wears out.</p><div class="row" style="margin-bottom:10px">${Object.entries(TESTS).map(([k, v]) => `<button data-test="${k}" ${testing.road === k ? 'disabled' : ''}>${v}</button>`).join('')}</div>` : ''}<div class="row"><button class="go" data-a="close">Resume</button>${testing ? '<button data-a="garage">Back to the garage</button>' : race ? '<button data-a="quit">Quit race</button>' : '<button data-a="races">Races</button><button data-a="garage">Garage</button>'}<button data-a="title">Title screen</button></div>
  <h3>Look</h3><div class="lookrow">${lookButtons()}</div><h3>Settings</h3><div class="row"><button data-a="sound">Sound: ${save.sound ? 'on' : 'off'}</button><button data-a="manual">Gears: ${save.manual ? 'manual' : 'automatic'}</button><button data-a="quality">Graphics: ${save.quality}</button></div>
  <h3>Test tools</h3><p class="note" style="margin-top:0">For trying things out in this MVP. They will not be in the finished game.</p><div class="row"><button data-a="cash">Add $10,000</button><button data-a="tools">Open every part grade</button></div><h3>Controls</h3>${KEYS}`);
}
const open = (e, t) => t === 0 || (save.best[e.id + (t - 1)] || 9) <= 3;
function raceMenu() { modal(`<h2>Races</h2><p>Finish in the top three to open the next class of an event.</p>${EVENTS.map(e => `<div class="ev"><div><b>${e.name}</b><small>${e.ground}, ${(ter.roads[e.road].len * e.laps / 1000).toFixed(1)} km. ${e.tip}</small></div><div class="row">${TIERS.map((t, i) => `<button data-race="${e.id}" data-t="${i}" ${open(e, i) ? (i ? '' : 'class="go"') : 'disabled'}>${t.name} ${money(t.pay[0])}${save.best[e.id + i] ? `, best P${save.best[e.id + i]}` : ''}</button>`).join('')}</div></div>`).join('')}<div class="row" style="margin-top:16px"><button data-a="close">Back</button></div>`); }
function startRace(id, tier) {
  const ev = EVENTS.find(e => e.id === id); keepHealth(); testing = null; report = null; if (save.health <= .02) { toast('Your engine is dead. Repair it in the garage first.'); return; }
  clearOthers(); mode = 'drive'; show('hud'); fitKart();
  const foe = rivals(id, tier, 1 + (Math.random() * 30 | 0)); race = makeRace(ter, ev, tier, [...foe, { name: 'You', spec, me: true, lane: 0, skill: 1 }]);
  rec = makeLog(race); race.me = race.racers[4]; me = race.me.s; me.health = save.health; others = race.racers.filter(r => !r.me); for (const o of others) { o.mesh = buildKart(o.spec, { lite: true }); island.add(o.mesh); } deadTold = false; snapCam(); $('view').focus();
}
function endRace(dnf) {
  const ord = race.order(), place = dnf ? 5 : race.me.place, pay = dnf ? 0 : TIERS[race.tier].pay[place - 1], id = race.event.id + race.tier, r = race; save.health = me.health; save.cash += pay;
  report = rec && analyse(race, rec); save.raced++; const loot = !dnf && place === 1 && ord[1]; if (loot) save.loot = { from: loot.name, parts: pickLoot(loot) };
  const gradeWas = topGrade(save); if (!dnf) save.best[id] = Math.min(save.best[id] || 9, place); persist();
  const opened = !dnf && place <= 3 && r.tier < 2, grade = !dnf && place <= 3 && topGrade(save) > gradeWas ? GRADES[topGrade(save)].name : '';
  modal(`<h2>${dnf ? 'Did not finish' : ['You won', 'Second place', 'Third place', 'Fourth place', 'Last place'][place - 1]}</h2>${pay ? `<p>You earned <b>${money(pay)}</b>.${opened ? ` ${TIERS[r.tier + 1].name} class is open.` : ''}${grade ? ` <b>${grade} parts</b> are now in the shop.` : ''}</p>` : ''}${loot ? `<p>Choose one part from ${esc(loot.name)}'s kart to keep.</p>${lootCards()}` : ''}${report ? `<p>${tell(report)}</p>` : ''}<table><tr><th>Place</th><th>Driver</th><th>Engine</th><th>Time</th></tr>${ord.map((x, i) => `<tr class="${x.me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(x.name)}</td><td>${(x.spec.eng.peakP / 745.7).toFixed(0)} hp ${x.spec.eng.kind === 'electric' ? 'electric' : `${x.spec.eng.cc.toFixed(0)} cc${{ two: ' two-stroke', rotary: ' rotary' }[x.spec.eng.kind] || ''}`}</td><td>${x.done ? time(x.done) : x.me ? 'DNF' : 'Racing'}</td></tr>`).join('')}</table><p class="note">Engine condition ${(save.health * 100).toFixed(0)}%.</p><div class="row" style="margin-top:16px"><button class="go" data-a="garage">Garage</button>${report ? '<button data-a="report">Race report</button>' : ''}<button data-race="${r.event.id}" data-t="${r.tier}">Race again</button><button data-a="roam">Free roam</button></div>`);
}
const tell = a => a.clean ? 'You were as quick as anyone all the way round.' : `<b>${a.title}.</b> That cost you ${a.lost.toFixed(1)} s to ${esc(a.rival.name)} on one stretch. ${a.fix}`;
function showReport() { const a = report; modal(`<h2>Race report</h2><p>${tell(a)}</p><canvas id="report" role="img" aria-label="Your speed, engine rpm, temperature and wheelspin along the race"></canvas><p class="note">Start on the left, finish on the right. ${a.clean ? '' : 'The band marks where you lost the most time. '}The dashed line is ${esc(a.rival.name)}'s speed.</p><div class="row" style="margin-top:14px">${a.clean ? '' : '<button class="go" data-a="fix">Fix it in the garage</button>'}<button data-a="garage">Garage</button><button data-a="roam">Free roam</button></div>`); drawReport($('report'), a); }
const time = t => `${t / 60 | 0}:${(t % 60).toFixed(2).padStart(5, '0')}`;
$('sheet').onclick = e => { const b = e.target.closest('button'); if (!b) return; const { a, race: ev, t, test, loot } = b.dataset; if (loot) return takeLoot(+loot); if (test) return testDrive(testing.design, test); if (ev) return startRace(ev, +t);
  ({ close: closeModal, races: raceMenu, garage: enterGarage, report: showReport, fix: () => enterGarage(report.tab), quit: () => endRace(true), roam() { race = null; const p = { ...me }; show('hud'); setTraffic(); me = p; closeModal(); }, title: toTitle,
    sound() { save.sound = !save.sound; snd.setSound(save.sound); persist(); pauseMenu(); }, manual() { save.manual = !save.manual; persist(); pauseMenu(); }, quality() { save.quality = save.quality === 'high' ? 'low' : 'high'; persist(); size(); pauseMenu(); },
    cash() { save.cash += 1e4; persist(); toast('Added $10,000'); }, tools() { save.allGrades = true; persist(); toast('Every part grade is open'); } })[a]?.(); };
function toTitle() { if (mode === 'drive') keepHealth(); if (testing) { testing = null; clearOthers(); fitKart(); spawnGarage(); } persist(); race = null; mode = 'title'; show('title'); snd.quiet(); if (!traffic.length) setTraffic(); }
$('play').onclick = () => { snd.startAudio(); snd.setSound(save.sound); enterGarage(); };
$('fresh').onclick = e => { if (e.target.dataset.sure) { const { look, sound, quality } = save; Object.assign(save, FRESH(), { look, sound, quality }); for (const k of ['moved']) delete save[k]; me = newState(); spec = buildSpec(save.built); e.target.textContent = 'New game'; delete e.target.dataset.sure; $('play').click(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Erase save and start over?'; } };
$('menuBtn').onclick = pauseMenu;

// ---- Dust ----
const DN = 160, softDot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.5, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })(), dust = new T.InstancedMesh(new T.PlaneGeometry(1.5, 1.5), new T.MeshBasicMaterial({ map: softDot, transparent: true, opacity: .42, depthWrite: false }), DN), puffs = Array.from({ length: DN }, () => ({ life: 0 })); dust.frustumCulled = false; island.add(dust); let pi = 0; const M4 = new T.Matrix4(), DC = new T.Color();
for (let i = 0; i < DN; i++) { dust.setColorAt(i, DC); M4.makeScale(0, 0, 0); dust.setMatrixAt(i, M4); }
const puff = (x, y, z, c, s) => { const p = puffs[pi]; Object.assign(p, { x, y, z, life: 1, s, vx: (Math.random() - .5) * 1.4, vz: (Math.random() - .5) * 1.4 }); dust.setColorAt(pi, DC.set(c).multiplyScalar(THEMES[save.look].night ? .3 : .8)); dust.instanceColor.needsUpdate = true; pi = (pi + 1) % DN; };
function dustFor(s, sp, dt) { if (s.air) return; const f = ter.surface(s.x, s.z), t = THEMES[save.look], amt = f === 'road' ? (s.slide > .35 ? s.slide * 16 : 0) : Math.min(1, Math.abs(s.u) / 12) * 14 + s.slide * 12; if (Math.random() < amt * dt) { const sd = Math.random() < .5 ? -1 : 1, c = Math.cos(s.heading), n = Math.sin(s.heading), z = -sp.b, x = sd * sp.track / 2; puff(s.x + c * x + n * z, s.y + .15, s.z - n * x + c * z, f === 'road' ? '#d9d9d9' : f === 'grass' ? t.land.plains : f === 'dirt' ? t.dirt : t.land.desert, f === 'road' ? .4 : .55); }
  if ((s.health < .3 || s.temp > 118) && Math.random() < 14 * dt) puff(s.x - Math.sin(s.heading) * sp.b, s.y + .7, s.z - Math.cos(s.heading) * sp.b, s.health < .3 ? '#3a3a3c' : '#eeeeee', .8); }

// ---- HUD ----
const mapBg = document.createElement('canvas'); mapBg.width = mapBg.height = 900; const m2 = v => (v + 1250) / 2500 * 900; let mapLook;
function paintMap() { const g = mapBg.getContext('2d'), t = THEMES[save.look]; mapLook = save.look; g.fillStyle = t.water; g.fillRect(0, 0, 900, 900); for (let j = 0; j < 150; j++) for (let i = 0; i < 150; i++) { const x = (i + .5) / 150 * 2500 - 1250, z = (j + .5) / 150 * 2500 - 1250; if (ter.height(x, z) > .3) { g.fillStyle = t.land[ter.region(x, z)]; g.fillRect(i * 6, j * 6, 6.5, 6.5); } }
  for (const r of Object.values(ter.roads)) { g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(m2(p.x), m2(p.z)) : g.moveTo(m2(p.x), m2(p.z))); if (r.closed) g.closePath(); g.lineWidth = 9; g.strokeStyle = r.surf === 'road' ? t.road : r.surf === 'dirt' ? t.dirt : t.sand; g.stroke(); } }
function drawMap() { if (mapLook !== save.look) paintMap(); const g = $('map').getContext('2d'), t = THEMES[save.look].ui, S = 360, z = 1.15; g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 4, 0, 7); g.clip(); g.fillStyle = THEMES[save.look].water; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2); g.rotate(me.heading + Math.PI); g.scale(z, z); g.translate(-m2(me.x), -m2(me.z)); g.drawImage(mapBg, 0, 0);
  const dot = (x, y, c, r) => { g.beginPath(); g.arc(m2(x), m2(y), r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); };
  if (race) { const p = race.path.pts; g.beginPath(); for (let i = 0; i <= Math.min(45, race.total - race.me.prog); i++) { const q = p[race.wrap(race.me.prog + i)]; i ? g.lineTo(m2(q.x), m2(q.z)) : g.moveTo(m2(q.x), m2(q.z)); } g.lineWidth = 5; g.strokeStyle = t.second; g.stroke(); } else { for (const x of world.gates) dot(x.x, x.z, t.second, 8); for (const j of world.junk) if (!j.back && Math.hypot(j.x - me.x, j.z - me.z) < 420) dot(j.x, j.z, j.kind === 'exotic' ? '#8a6cf0' : '#c9ced3', 4); dot(world.pad.x, world.pad.z, t.accent, 9); }
  for (const o of others) dot(o.s.x, o.s.z, o.spec.design.paint, 6); g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(S / 2, S / 2 - 15); g.lineTo(S / 2 + 10, S / 2 + 11); g.lineTo(S / 2, S / 2 + 5); g.lineTo(S / 2 - 10, S / 2 + 11); g.fill(); g.lineWidth = 8; g.strokeStyle = t.panel; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 5, 0, 7); g.stroke(); }
function drawTach() { const g = $('tach').getContext('2d'), t = THEMES[save.look].ui, c = 220, R = 196, red = spec.eng.redline, max = Math.ceil(red * 1.08 / 1000) * 1000, A = v => Math.PI * .78 + v / max * Math.PI * 1.44; g.clearRect(0, 0, 440, 440); g.beginPath(); g.arc(c, c, 212, 0, 7); g.fillStyle = t.panel; g.globalAlpha = .92; g.fill(); g.globalAlpha = 1;
  g.lineWidth = 16; g.strokeStyle = t.accent; g.beginPath(); g.arc(c, c, R - 8, A(red * .93), A(max)); g.stroke(); const st = max > 10000 ? 2000 : 1000; g.fillStyle = t.ink; g.font = '600 24px Archivo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = t.ink; g.lineWidth = 4; for (let r = 0; r <= max; r += st) { const a = A(r), x = Math.cos(a), y = Math.sin(a); g.beginPath(); g.moveTo(c + x * R, c + y * R); g.lineTo(c + x * (R - 20), c + y * (R - 20)); g.stroke(); g.fillText(r / 1000, c + x * (R - 42), c + y * (R - 42)); }
  const a = A(clamp(me.rpm, 0, max)); g.strokeStyle = t.second; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(c + Math.cos(a) * 92, c + Math.sin(a) * 92); g.lineTo(c + Math.cos(a) * (R - 12), c + Math.sin(a) * (R - 12)); g.stroke(); g.fillStyle = t.ink; g.font = '84px Bowlby'; g.fillText(Math.abs(me.u * 3.6).toFixed(0), c, c + 2); g.font = '600 26px Archivo'; g.fillText('km/h', c, c + 56); g.font = '46px Bowlby'; g.fillText(me.u < -.5 ? 'R' : me.gear + 1, c, c + 116); }
let hudT = 0, lastCount = 9, goT = 0; const put = (id, h) => { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h; } };
function hud(dt) {
  drawTach(); drawMap(); $('heat').style.cssText = `width:${clamp((me.temp - 40) / 90 * 100, 4, 100)}%;${me.temp > 112 ? 'background:var(--accent)' : ''}`; $('hp').style.cssText = `width:${me.health * 100}%;${me.health < .3 ? 'background:var(--accent)' : ''}`; $('batL').hidden = !spec.eng.eTorque; $('bat').style.cssText = `width:${me.charge * 100}%;${me.charge < .15 ? 'background:var(--accent)' : ''}`;
  goT -= dt; let msg = ''; if (race?.countdown > 0) { const n = Math.ceil(race.countdown); if (n <= 3) msg = n; if (n !== lastCount && n <= 3) snd.blip(440, .15); lastCount = n; if (n) goT = 1; } else if (race && goT > 0) { if (lastCount !== 0) { snd.blip(880, .4); lastCount = 0; } msg = 'Go!'; } put('msg', String(msg));
  if ((hudT -= dt) > 0) return; hudT = .1;
  put('money', `<b>${money(save.cash)}</b>Steel ${Math.round(save.stock.steel)} kg, alloy ${Math.round(save.stock.alloy)} kg, exotics ${Math.round(save.stock.exotic)} kg`);
  if (testing) { const q = testing, l = [...(testBest[q.road] || [])].sort((a, b) => a[1] - b[1]).slice(0, 5); put('race', `<div class="pos">${q.lap ? time(race.time - q.from) : '0:00.00'}</div>${q.last ? `Last lap ${time(q.last)}<br>Best lap ${time(q.best)}` : 'Lap time starts at the line'}<ol>${l.map(([n, v]) => `<li class="${n === q.design.name ? 'me' : ''}">${esc(n)} ${time(v)}</li>`).join('')}</ol>`); } else if (race) { const o = race.order(), i = o.findIndex(r => r.me); put('race', `<div class="pos">P${i + 1}</div>${race.event.laps > 1 ? `Lap ${race.me.lap} of ${race.event.laps}` : `${clamp(race.me.prog / race.total * 100, 0, 100).toFixed(0)}% done`}<br>${time(race.time)}<ol>${o.map((r, n) => `<li class="${r.me ? 'me' : ''}">${n + 1}. ${esc(r.name)}</li>`).join('')}</ol>`); } else put('race', '');
  respawn = null; let p = ''; if (me.health <= 0) p = testing ? 'This engine blew up. Press G to go back and fix the design.' : race ? 'Engine blown. Press Esc and quit the race.' : 'Engine blown. Press G to be towed home.'; else if (testing && me.dist < 60) p = 'Free test drive. Press G for the garage, Esc for other ground'; else if (!race) { const slow = Math.abs(me.u) < 9; for (const g of world.gates) if (Math.hypot(g.x - me.x, g.z - me.z) < 14 && slow) { p = `${g.ev.name}: press E to race`; respawn = raceMenu; } if (Math.hypot(world.pad.x - me.x, world.pad.z - me.z) < 6 && slow) { p = 'Press E to enter your garage'; respawn = enterGarage; } if (!p && me.dist < 60) p = 'Press M for races, or explore and collect scrap'; } put('prompt', p);
}

// ---- Loop ----
function size() { const w = innerWidth, h = innerHeight; gl.setPixelRatio(save.quality === 'high' ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 1) * .75); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const sh = save.quality === 'high'; if (gl.shadowMap.enabled !== sh) { gl.shadowMap.enabled = sh; for (const w of [island, shop]) w.traverse(o => { if (o.material) o.material.needsUpdate = true; }); } }
addEventListener('resize', size);
function tick(inp) {
  if (race) { race.update(DT); if (testing) testLap(); else rec?.update(); race.me.gas = inp.throttle; race.me.brk = inp.brake; } const held = race?.countdown > 0;
  if (held) { me.rpm += ((inp.throttle ? spec.eng.redline * .75 : spec.eng.idle) - me.rpm) * DT * 5; } else if (mode === 'drive') { const stop = race?.me.done; step(me, stop ? { throttle: 0, brake: me.u > 1 ? .5 : 0, steer: inp.steer } : inp, spec, ter); inp.up = inp.down = false; const hit = collide(me, world); if (hit > 2.5) { snd.thud(hit); shake = Math.min(.5, hit * .04); if (hit > 6) me.health = Math.max(0, me.health - (hit - 6) * .007 / Math.max(.6, spec.strength)); } if (me.bump > 4) { shake = Math.min(.4, me.bump * .03); snd.thud(me.bump * .6); } }
  if (!held) for (const r of race ? [race] : traffic) { if (r !== race) r.update(DT); for (const o of r.racers) { if (o.me) continue; step(o.s, r.drive(o, DT), o.spec, ter); if (!race) { o.s.health = 1; o.s.temp = Math.min(95, o.s.temp); } collide(o.s, world); if (mode === 'drive') { const v = bump(me, o.s, spec.mass, o.spec.mass); if (v > 1.5) { snd.thud(v); shake = .1; } } for (const q of r.racers) if (q !== o && !q.me && q.prog > o.prog) bump(o.s, q.s, o.spec.mass, q.spec.mass); } }
}
let last = performance.now(), doneT = 0; const spec2 = () => garage.spec(); const tmp = new T.Vector3();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; clock += dt;
  if (mode === 'garage') {
    if (benchOn) { rev = Math.max(0, rev - dt); if (rev > 0 && !spec2().problems.length) { const e = spec2().eng, up = clamp(rev, 0, 1); snd.engineSound(e.idle + (e.redline - e.idle) * up, up, 0); } else snd.quiet(); cam.fov = 30; workbench.frame(cam, dt, clock); draw(shop, cam); return; }
    const L = preview?.s.L || 1.4, a = clock * .22 + .6, narrow = innerWidth <= 940, d = 1.75 + L * 1.05 + (preview?.s.track || 1.2) * .35 + (narrow ? .6 : 0); cam.position.set(Math.sin(a) * d, 1.55, Math.cos(a) * d); cam.fov = 48; cam.lookAt(0, .38, 0);
    if (narrow) cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (innerWidth <= 600 ? .37 : .33), innerWidth, innerHeight); else cam.setViewOffset(innerWidth, innerHeight, -(Math.min(400, Math.max(330, innerWidth * .3)) - 330) / 2 - 20, innerHeight * .04, innerWidth, innerHeight); cam.updateProjectionMatrix();
    rev = Math.max(0, rev - dt); if (preview) { const e = preview.s.eng, up = clamp(rev, 0, 1), r = e.idle + (e.redline - e.idle) * up; if (rev > 0) snd.engineSound(r, up, 0); else snd.quiet(); preview.m.userData.eng.position.x = preview.m.userData.ex + (rev > 0 ? Math.sin(clock * 90) * .004 * (e.vib + .1) : 0); } draw(shop, cam); return;
  }
  cam.clearViewOffset();
  if (!paused) {
    const inp = mode === 'drive' ? input(dt) : { throttle: 0, brake: 0, steer: 0 }; acc = Math.min(acc + dt, .1); while (acc >= DT) { tick(inp); acc -= DT; } pressed.clear();
    for (const o of others) { poseGround(o.mesh, o.s, o.spec, dt); if (Math.hypot(o.s.x - me.x, o.s.z - me.z) < 90) dustFor(o.s, o.spec, dt); }
    if (mode === 'drive') {
      poseGround(mesh, me, spec, dt); mesh.visible = true; dustFor(me, spec, dt); snd.engineSound(me.rpm, inp.throttle, me.slide, me.health > 0); keepHealth();
      if (me.health <= 0 && !deadTold) { deadTold = true; for (let i = 0; i < 25; i++) puff(me.x + Math.random() - .5, me.y + .5 + Math.random(), me.z + Math.random() - .5, i % 2 ? '#2c2c2e' : '#8a8a8a', 1.6); snd.thud(14); shake = .5; }
      if (me.y < -.6) { toast('Fished out of the sea'); resetKart(); }
      for (const j of world.junk) { if (j.back) { if (clock > j.back) { j.back = 0; j.g.visible = true; } continue; } if (Math.abs(j.x - me.x) < 60) j.g.rotation.y = clock; if (!race && Math.hypot(j.x - me.x, j.z - me.z) < 2.2) { save.stock[j.kind] += j.kg; j.back = clock + 240; j.g.visible = false; toast(`+${j.kg} kg ${j.kind === 'exotic' ? 'exotics' : j.kind}`); snd.blip(740, .1); persist(); } }
      if (race?.me.done) { if ((doneT += dt) > 2) { doneT = 0; endRace(); } } else doneT = 0; hud(dt);
    }
    for (let i = 0; i < DN; i++) { const p = puffs[i]; if (p.life <= 0) continue; p.life -= dt * 1.3; p.x += p.vx * dt; p.z += p.vz * dt; p.y += dt * .9; const s = Math.max(0, p.s * (1.2 - p.life) * 1.3 * Math.min(1, p.life * 3)); M4.makeRotationFromQuaternion(cam.quaternion).scale(tmp.set(s, s, s)).setPosition(p.x, p.y, p.z); dust.setMatrixAt(i, M4); dust.instanceMatrix.needsUpdate = true; }
  }
  if (mode === 'title') { const a = clock * .035 + 2.4, x = Math.sin(a) * 250, z = Math.cos(a) * 250; cam.position.set(x, 62, z); cam.fov = 55; cam.lookAt(-x * .35, 22, -z * .35); world.follow(tmp.set(0, 8, 0)); if (mesh) mesh.visible = false; }
  else {
    const sn = Math.sin(me.heading), cs = Math.cos(me.heading), sp = Math.abs(me.u), back = 4.3 + spec.L * .6 + sp * .025; shake = Math.max(0, shake - dt * 1.2);
    if (camMode === 2) { cam.position.set(me.x + sn * .15, me.y + 1.15 + spec.design.ride, me.z + cs * .15); look.set(me.x + sn * 12, me.y + .7 + mesh.rotation.x * -12, me.z + cs * 12); }
    else { const b = camMode ? back * 1.7 : back * .86; tmp.set(me.x - sn * b, me.y + (camMode ? 3.6 : 1.85), me.z - cs * b); tmp.y = Math.max(tmp.y, ter.height(tmp.x, tmp.z) + .8); cp.lerp(tmp, 1 - Math.exp(-dt * 9)); if (cp.distanceTo(tmp) > 14) cp.copy(tmp); cam.position.copy(cp); look.set(me.x + sn * 2.5, me.y + 1, me.z + cs * 2.5); }
    if (!paused) cam.position.y += (Math.random() - .5) * (shake * .4 + (ter.surface(me.x, me.z) === 'road' ? 0 : sp * .0006)); cam.fov = 62 + Math.min(20, sp * .32); cam.lookAt(look); world.follow(tmp.set(me.x, me.y, me.z));
    lights.forEach((l, i) => { const o = i ? .3 : -.3; l.position.set(me.x + cs * o + sn * 1.1, me.y + .7, me.z - sn * o + cs * 1.1); l.target.position.set(me.x + cs * o * 3 + sn * 16, me.y, me.z - sn * o * 3 + cs * 16); });
  }
  cam.updateProjectionMatrix(); world.lod(cam.position); draw(island, cam);
}
const up = new T.Vector3(), fw = new T.Vector3(), rt = new T.Vector3(), basis = new T.Matrix4(), want = new T.Quaternion();
function poseGround(m, s, sp, dt) { // tilt the kart to the slope under it
  const e = .9, nx = ter.height(s.x - e, s.z) - ter.height(s.x + e, s.z), nz = ter.height(s.x, s.z - e) - ter.height(s.x, s.z + e); if (s.air) up.set(0, 1, 0); else up.set(nx, 2 * e, nz).normalize(); fw.set(Math.sin(s.heading), 0, Math.cos(s.heading)); rt.crossVectors(up, fw).normalize(); fw.crossVectors(rt, up); want.setFromRotationMatrix(basis.makeBasis(rt, up, fw)); m.quaternion.slerp(want, 1 - Math.exp(-dt * (s.air ? 3 : 22))); poseKart(m, s, sp, dt, clock);
}

$('looks').innerHTML = lookButtons(); setLook(save.look); size(); fitKart(); spawnGarage(); toTitle(); requestAnimationFrame(frame); requestAnimationFrame(() => $('fade').classList.add('off'));
addEventListener('pagehide', persist); setInterval(() => { if (mode === 'drive') persist(); }, 10000);
if (location.hash === '#debug') window.game = { save, garage, thumb, startRace, enterGarage, drive, setLook, get me() { return me; }, set me(v) { me = v; }, get race() { return race; }, ter, world, gl, tick, testDrive, get testing() { return testing; }, get report() { return report; }, get mode() { return mode; }, snapCam };

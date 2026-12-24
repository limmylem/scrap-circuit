// Draws the island and everything standing on it.
import * as T from './vendor/three.module.js';
import { HALF, CELL, N, GARAGE, rng, noise } from './sim/terrain.js';
import { EVENTS } from './sim/race.js';
import { KITS, Batch, mtx, grained } from './kit.js';
const C = c => new T.Color(c);

export function makeWorld(scene, ter) {
  const w = { solids: new Map(), junk: [], gates: [] }, R = rng(4242), themed = [];
  const key = (x, z) => (x / 24 | 0) + ',' + (z / 24 | 0);
  const solid = o => { const r = o.r || Math.max(o.hw, o.hd); const seen = new Set(); for (const dx of [-r, 0, r]) for (const dz of [-r, 0, r]) { const k = key(o.x + dx + 2400, o.z + dz + 2400); if (!seen.has(k)) { seen.add(k); if (!w.solids.has(k)) w.solids.set(k, []); w.solids.get(k).push(o); } } };
  w.near = (x, z) => { const out = new Set(); for (const dx of [-3, 3]) for (const dz of [-3, 3]) for (const o of w.solids.get(key(x + dx + 2400, z + dz + 2400)) || []) out.add(o); return out; };

  // Terrain in chunks, so off-screen land is skipped.
  const chunks = [], S = 50; const landMat = grained(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  for (let cj = 0; cj < N - 1; cj += S) for (let ci = 0; ci < N - 1; ci += S) {
    const p = [], ix = [], m = S + 1; for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) { const a = ci + i, b = cj + j; p.push(a * CELL - HALF, ter.H[b * N + a], b * CELL - HALF); if (i < S && j < S) { const k = j * m + i; ix.push(k, k + m, k + 1, k + 1, k + m, k + m + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setIndex(ix); g.computeVertexNormals();
    const mesh = new T.Mesh(g, landMat); mesh.receiveShadow = true; scene.add(mesh); chunks.push(g);
  }
  themed.push(t => { const L = Object.fromEntries(Object.entries(t.land).map(([k, v]) => [k, C(v)])), c = new T.Color();
    for (const g of chunks) { const p = g.attributes.position, q = g.attributes.color; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), wob = noise(x / 45, z / 45) * 30;
      c.copy(L[ter.region(x + wob, z + wob)]); if (y < 2.4) c.copy(L.beach); if (y > 105 + wob * .5) c.copy(L.peak); c.multiplyScalar(.94 + noise(x / 9, z / 9) * .07); q.setXYZ(i, c.r, c.g, c.b); } q.needsUpdate = true; } });

  const sea = new T.Mesh(new T.CircleGeometry(4200, 48).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ roughness: .25, metalness: .1 })); sea.position.y = .2; scene.add(sea); themed.push(t => sea.material.color.set(t.water));

  // Roads: ribbons laid just above the graded ground.
  const roadM = { road: grained(new T.MeshStandardMaterial({ roughness: .85 })), dirt: grained(new T.MeshStandardMaterial({ roughness: 1 })), sand: grained(new T.MeshStandardMaterial({ roughness: 1 })) }, lineM = new T.MeshBasicMaterial();
  for (const m of [...Object.values(roadM), lineM]) { m.polygonOffset = true; m.polygonOffsetFactor = m === lineM ? -4 : -2; m.polygonOffsetUnits = m === lineM ? -4 : -2; }
  themed.push(t => { roadM.road.color.set(t.road); roadM.road.roughness = t.wet ? .42 : .85; roadM.road.userData.wet.value = t.wet || 0; roadM.dirt.color.set(t.dirt); roadM.sand.color.set(t.sand); lineM.color.set(t.line); });
  const ribbon = (r, off, hw, lift, m, dash) => { const p = [], ix = [], n = r.pts.length, cross = Math.max(1, Math.round(hw * 2 / 2)); for (let i = 0; i < n + (r.closed ? 1 : 0); i++) { const a = r.pts[r.closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = r.pts[r.closed ? (i + 1) % n : Math.min(n - 1, i + 1)], c = r.pts[i % n], l = Math.hypot(b.x - a.x, b.z - a.z), nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l;
      for (let k = 0; k <= cross; k++) { const o = off - hw + 2 * hw * k / cross, x = c.x + nx * o, z = c.z + nz * o; p.push(x, ter.height(x, z) + lift, z); }
      if (i && !(dash && i % 3 === 0)) for (let k = 0; k < cross; k++) { const s = cross + 1, q = (i - 1) * s + k; ix.push(q, q + s, q + 1, q + 1, q + s, q + s + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const o = new T.Mesh(g, m); m.side = T.DoubleSide; o.receiveShadow = true; scene.add(o); };
  let lay = 0; for (const r of Object.values(ter.roads)) { const lift = .05 + lay++ * .006; ribbon(r, 0, r.width / 2, lift, roadM[r.surf]); if (r.surf === 'road') { ribbon(r, 0, .11, lift + .03, lineM, true); if (r.name !== 'south' && r.name !== 'north') for (const s of [-1, 1]) ribbon(r, s * (r.width / 2 - .4), .09, lift + .03, lineM); } }

  // City blocks, stacked from storeys modelled in Blender.
  const K = KITS.world, look = {}, wm = (role, o = {}) => look[role] ||= new T.MeshStandardMaterial({ roughness: .85, vertexColors: true, ...o });
  for (const [r, o] of Object.entries({ wall: {}, wall2: {}, shade: { roughness: .25, metalness: .3 }, window: { roughness: .3 }, metal: { color: '#9aa0b5', metalness: .5, roughness: .4 }, dark: { color: '#23253a' }, trim: { color: '#fff3e2' }, paint: { color: '#ff2f62' }, accent: { color: '#35c4b0' }, trunk: {}, leaf: {}, rock: {} })) wm(r, o);
  look.lightF = new T.MeshBasicMaterial({ color: new T.Color('#ffe0a0').multiplyScalar(3) }); look.lightR = new T.MeshBasicMaterial({ color: new T.Color('#ff2038').multiplyScalar(3) }); const roofM = look.wall2;
  themed.push(t => { look.wall2.color.set(t.wall2); look.shade.color.set(t.pane); look.window.color.set(t.windows[0]); look.window.emissive.set(t.windows[0]); look.window.emissiveIntensity = t.windows[1]; look.trunk.color.set(t.trunk); look.lightF.color.set('#ffe0a0').multiplyScalar(t.night ? 3.5 : 1); });
  // Scenery is split into blocks: off-screen blocks are skipped and distant ones use a simpler model.
  const blocks = [], CELL_SIZE = 150, box3 = new T.Box3(), at3 = new T.Vector3();
  const instances = (name, at, tint, { shadow = true, remap = {}, near = 130, far = Infinity } = {}) => {
    const kinds = [name, name + '_far'].map(n => K[n] && new Batch(K).part(n, new T.Matrix4(), remap).geometries()), cells = new Map(); at.forEach((m, i) => { const k = Math.floor(m.elements[12] / CELL_SIZE) + ',' + Math.floor(m.elements[14] / CELL_SIZE); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
    for (const ids of cells.values()) { box3.makeEmpty(); for (const i of ids) box3.expandByPoint(at3.setFromMatrixPosition(at[i])); const cell = { box: box3.clone(), near, far, kinds: kinds.map((geos, lod) => geos && Object.entries(geos).map(([role, geo]) => { const im = new T.InstancedMesh(geo, look[role], ids.length); ids.forEach((id, i) => im.setMatrixAt(i, at[id])); im.computeBoundingSphere(); im.castShadow = shadow && !lod && !role.startsWith('light') && (!name.startsWith('storey') || role === 'wall'); im.receiveShadow = !lod; scene.add(im); if (tint?.[role]) themed.push(t => { ids.forEach((id, i) => im.setColorAt(i, C(tint[role](t, id)))); im.instanceColor.needsUpdate = true; }); return im; })) }; blocks.push(cell); }
  };
  w.lod = p => { for (const c of blocks) { const d = c.box.distanceToPoint(at3.set(p.x, c.box.min.y, p.z)), k = d > c.far ? -1 : d > c.near && c.kinds[1] ? 1 : 0; if (c.k !== k) { c.k = k; c.kinds.forEach((ms, i) => { if (ms) for (const m of ms) m.visible = i === k; }); } } };
  const lots = []; for (let z = -270; z <= 270; z += 25) for (let x = -270; x <= 270; x += 25) { const px = x + (R() - .5) * 6, pz = z + (R() - .5) * 6, r = Math.hypot(px, pz); if (r > 275 || Math.hypot(px - GARAGE.x, pz - GARAGE.z) < 34 || R() < .1) continue; const hw = 6 + R() * 3.5, hd = 6 + R() * 3.5; if (ter.roadDist(px, pz) < Math.max(hw, hd) * 1.15 + 3.5) continue; const h = 6 + R() * 8 + (r < 170 ? R() ** 2 * 44 : 0); lots.push({ x: px, z: pz, hw, hd, h, y: ter.height(px, pz), c: R() * 6 | 0 }); }
  const V = (x, y, z) => new T.Vector3(x, y, z);
  { const S = [[], [], []], O = [[], [], []], shop = [], roof = [], so = [];
    lots.forEach((l, i) => { const n = Math.max(1, Math.round((l.h - 4) / 3.6)), k = [l.hw * 2, 1, l.hd * 2]; l.h = 4.4 + n * 3.6; solid(l); shop.push(mtx([l.x, l.y - .1, l.z], [k[0], 4.5, k[2]])); so.push(l); roof.push(mtx([l.x, l.y + l.h, l.z], [k[0], 5, k[2]], [0, (i % 4 > 1) * Math.PI, 0])); for (let f = 0; f < n; f++) { const v = (i * 5 + f * 7 + (f >> 1)) % 3; S[v].push(mtx([l.x, l.y + 4.4 + f * 3.6, l.z], [k[0] * .985, 3.6, k[2] * .985], [0, (f + i) % 2 * Math.PI, 0])); O[v].push(l.c); } });
    S.forEach((m, v) => instances('storey' + v, m, { wall: (t, i) => t.walls[O[v][i]] }, { near: 45 })); instances('shop', shop, { accent: (t, i) => t.signs[so[i].c % 3] }, { near: 45 }); instances('roof', roof, { wall: (t, i) => t.walls[so[i].c] }, { near: 45 }); }

  // Trees, cacti and rocks.
  const plant = (n, test, name, scale, r, tint) => { const spots = []; for (let k = 0; k < n * 14 && spots.length < n; k++) { const x = (R() - .5) * 2300, z = (R() - .5) * 2300, y = ter.height(x, z); if (y < 3 || !test(x, z, y) || ter.roadDist(x, z) < 5) continue; const s = scale * (.7 + R() * .7); spots.push([x, y, z, s, R() * 6.28, R()]); solid({ x, z, r: r * s }); }
    const pick = f => (t, i) => { const c = f(t); return c[spots[i][5] * c.length | 0]; }; instances(name, spots.map(([x, y, z, s, a]) => mtx([x, y - .1, z], s, [0, a, 0])), name === 'rock' ? { rock: pick(t => [t.rock]) } : { leaf: pick(t => name === 'cactus' ? [t.cactus] : t.leaf) }, { remap: name === 'rock' ? { wall2: 'rock' } : {}, near: 60, far: name === 'rock' ? 350 : 900 }); };
  plant(1300, (x, z) => ter.region(x, z) === 'forest', 'pine', 1.5, .35);
  plant(380, (x, z) => ter.region(x, z) === 'plains', 'oak', 1.5, .35);
  plant(160, (x, z, y) => ter.region(x, z) === 'mountain' && y < 80, 'pine', 1.2, .35);
  plant(240, (x, z) => ter.region(x, z) === 'desert', 'cactus', 1.1, .4);
  plant(280, (x, z) => ['mountain', 'desert'].includes(ter.region(x, z)), 'rock', 1.5, 1);
  // Street lamps, each with a pool of light painted on the ground.
  { const at = [], pools = []; for (const [name, gap] of [['city', 8], ['south', 9], ['north', 9], ['ring', 14], ['climb', 12]]) { const r = ter.roads[name], n = r.pts.length; for (let i = 4; i < n - 1; i += gap) { const p = r.pts[i], q = r.pts[i + 1], h = Math.atan2(q.x - p.x, q.z - p.z), s = (i / gap | 0) % 2 ? 1 : -1, o = r.width / 2 + 1.1, x = p.x + Math.cos(h) * o * s, z = p.z - Math.sin(h) * o * s; if (ter.roadDist(x, z) < .6 || [...w.near(x, z)].some(b => b.hw && Math.abs(x - b.x) < b.hw + 1 && Math.abs(z - b.z) < b.hd + 1)) continue; at.push(mtx([x, ter.height(x, z), z], 1, [0, s > 0 ? h + Math.PI : h, 0])); solid({ x, z, r: .2 }); pools.push([x - Math.cos(h) * 1.6 * s, z + Math.sin(h) * 1.6 * s]); } }
    instances('lamp', at, null, { shadow: false, near: 60, far: 600 }); const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,214,150,.75)'); q.addColorStop(.45, 'rgba(255,190,120,.26)'); q.addColorStop(1, 'rgba(255,180,110,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
    const pg = new T.PlaneGeometry(15, 15, 5, 5).rotateX(-Math.PI / 2), pm = new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, fog: false }), P = [], U = [], I = []; for (const [x, z] of pools) { const o = P.length / 3, a = pg.attributes; for (let i = 0; i < a.position.count; i++) { const X = x + a.position.getX(i), Z = z + a.position.getZ(i); P.push(X, ter.height(X, Z) + .14, Z); U.push(a.uv.getX(i), a.uv.getY(i)); } for (const k of pg.index.array) I.push(o + k); }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); G.setIndex(I); const m = new T.Mesh(G, pm); m.renderOrder = 2; scene.add(m); themed.push(t => { m.visible = !!t.night; }); }

  // Painted signs, with text drawn at runtime.
  const sign = (lines, bg, fg, W = 512, H = 192) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const draw = () => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(12, 12, W - 24, H - 24); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => { let s = H / (lines.length + .9); do g.font = `${s}px Bowlby, Impact, sans-serif`; while (g.measureText(l).width > W - 60 && (s -= 3) > 10); g.fillText(l, W / 2, H * (i + .62) / (lines.length + .2)); }); t.needsUpdate = true; }; draw(); document.fonts?.load('40px Bowlby').then(draw); return new T.MeshStandardMaterial({ map: t, roughness: .8, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .28 }); };
  const post = new T.MeshStandardMaterial({ color: '#7a7d80', roughness: .6, metalness: .4 }), box = (m, x, y, z, sx, sy, sz, ry = 0) => { const o = new T.Mesh(new T.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const ADS = [['BIG TUESDAY', 'TYRES'], ['EAT AT DOTS', 'PROBABLY FINE'], ['USED PISTONS', 'SOME ROUND'], ['LOOSE BOLT?', 'CALL GUS'], ['SIGNAL PEAK', 'WATCH THE EDGE'], ['PINEWOOD', 'BRING A MAP'], ['DUNES AHEAD', 'CHECK COOLANT'], ['OIL YOU NEED', 'IS LOVE']], AC = ['#c8452c', '#1f6f74', '#e7a93a', '#33416b', '#4c7a4b'];
  const ring = ter.roads.ring; ADS.forEach((a, i) => { const k = Math.round((i + .5) / ADS.length * ring.pts.length), p = ring.pts[k], q = ring.pts[(k + 1) % ring.pts.length], h = Math.atan2(q.x - p.x, q.z - p.z), s = i % 2 ? 1 : -1, x = p.x + Math.cos(h) * 13 * s, z = p.z - Math.sin(h) * 13 * s, y = ter.height(x, z); box(sign(a, AC[i % 5], '#fff4dc'), x, y + 5, z, 9, 3.4, .25, h + s * .35); for (const o of [-3, 3]) box(post, x + Math.cos(h) * o, y + 1.6, z - Math.sin(h) * o, .25, 3.6, .25); solid({ x, z, r: 2.5 }); });

  // Your garage.
  const gy = ter.height(GARAGE.x, GARAGE.z), gx = GARAGE.x + 10, gz = GARAGE.z; const shed = new T.MeshStandardMaterial({ roughness: .8 }), door = new T.MeshStandardMaterial({ color: '#26292c', roughness: .9 }); themed.push(t => shed.color.set(t.ui.second));
  box(shed, gx, gy + 3, gz, 14, 6.4, 18); box(roofM, gx, gy + 6.5, gz, 15.4, .6, 19.4); box(door, gx - 7.02, gy + 2.1, gz, .1, 4.2, 8); box(sign(['SCRAP CIRCUIT', 'GARAGE'], '#c8452c', '#fff4dc'), gx - 7.2, gy + 7.7, gz, 11, 3.6, .3, -Math.PI / 2); solid({ x: gx, z: gz, hw: 7, hd: 9 });
  const pad = new T.Mesh(new T.RingGeometry(3.4, 4, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: .85 })); pad.position.set(GARAGE.x - 5, gy + .12, GARAGE.z); scene.add(pad); themed.push(t => pad.material.color.set(t.ui.accent)); w.pad = pad.position;

  // Start arches.
  EVENTS.forEach((ev, i) => { const r = ter.roads[ev.road], k = r.closed ? 0 : 8, p = r.pts[k], q = r.pts[k + 1], h = Math.atan2(q.x - p.x, q.z - p.z), hw = r.width / 2 + 1.2; for (const s of [-1, 1]) { const x = p.x + Math.cos(h) * hw * s, z = p.z - Math.sin(h) * hw * s; box(post, x, p.y + 2.7, z, .5, 5.6, .5, h); solid({ x, z, r: .4 }); } box(sign([ev.name.toUpperCase()], AC[i], '#fff4dc', 1024, 128), p.x, p.y + 5.9, p.z, hw * 2 + .5, 1.6, .4, h); w.gates.push({ ev, x: p.x, z: p.z }); });

  // Junk to collect.
  const jm = { steel: new T.MeshStandardMaterial({ color: '#8b9298', metalness: .6, roughness: .5 }), alloy: new T.MeshStandardMaterial({ color: '#d8dde2', metalness: .7, roughness: .3 }), exotic: new T.MeshStandardMaterial({ color: '#8a6cf0', metalness: .5, roughness: .25, emissive: '#5a3fd0', emissiveIntensity: .5 }) };
  for (let k = 0; k < 4000 && w.junk.length < 90; k++) { const x = (R() - .5) * 2100, z = (R() - .5) * 2100, rd = ter.roadDist(x, z), y = ter.height(x, z), far = rd > 40; if (y < 3 || rd < 1.5 || (rd > 14 && R() < .8) || [...w.near(x, z)].some(o => Math.hypot(o.x - x, o.z - z) < (o.r || 12) + 2)) continue; const kind = R() < (far ? .3 : .04) ? 'exotic' : R() < .35 ? 'alloy' : 'steel', kg = kind === 'exotic' ? 2 + R() * 3 | 0 : kind === 'alloy' ? 4 + R() * 7 | 0 : 8 + R() * 12 | 0;
    const g = new T.Group(); for (let i = 0; i < 5; i++) { const o = new T.Mesh(i % 2 ? new T.CylinderGeometry(.22, .22, .5, 8) : new T.BoxGeometry(.5, .35, .6), jm[kind]); o.position.set((R() - .5) * .9, .25 + i * .13, (R() - .5) * .9); o.rotation.set(R() * 3, R() * 3, R() * 3); o.castShadow = true; g.add(o); } const beam = new T.Mesh(new T.CylinderGeometry(.08, .08, 7, 6), new T.MeshBasicMaterial({ color: jm[kind].color, transparent: true, opacity: .45 })); beam.position.y = 3.8; g.add(beam); g.position.set(x, y, z); scene.add(g); w.junk.push({ x, z, kind, kg, g, back: 0 }); }

  // Sky dome, sun and fog.
  const skyM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: C('#fff') }, b: { value: C('#fff') }, s: { value: V(0, 1, 0) }, g: { value: C('#fff') } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform vec3 a,b,s,g;void main(){vec3 n=normalize(d);float h=clamp(n.y*2.2,0.,1.);vec3 c=mix(b,a,pow(h,.6));float q=max(dot(n,normalize(s)),0.);c+=g*(smoothstep(.9985,.9992,q)*.8+pow(q,40.)*.22);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' });
  const sky = new T.Mesh(new T.SphereGeometry(4000, 32, 16), skyM); scene.add(sky); w.sky = sky;
  const sun = new T.DirectionalLight('#fff', 3), hemi = new T.HemisphereLight('#fff', '#fff', 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 320 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun, sun.target, hemi); scene.fog = new T.Fog('#fff', 100, 1000);
  let dir = V(0, 1, 0);
  themed.push(t => { skyM.uniforms.a.value.set(t.sky[0]); skyM.uniforms.b.value.set(t.sky[1]); skyM.uniforms.g.value.set(t.sun[0]); dir = V(...t.sun[2]).normalize(); skyM.uniforms.s.value.copy(dir); scene.fog.color.set(t.sky[1]); [scene.fog.near, scene.fog.far] = t.fog; sun.color.set(t.sun[0]); sun.intensity = t.sun[1]; hemi.color.set(t.hemi[0]); hemi.groundColor.set(t.hemi[1]); hemi.intensity = t.hemi[2]; });
  w.follow = p => { sky.position.copy(p); const sx = Math.round(p.x / 2) * 2, sz = Math.round(p.z / 2) * 2; sun.target.position.set(sx, p.y, sz); sun.position.set(sx, p.y, sz).addScaledVector(dir, 150); };
  w.theme = t => themed.forEach(f => f(t));
  return w;
}
// Push a kart out of anything solid. Returns impact speed.
export function collide(s, w) {
  let hit = 0; const R = .65;
  for (const o of w.near(s.x, s.z)) { let nx, nz, pen;
    if (o.r) { const dx = s.x - o.x, dz = s.z - o.z, d = Math.hypot(dx, dz) || .01; pen = o.r + R - d; if (pen <= 0) continue; nx = dx / d; nz = dz / d; }
    else { const dx = s.x - o.x, dz = s.z - o.z, px = o.hw + R - Math.abs(dx), pz = o.hd + R - Math.abs(dz); if (px <= 0 || pz <= 0) continue; if (px < pz) { pen = px; nx = Math.sign(dx) || 1; nz = 0; } else { pen = pz; nx = 0; nz = Math.sign(dz) || 1; } }
    s.x += nx * pen; s.z += nz * pen; const sn = Math.sin(s.heading), cs = Math.cos(s.heading), vx = s.u * sn + s.v * cs, vz = s.u * cs - s.v * sn, vn = vx * nx + vz * nz;
    if (vn < 0) { const j = -vn * 1.3, ax = vx + nx * j, az = vz + nz * j; s.u = (ax * sn + az * cs) * .97; s.v = ax * cs - az * sn; s.r += (nx * cs - nz * sn) * vn * -.12; hit = Math.max(hit, -vn); } }
  return hit;
}

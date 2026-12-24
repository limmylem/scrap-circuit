// The workshop screens: sliders, dyno, reliability, shop and blueprints.
import { SLIDERS, CHOICES, COLOURS, SHOP, MATERIALS, STARTER, buildSpec, cleanDesign, encode, decode, missingTools, quote } from './sim/kart.js';
import { bench } from './sim/vehicle.js';
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), money = n => '$' + Math.round(n).toLocaleString('en-US');
const TABS = { engine: 'Engine', breathing: 'Air and fuel', drive: 'Drivetrain', chassis: 'Chassis', tyres: 'Tyres', body: 'Looks', shop: 'Shop', prints: 'Blueprints' };
const IDEAS = [
  { name: 'Alley Cat', note: 'Quick twin for city corners', cylinders: 2, bore: 72, stroke: 58, redline: 7200, compression: 10, cam: 248, throttle: 40, runner: 300, exhLen: 620, exhDia: 34, advance: 25, gears: 4, final: 4.4, tyreWR: 210, tyreWF: 160, wheelbase: 1.2, body: 'nose', paint: '#2f7fb8', flywheel: 2.5, radiator: .3 },
  { name: 'Thumper', note: 'One giant cylinder, all torque', cylinders: 1, bore: 108, stroke: 110, redline: 4400, compression: 9, cam: 222, throttle: 48, runner: 520, exhLen: 900, exhDia: 50, advance: 22, flywheel: 7, gears: 3, first: 2.2, final: 3, radiator: .3, tyre: 'knobby', spring: .25, ride: .22, tyreRR: .24, tyreWR: 230, wheelbase: 1.5, body: 'cage', paint: '#4c7a4b' },
  { name: 'Wasp', note: 'Tiny 14,000 rpm four', cylinders: 4, bore: 46, stroke: 34, redline: 14000, compression: 12, cam: 300, throttle: 44, runner: 165, exhLen: 330, exhDia: 26, advance: 36, valves: 4, internals: 'forged', block: 'alloy', flywheel: .8, gears: 6, first: 2.8, top: .95, final: 6.4, radiator: .4, wheelbase: 1.3, body: 'tub', paint: '#e9b13a' },
  { name: 'Sunday Best', note: 'Turbo V8 on slicks', layout: 'v', cylinders: 8, bore: 62, stroke: 50, redline: 10500, compression: 9, cam: 278, throttle: 74, runner: 220, exhLen: 500, exhDia: 36, advance: 23, valves: 4, internals: 'forged', block: 'billet', boost: .8, turbo: .4, fuel: 'ethanol', flywheel: 2, gears: 6, top: .85, final: 4, radiator: .85, wheelbase: 1.8, track: 1.5, tube: 44, tyre: 'slick', tyreWF: 230, tyreWR: 320, brakes: .9, wingF: .5, wingR: .6, body: 'nose', paint: '#c8452c' },
  { name: 'Dune Radial', note: 'Five-cylinder star on paddles', layout: 'radial', cylinders: 5, bore: 62, stroke: 52, redline: 7600, compression: 10, cam: 250, throttle: 54, runner: 300, exhLen: 600, exhDia: 34, advance: 25, internals: 'forged', gears: 5, final: 4.6, radiator: .75, wheelbase: 1.6, track: 1.5, tyre: 'paddle', tyreRR: .29, tyreRF: .22, tyreWR: 300, spring: .2, ride: .28, body: 'cage', paint: '#e2773a' },
];

export function makeGarage(save, hooks) { // hooks: preview(spec), persist(), toast(), sound(spec), leave()
  let tab = 'engine', draft = cleanDesign(save.draft || save.built), spec, stats, timer, undo = [], builtSpec = buildSpec(save.built), builtStats = bench(builtSpec);
  const set = (k, v) => { draft[k] = v; draft = cleanDesign(draft); refresh(); };
  const snap = () => { undo.push(JSON.stringify(draft)); if (undo.length > 60) undo.shift(); };

  function refresh(full) {
    save.draft = draft; spec = buildSpec(draft); hooks.preview(spec); drawStats(); drawQuote(); if (full) drawTab();
    clearTimeout(timer); timer = setTimeout(() => { stats = spec.problems.length ? null : bench(spec); drawStats(); hooks.persist(); }, 140);
  }
  function drawTab() {
    $('tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${v}</button>`).join('');
    const c = $('controls'); let h = '';
    if (tab === 'body') h += `<div class="ctl"><label class="top" for="kname">Kart name</label><input type="text" id="kname" maxlength="28" value="${esc(draft.name)}"></div>`;
    for (const [g, k, label, o] of CHOICES) if (g === tab) h += `<div class="ctl"><div class="top">${label}</div><div class="opts">${Object.entries(o).map(([id, v]) => `<button data-pick="${k}" data-v="${id}" aria-pressed="${draft[k] === id}">${v.name || v}</button>`).join('')}</div></div>`;
    for (const [g, k, label, lo, hi, st, unit, help] of SLIDERS) if (g === tab && !(k === 'vAngle' && draft.layout !== 'v') && !(k === 'turbo' && !draft.boost)) h += `<div class="ctl"><div class="top"><label for="r-${k}">${label}</label><span class="num"><input type="number" id="n-${k}" aria-label="${label}" min="${lo}" max="${hi}" step="${st}" value="${+draft[k].toFixed(3)}">${unit}</span></div><input type="range" id="r-${k}" min="${lo}" max="${hi}" step="${st}" value="${draft[k]}"><small>${help}</small></div>`;
    for (const [g, k, label] of COLOURS) if (g === tab) h += `<div class="ctl"><div class="top"><label for="c-${k}">${label}</label><input type="color" id="c-${k}" value="${draft[k]}"></div></div>`;
    if (tab === 'shop') h += `<p class="note" style="margin-top:0">Tools you own let you build new kinds of parts, as many times as you like.</p>` + [...SHOP].sort((a, b) => a.price - b.price).map(t => `<div class="item"><div><b>${t.name}</b><small>${t.info}</small></div>${save.tools.includes(t.id) ? '<b>Owned</b>' : `<button data-buy="${t.id}" ${save.cash < t.price ? 'disabled' : 'class="go"'}>${money(t.price)}</button>`}</div>`).join('') + Object.entries(MATERIALS).map(([id, m]) => `<div class="item"><div><b>${m.name}</b><small>${Math.round(save.stock[id])} kg in stock</small></div><button data-mat="${id}" ${save.cash < m.price * 10 ? 'disabled' : ''}>10 kg ${money(m.price * 10)}</button></div>`).join('');
    if (tab === 'prints') h += `<div class="row"><button id="savebp" class="go">Save this design</button><button id="copybp">Copy share code</button></div><div class="ctl" style="margin-top:14px"><label class="top" for="code">Load a share code</label><textarea id="code" rows="2" placeholder="Paste a code from a friend"></textarea><button id="loadbp" style="margin-top:6px">Load code</button></div><h3>Saved</h3>${save.prints.map((p, i) => `<div class="item"><b>${esc(p.name)}</b><div class="row"><button data-load="${i}">Load</button><button data-del="${i}" aria-label="Delete ${esc(p.name)}">Delete</button></div></div>`).join('') || '<p class="note">Nothing saved yet.</p>'}<h3 style="margin-top:20px">Ideas to start from</h3>${IDEAS.map((p, i) => `<div class="item"><div><b>${p.name}</b><small>${p.note}</small></div><button data-idea="${i}">Load</button></div>`).join('')}`;
    c.innerHTML = h;
  }
  const cmp = (a, b, f) => { const d = a - b; return Math.abs(d) < 1e-3 * Math.abs(b) || !isFinite(d) ? '' : ` <em>was ${f(b)}</em>`; };
  function drawStats() {
    const e = spec.eng, o = builtSpec.eng, hp = v => (v / 745.7).toFixed(v > 74570 ? 0 : 1), b = stats, bb = builtStats;
    const verdict = e.load < .88 ? 'Solid. It will last for many races.' : e.load < 1 ? 'Working hard. Expect regular repairs.' : e.load < 1.15 ? `Overstressed by ${e.weakest}. It wears out fast.` : `Will blow up. The problem is ${e.weakest}.`;
    $('stats').innerHTML = `<h2>${esc(draft.name)}</h2><canvas id="dyno"></canvas><dl>
      <dt>Power</dt><dd>${hp(e.peakP)} hp${cmp(e.peakP, o.peakP, hp)}</dd><dt>at</dt><dd>${e.peakPRpm.toLocaleString()} rpm</dd>
      <dt>Torque</dt><dd>${e.peakT.toFixed(0)} Nm${cmp(e.peakT, o.peakT, v => v.toFixed(0))}</dd><dt>Displacement</dt><dd>${e.cc.toFixed(0)} cc</dd>
      <dt>Total weight</dt><dd>${spec.mass.toFixed(0)} kg${cmp(spec.mass, builtSpec.mass, v => v.toFixed(0))}</dd><dt>Weight on rear</dt><dd>${(spec.rear * 100).toFixed(0)}%</dd>
      <dt>Top speed</dt><dd>${b ? b.top.toFixed(0) + ' km/h' + cmp(b.top, bb.top, v => v.toFixed(0)) : '…'}</dd><dt>0–60 km/h</dt><dd>${b ? (b.t60 ? b.t60.toFixed(1) + ' s' + cmp(b.t60, bb.t60, v => v ? v.toFixed(1) : '–') : 'never') : '…'}</dd><dt>Cornering</dt><dd>${b ? b.corner.toFixed(2) + ' g' + cmp(b.corner, bb.corner, v => v.toFixed(2)) : '…'}</dd></dl>
      <div class="stress"><h3>Stress at redline</h3>${Object.entries(e.stress).map(([k, v]) => `<div class="bar ${v >= 1 ? 'over' : ''}"><span>${k[0].toUpperCase() + k.slice(1)}</span><i><b style="width:${Math.min(100, v / 1.3 * 100)}%"></b></i></div>`).join('')}<p class="note">${verdict} Top-end power is limited by ${e.chokedBy}.</p></div>`;
    drawDyno();
  }
  function drawDyno() {
    const c = $('dyno'), k = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (!W) return; c.width = W * k; c.height = H * k; const g = c.getContext('2d'), css = getComputedStyle(document.documentElement), col = n => css.getPropertyValue(n).trim(); g.scale(k, k);
    const e = spec.eng, o = builtSpec.eng, rp = Math.max(e.redline, o.redline), pw = s => s.rpms.map((r, i) => s.torque[i] * r * Math.PI / 30 / 745.7), P = pw(e), PO = pw(o), mp = Math.max(...P, ...PO) * 1.1, mt = Math.max(...e.torque) * 1.35, X = r => 8 + r / rp * (W - 16), B = H - 20;
    g.strokeStyle = col('--line'); g.lineWidth = 1; g.fillStyle = col('--dim'); g.font = '13px Archivo'; g.textAlign = 'center'; const st = rp > 9000 ? 4000 : 2000; for (let r = st; r < rp; r += st) { g.beginPath(); g.moveTo(X(r), 0); g.lineTo(X(r), B); g.stroke(); if (X(r) < W - 24) g.fillText(r / 1000 + 'k', X(r), H - 5); }
    const line = (rs, vs, m, c2, w, dash = []) => { g.beginPath(); g.setLineDash(dash); rs.forEach((r, i) => i ? g.lineTo(X(r), B - vs[i] / m * (B - 6)) : g.moveTo(X(r), B - vs[i] / m * (B - 6))); g.strokeStyle = c2; g.lineWidth = w; g.stroke(); g.setLineDash([]); };
    line(o.rpms, PO, mp, col('--dim'), 1.5, [4, 4]); line(e.rpms, e.torque, mt, col('--second'), 2.5); line(e.rpms, P, mp, col('--accent'), 3.5);
    g.textAlign = 'left'; g.font = '700 13px Archivo'; g.fillStyle = col('--accent'); g.fillText('Power', 10, 14); g.fillStyle = col('--second'); g.fillText('Torque', 54, 14); g.fillStyle = col('--dim'); g.fillText('Installed', 104, 14);
  }
  function drawQuote() {
    const q = quote(save.built, draft, save.stock), miss = missingTools(draft, save.tools), looks = JSON.stringify(draft) !== JSON.stringify(save.built); let h, ok = true;
    if (spec.problems.length) { h = `<span class="bad">${spec.problems[0]}</span>`; ok = false; }
    else if (miss.length) { h = `<span class="bad">Needs from the shop: ${miss.map(m => m.name).join(', ')}</span>`; ok = false; }
    else if (!looks) { h = `<b>Installed on your kart</b>`; ok = false; }
    else { const u = Object.entries(q.use).filter(([, v]) => v >= .5).map(([m, v]) => `${v.toFixed(0)} kg ${MATERIALS[m].name.toLowerCase()}`).join(', '); h = `<b>${q.cash ? money(q.cash) : 'Free'}</b><br>${q.changed.length ? 'New ' + q.changed.join(', ') : 'Looks only'}${u ? `. Uses ${u} from stock.` : '.'}`; if (q.cash > save.cash) { h += ` <span class="bad">You have ${money(save.cash)}.</span>`; ok = false; } }
    $('quote').innerHTML = h; $('build').disabled = !ok; $('undo').disabled = !undo.length;
    const r = repairCost(); $('leave').textContent = 'Drive'; let rb = $('repair'); if (!rb) { rb = document.createElement('button'); rb.id = 'repair'; $('leave').before(rb); rb.onclick = () => { const c = repairCost(), full = save.cash >= c; if (full) save.cash -= c; save.health = full ? 1 : Math.max(save.health, .5); hooks.toast(full ? 'Engine repaired' : 'Patched up for free to 50%'); hooks.persist(); drawQuote(); }; }
    rb.hidden = save.health > .995; rb.textContent = `Repair ${save.cash >= r ? money(r) : 'free patch'}`; $('wallet') || $('stats').insertAdjacentHTML('beforebegin', '<div id="wallet" style="font:26px Bowlby,Impact,sans-serif;margin-bottom:10px"></div>'); $('wallet').textContent = money(save.cash);
  }
  const repairCost = () => Math.ceil((1 - save.health) * (45 + builtSpec.eng.peakP / 745.7 * 3.2));

  $('tabs').onclick = e => { const t = e.target.dataset.tab; if (t) { tab = t; drawTab(); $('controls').scrollTop = 0; } };
  $('controls').addEventListener('pointerdown', e => { if (e.target.type === 'range') snap(); });
  $('controls').addEventListener('keydown', e => { e.stopPropagation(); if (e.target.type === 'range' && e.key.startsWith('Arrow') && !e.repeat) snap(); });
  $('controls').oninput = e => { const [t, k] = [e.target.id[0], e.target.id.slice(2)]; if (e.target.id === 'kname') return set('name', e.target.value || 'Unnamed');
    if (e.target.type === 'range') { const had = !!draft.boost; set(k, +e.target.value); $('n-' + k).value = +draft[k].toFixed(3); if (k === 'boost' && had !== !!draft.boost) { const turbo = $('r-turbo'); if (!turbo) { const y = $('controls').scrollTop; e.target.closest('.ctl').insertAdjacentHTML('afterend', '<p class="note" style="margin:-8px 0 16px">Turbo size is now in this list too.</p>'); $('controls').scrollTop = y; } } } else if (t === 'c' && e.target.type === 'color') set(k, e.target.value); };
  $('controls').onchange = e => { const k = e.target.id.slice(2); if (e.target.type === 'number') { snap(); if (e.target.value !== '') set(k, +e.target.value); refresh(true); } else if (e.target.id === 'r-boost') drawTab(); hooks.sound(spec); };
  $('controls').onclick = async e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.pick) { snap(); set(d.pick, d.v); drawTab(); hooks.sound(spec); }
    else if (d.buy) { const t = SHOP.find(x => x.id === d.buy); if (save.cash >= t.price) { save.cash -= t.price; save.tools.push(t.id); hooks.toast(`Bought ${t.name}`); refresh(true); } }
    else if (d.mat) { const m = MATERIALS[d.mat]; if (save.cash >= m.price * 10) { save.cash -= m.price * 10; save.stock[d.mat] += 10; refresh(true); } }
    else if (d.load) { snap(); draft = cleanDesign(save.prints[d.load]); refresh(true); } else if (d.del) { save.prints.splice(d.del, 1); refresh(true); }
    else if (d.idea) { snap(); const { note, ...i } = IDEAS[d.idea]; draft = cleanDesign({ ...STARTER, ...i }); refresh(true); hooks.sound(spec); }
    else if (b.id === 'savebp') { save.prints.unshift({ ...draft }); save.prints.length = Math.min(save.prints.length, 200); hooks.toast('Blueprint saved'); refresh(true); }
    else if (b.id === 'copybp') { const code = encode(draft); try { await navigator.clipboard.writeText(code); hooks.toast('Share code copied'); } catch { $('code').value = code; $('code').select(); hooks.toast('Select the code below and copy it'); } }
    else if (b.id === 'loadbp') { const x = decode($('code').value); if (x) { snap(); draft = x; refresh(true); hooks.toast(`Loaded ${x.name}`); } else hooks.toast('That code is not a Scrap Circuit design'); } };
  $('undo').onclick = () => { if (undo.length) { draft = cleanDesign(JSON.parse(undo.pop())); refresh(true); } };
  $('revert').onclick = () => { snap(); draft = cleanDesign(save.built); refresh(true); };
  $('build').onclick = () => { const q = quote(save.built, draft, save.stock); if (q.cash > save.cash || spec.problems.length || missingTools(draft, save.tools).length) return; save.cash -= q.cash; for (const m in q.use) save.stock[m] -= q.use[m]; if (q.changed.includes('engine')) save.health = 1; save.built = cleanDesign(draft); builtSpec = spec; builtStats = bench(spec); hooks.toast(`${draft.name} is ready to drive`); hooks.sound(spec); refresh(true); };
  $('leave').onclick = () => hooks.leave();
  addEventListener('resize', () => { if (!$('garage').hidden) drawDyno(); });
  return { open() { builtSpec = buildSpec(save.built); builtStats = bench(builtSpec); refresh(true); }, spec: () => spec, ideas: IDEAS };
}

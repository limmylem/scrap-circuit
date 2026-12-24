// Parts the player draws: frame tubes, cam lobes and exhaust pipes. Everything here turns a drawing into numbers.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), num = v => typeof v === 'number' && Number.isFinite(v), r3 = v => Math.round(v * 1000) / 1000;

// ---- Frame. Joints are [x, z, y]: x is a share of the half width, z runs from the rear axle (0) to the front (1), y is metres up.
// A tube [i, j] exists on both sides of the kart. A tube [i, i] crosses from a joint to its mirror image.
// Joint 0 carries the front axle and joint 1 the rear axle.
export const FRAME_START = { nodes: [[.75, 1, 0], [.85, 0, 0], [1, .72, 0], [1, .3, 0]], tubes: [[0, 2], [2, 3], [3, 1], [0, 0], [1, 1], [3, 3]] };
export const FRAME_MAX = { nodes: 12, tubes: 32 };
export function cleanFrame(f) {
  if (!f || !Array.isArray(f.nodes) || !Array.isArray(f.tubes) || f.nodes.length < 2) return null;
  const nodes = f.nodes.slice(0, FRAME_MAX.nodes).map((n, i) => Array.isArray(n) && n.length === 3 && n.every(num) ? [r3(clamp(n[0], .1, 1.3)), i < 2 ? 1 - i : r3(clamp(n[1], -.15, 1.25)), r3(clamp(n[2], 0, i < 2 ? .25 : 1))] : null);
  if (nodes.includes(null)) return null;
  const seen = new Set(), tubes = [];
  for (const t of f.tubes.slice(0, 200)) { if (!Array.isArray(t)) continue; const a = Math.min(t[0], t[1]), b = Math.max(t[0], t[1]); if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b >= nodes.length || seen.has(a * 99 + b) || tubes.length >= FRAME_MAX.tubes) continue; seen.add(a * 99 + b); tubes.push([a, b]); }
  return { nodes, tubes };
}
export const halfWidth = track => .4 * clamp(track / 1.26, .75, 1.45);
const expand = (f, L, hw) => { // both sides, in metres
  const n = f.nodes.length, P = [...f.nodes.map(([x, z, y]) => [x * hw, y, z * L]), ...f.nodes.map(([x, z, y]) => [-x * hw, y, z * L])], E = [];
  for (const [a, b] of f.tubes) if (a === b) E.push([a, a + n]); else E.push([a, b], [a + n, b + n]);
  return { n, P, E };
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Real beam analysis: clamp the rear axle, twist and push the front axle, and see how far it moves.
function solveFrame(f, L, hw) {
  const { n, P, E } = expand(f, L, hw), near = P.map(() => []), length = E.reduce((t, [a, b]) => t + dist(P[a], P[b]), 0);
  for (const [a, b] of E) if (dist(P[a], P[b]) > .02) { near[a].push(b); near[b].push(a); }
  const live = new Set([1]), todo = [1]; while (todo.length) for (const q of near[todo.pop()]) if (!live.has(q)) { live.add(q); todo.push(q); }
  if (![0, n, n + 1].every(i => live.has(i))) return { length, joined: false, twist: 0, bend: 0 };
  const id = new Map(); for (const i of live) if (i !== 1 && i !== n + 1) id.set(i, id.size * 6);
  const N = id.size * 6, K = Array.from({ length: N }, () => new Float64Array(N + 2)), EI = 1, GJ = .77, EA = 7800; // for a 32 mm tube: I / A = r^2 / 2
  for (const [a, b] of E) {
    if (!live.has(a) || !live.has(b)) continue; const l = dist(P[a], P[b]); if (l <= .02) continue;
    const x = [0, 1, 2].map(i => (P[b][i] - P[a][i]) / l), up = Math.abs(x[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    let z = [x[1] * up[2] - x[2] * up[1], x[2] * up[0] - x[0] * up[2], x[0] * up[1] - x[1] * up[0]]; const zl = Math.hypot(...z); z = z.map(v => v / zl);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], R = [x, y, z];
    const k = Array.from({ length: 12 }, () => new Float64Array(12)), s = (i, j, v) => { k[i][j] = v; k[j][i] = v; };
    const ea = EA / l, gj = GJ / l, a12 = 12 * EI / l ** 3, a6 = 6 * EI / l ** 2, a4 = 4 * EI / l, a2 = 2 * EI / l;
    s(0, 0, ea); s(6, 6, ea); s(0, 6, -ea); s(3, 3, gj); s(9, 9, gj); s(3, 9, -gj);
    s(1, 1, a12); s(7, 7, a12); s(1, 7, -a12); s(1, 5, a6); s(1, 11, a6); s(5, 7, -a6); s(7, 11, -a6); s(5, 5, a4); s(11, 11, a4); s(5, 11, a2);
    s(2, 2, a12); s(8, 8, a12); s(2, 8, -a12); s(2, 4, -a6); s(2, 10, -a6); s(4, 8, a6); s(8, 10, a6); s(4, 4, a4); s(10, 10, a4); s(4, 10, a2);
    const at = i => id.get(i < 6 ? a : b);
    for (let bi = 0; bi < 4; bi++) for (let bj = 0; bj < 4; bj++) { const oi = at(bi * 3), oj = at(bj * 3); if (oi === undefined || oj === undefined) continue;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let v = 0; for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) v += R[p][i] * k[bi * 3 + p][bj * 3 + q] * R[q][j]; K[oi + (bi % 2) * 3 + i][oj + (bj % 2) * 3 + j] += v; } }
  }
  const fl = id.get(0) + 1, fr = id.get(n) + 1; K[fl][N] = 1; K[fr][N] = -1; K[fl][N + 1] = K[fr][N + 1] = 1;
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(K[r][c]) > Math.abs(K[p][c])) p = r; if (Math.abs(K[p][c]) < 1e-9) return { length, joined: false, twist: 0, bend: 0 }; [K[c], K[p]] = [K[p], K[c]];
    for (let r = c + 1; r < N; r++) { const m = K[r][c] / K[c][c]; if (m) for (let j = c; j < N + 2; j++) K[r][j] -= m * K[c][j]; } }
  const back = col => { const u = new Float64Array(N); for (let r = N - 1; r >= 0; r--) { let v = K[r][col]; for (let j = r + 1; j < N; j++) v -= K[r][j] * u[j]; u[r] = v / K[r][r]; } return u; };
  const t = back(N), w = back(N + 1), arm = 2 * f.nodes[0][0] * hw;
  return { length, joined: true, twist: arm * arm / Math.max(1e-9, t[fl] - t[fr]), bend: 1 / Math.max(1e-9, w[fl] + w[fr]) };
}
const memo = new Map();
export function frameStats(f, wheelbase, track) { // stiffness is relative to the standard frame at the same size
  const key = JSON.stringify([f, wheelbase, track]); if (memo.has(key)) return memo.get(key);
  const hw = halfWidth(track), a = solveFrame(f, wheelbase, hw), b = solveFrame(FRAME_START, wheelbase, hw);
  const out = { length: a.length, joined: a.joined, stiff: a.joined ? clamp((a.twist / b.twist) ** .7 * (a.bend / b.bend) ** .3, .02, 12) : .02, standard: b.length };
  if (memo.size > 400) memo.clear(); memo.set(key, out); return out;
}

// ---- Cam lobe: valve lift at seven points across the opening, 0 to 1.
export const CAM_START = [.146, .5, .854, 1, .854, .5, .146];
export const cleanCam = c => Array.isArray(c) && c.length === 7 && c.every(num) ? c.map(v => r3(clamp(v, 0, 1))) : null;
export function camStats(c) {
  if (!c) return { area: 1, steep: 1, ends: 1, lean: 0 };
  const sum = c.reduce((t, v) => t + v, 0), pts = [0, ...c, 0]; let steep = 0; for (let i = 1; i < 9; i++) steep = Math.max(steep, Math.abs(pts[i] - pts[i - 1]));
  return { area: sum / 4, steep: steep / .354, ends: (c[0] + c[6]) / .292, lean: sum ? c.reduce((t, v, i) => t + v * (i - 3), 0) / sum / 3 : 0 };
}

// ---- Exhaust: side view points [back, up] in metres. The pipe starts at the engine, at [0, 0].
export const PIPE_START = [[.2, -.12], [.5, -.1], [.8, .02]];
export const cleanPipe = p => Array.isArray(p) && p.length >= 1 && p.length <= 6 && p.every(q => Array.isArray(q) && q.length === 2 && q.every(num)) ? p.map(([x, y]) => [r3(clamp(x, -.4, 1.2)), r3(clamp(y, -.3, .9))]) : null;
export function pipeLine(p, per = 12) { // smooth curve through the points
  const q = [[0, 0], ...p], g = i => q[clamp(i, 0, q.length - 1)], out = [];
  for (let i = 0; i < q.length - 1; i++) for (let k = 0; k < per; k++) { const t = k / per, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); }
  out.push(q.at(-1)); return out;
}
export function pipeStats(p, dia) { // length in mm, and the flow lost in tight bends
  const l = pipeLine(p); let len = 0, loss = 0;
  for (let i = 1; i < l.length; i++) { const ds = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); len += ds; if (i > 1 && ds > 1e-5) { const a = Math.atan2(l[i][1] - l[i - 1][1], l[i][0] - l[i - 1][0]) - Math.atan2(l[i - 1][1] - l[i - 2][1], l[i - 1][0] - l[i - 2][0]), th = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); loss += th * Math.min(1, dia / 1000 * th / ds) * .22; } }
  return { len: clamp(len * 1000, 250, 1600), loss, flow: 1.03 / (1 + loss) };
}

// ---- Decals: { s: shape, v: view, x, y, z: size, r: turn, c: colour, t: text }
export const SHAPES = { circle: 'Circle', bar: 'Stripe', star: 'Star', bolt: 'Bolt', flame: 'Flame', check: 'Checks', text: 'Text' };
export const VIEWS = { left: 'Left side', right: 'Right side', top: 'Top' };
export const DECAL_MAX = 16;
export const cleanDecals = a => (Array.isArray(a) ? a : []).slice(0, DECAL_MAX).filter(q => q && Object.hasOwn(SHAPES, q.s) && Object.hasOwn(VIEWS, q.v) && [q.x, q.y, q.z, q.r].every(num) && /^#[0-9a-f]{6}$/i.test(q.c)).map(q => ({ s: q.s, v: q.v, x: r3(clamp(q.x, 0, 1)), y: r3(clamp(q.y, 0, 1)), z: r3(clamp(q.z, .03, 1)), r: r3(q.r % 360), c: q.c, ...(q.s === 'text' ? { t: String(q.t ?? '7').slice(0, 10) } : {}) }));

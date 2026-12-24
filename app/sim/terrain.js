// The island: height, ground type and roads, baked to a 5 m grid from a fixed seed.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
export const HALF = 1250, CELL = 5, N = 501;
export const GARAGE = { x: 22, z: 40 };

export const ROADS = {
  ring:   { surf: 'road', closed: true, width: 12, pts: [[0, 380], [-280, 520], [-600, 430], [-760, 250], [-780, 60], [-640, -330], [-260, -470], [150, -430], [560, -420], [800, -60], [790, 130], [720, 330], [380, 520]] },
  city:   { surf: 'road', closed: true, width: 13, pts: [[0, 220], [110, 215], [195, 150], [130, 60], [215, -30], [180, -150], [60, -205], [-40, -140], [-150, -190], [-215, -70], [-130, 20], [-205, 130], [-110, 215]] },
  south:  { surf: 'road', width: 12, pts: [[0, 380], [8, 300], [0, 220], [4, 140], [0, 60], [0, -30], [-20, -90], [-40, -140]] },
  north:  { surf: 'road', width: 12, pts: [[60, -205], [100, -300], [150, -430]] },
  climb:  { surf: 'road', width: 10, pts: [[150, -430], [215, -520], [110, -575], [-50, -560], [-160, -630], [-60, -690], [110, -665], [190, -735], [90, -800], [-30, -775], [-20, -850]] },
  desert: { surf: 'sand', closed: true, width: 15, pts: [[830, -50], [900, -170], [1010, -110], [955, 30], [1035, 165], [960, 320], [865, 300], [900, 170], [860, 60]] },
  forest: { surf: 'dirt', closed: true, width: 12, pts: [[-825, 50], [-880, -100], [-1000, -60], [-945, 100], [-1020, 240], [-930, 365], [-830, 320], [-885, 210]] },
  dlink:  { surf: 'dirt', width: 9, pts: [[800, -60], [830, -50]] },
  test:   { surf: 'road', closed: true, width: 11, pts: [[392, -20], [452, -100], [560, -96], [620, -30], [585, 40], [520, 35], [500, 95], [560, 160], [500, 225], [410, 190], [385, 90]] },
  flink:  { surf: 'dirt', width: 9, pts: [[-780, 60], [-825, 50]] },
};

function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; }
export function rng(seed) { return () => (seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) / 2147483647; }

export function region(x, z) {
  if (Math.hypot(x, z) < 290) return 'city';
  if (z < -470 && Math.abs(x) < 480) return 'mountain';
  if (x > 660) return 'desert';
  if (x < -560) return 'forest';
  return 'plains';
}
function raw(x, z) {
  const r = Math.hypot(x, z);
  let h = 9 + noise(x / 190, z / 190) * 7 + noise(x / 60 + 9, z / 60) * 2.2;
  h += 150 * Math.exp(-((x / 260) ** 2) - (((z + 800) / 210) ** 2)) * (1 + noise(x / 70, z / 70 + 5) * .16);
  const de = smooth((x - 660) / 160); h += de * (Math.sin(x / 26 + noise(x / 90, z / 90) * 3 + z / 60) * 3.2 + 2);
  const fo = smooth((-x - 560) / 160); h += fo * (noise(x / 40, z / 40 + 30) * 4 + 5);
  h = mix(8, h, smooth((r - 235) / 130));
  return mix(h, -14, smooth((Math.max(r, Math.max(Math.abs(x), Math.abs(z))) - 1075) / 150));
}

function spline(pts, closed) { // evenly spaced points, about 4 m apart
  const out = [], n = pts.length, g = i => pts[closed ? (i + n) % n : clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let t = 0; t < 1; t += .02) {
    const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], q = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    out.push([q(0), q(1)]);
  }
  out.push(closed ? out[0] : pts[n - 1]);
  let len = 0; const cum = [0]; for (let i = 1; i < out.length; i++) cum.push(len += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  const m = Math.max(2, Math.round(len / 4)), res = []; let j = 0;
  for (let i = 0; i < (closed ? m : m + 1); i++) { const s = i / m * len; while (j < cum.length - 2 && cum[j + 1] < s) j++; const t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1); res.push({ x: mix(out[j][0], out[j + 1][0], t), z: mix(out[j][1], out[j + 1][1], t) }); }
  return res;
}

export function makeTerrain() {
  const H = new Float32Array(N * N), RD = new Float32Array(N * N).fill(99), RS = new Uint8Array(N * N);
  const at = (i, j) => j * N + i;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[at(i, j)] = raw(i * CELL - HALF, j * CELL - HALF);
  const bil = (A, x, z) => { const fx = clamp((x + HALF) / CELL, 0, N - 1.001), fz = clamp((z + HALF) / CELL, 0, N - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = at(i, j);
    // Same triangle split as the rendered mesh, so wheels sit exactly on the ground.
    return u + v < 1 ? A[k] + (A[k + 1] - A[k]) * u + (A[k + N] - A[k]) * v : A[k + N + 1] + (A[k + N] - A[k + N + 1]) * (1 - u) + (A[k + 1] - A[k + N + 1]) * (1 - v); };
  const roads = {}; let id = 0;
  for (const name in ROADS) {
    const R = ROADS[name], pts = spline(R.pts, R.closed), n = pts.length, old = RD.slice(), h0 = H.slice(); id++;
    pts.forEach(p => { p.y = bil(H, p.x, p.z); p.pin = bil(old, p.x, p.z) < 7; });
    for (let k = 0; k < (name === 'climb' ? 1800 : 90); k++) { const y = pts.map(p => p.y); pts.forEach((p, i) => { if (p.pin) return; const a = R.closed ? (i - 1 + n) % n : Math.max(0, i - 1), b = R.closed ? (i + 1) % n : Math.min(n - 1, i + 1); p.y = (y[a] + y[b] + y[i]) / 3; }); }
    const hw = R.width / 2, best = new Float32Array(N * N).fill(1e9), by = new Float32Array(N * N), wt = new Float32Array(N * N), reach = 26;
    for (const p of pts) { const ci = Math.round((p.x + HALF) / CELL), cj = Math.round((p.z + HALF) / CELL), c = Math.ceil(reach / CELL) + 1;
      for (let j = Math.max(0, cj - c); j <= Math.min(N - 1, cj + c); j++) for (let i = Math.max(0, ci - c); i <= Math.min(N - 1, ci + c); i++) { const d = Math.hypot(i * CELL - HALF - p.x, j * CELL - HALF - p.z), k = at(i, j); const w = 1 / (d * d + 2) ** 2; by[k] += p.y * w; wt[k] += w; if (d < best[k]) best[k] = d; } }
    for (let k = 0; k < N * N; k++) { if (best[k] > reach) continue; const w = (1 - smooth((best[k] - hw - 4) / (reach - hw - 4))) * smooth((old[k] - 3) / 9); H[k] = mix(h0[k], by[k] / wt[k], w); const edge = best[k] - hw; if (edge < RD[k]) { RD[k] = edge; RS[k] = id; } }
    roads[name] = { ...R, name, pts, len: n * 4 };
  }
  for (const r of Object.values(roads)) r.pts.forEach(p => { p.y = bil(H, p.x, p.z); });
  const list = [null, ...Object.values(roads)];
  const height = (x, z) => bil(H, x, z);
  const roadDist = (x, z) => bil(RD, x, z);  // metres outside the road edge, negative on it
  const surface = (x, z) => {
    if (roadDist(x, z) < .4) { const i = Math.round((x + HALF) / CELL), j = Math.round((z + HALF) / CELL); return list[RS[at(clamp(i, 0, N - 1), clamp(j, 0, N - 1))] || 1].surf; }
    const g = region(x, z); return g === 'city' ? 'road' : g === 'desert' || height(x, z) < 1.6 ? 'sand' : g === 'mountain' ? 'dirt' : 'grass';
  };
  const ambient = (x, z) => ({ city: 22, plains: 22, forest: 16, desert: 44, mountain: 4 })[region(x, z)];
  return { H, roads, height, roadDist, surface, ambient, region };
}

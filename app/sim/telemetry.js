// Records a race and explains where the time went.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function makeLog(race) {
  const times = new Map(race.racers.map(r => [r, []])), mine = [], me = race.racers.find(r => r.me); let sum = null, n = 0;
  const log = { times, mine, update() {
    if (race.countdown > 0) return;
    for (const r of race.racers) { const t = times.get(r); while (t.length <= r.prog && t.length <= race.total) t.push(race.time); }
    if (!me || me.done) return;
    const s = me.s, sp = me.spec, last = s.gear === sp.ratios.length - 1, now = { u: Math.abs(s.u), rpm: s.rpm, temp: s.temp, slip: s.slip, slide: s.slide, gas: me.gas || 0, brake: me.brk || 0, limit: s.rpm > sp.eng.redline * .985 && last ? 1 : 0, flat: s.charge < .04 && sp.eng.eTorque ? 1 : 0, sick: s.health < .3 ? 1 : 0, off: race.offRoad?.(s) ? 1 : 0 };
    sum ||= Object.fromEntries(Object.keys(now).map(k => [k, 0])); for (const k in now) sum[k] += now[k]; n++;
    if (me.prog >= mine.length) { const avg = {}; for (const k in sum) avg[k] = sum[k] / n; while (mine.length <= Math.min(me.prog, race.total - 1)) mine.push(avg); sum = null; n = 0; }
  } };
  return log;
}
const ADVICE = { // what happened, what to do, and which assembly to look at
  sick: ['Your engine was failing', 'Fit stronger rods and bearings, or a gentler engine computer.', 'engine'],
  flat: ['Your battery ran flat', 'Fit more battery cells, or a smaller motor.', 'battery'],
  hot: ['Your engine overheated and lost power', 'Fit a bigger radiator, and place it where nothing blocks its air.', 'radiator'],
  spin: ['Your driven wheels were spinning', 'Try grippier or wider driven tyres, or move weight over them.', 'wheels'],
  limit: ['You were stuck at the rev limit in top gear', 'Fit a taller final drive.', 'gearbox'],
  off: ['You were off the track', 'Brake a little sooner there, or fit grippier tyres.', 'wheels'],
  brake: ['You spent longer on the brakes than your rival', 'Bigger discs, better pads and grippier tyres let you brake later.', 'brakes'],
  grip: ['You were slower through the corners', 'Try grippier tyres, a better balance of weight, or a wing.', 'wheels'],
  drag: ['You ran out of top speed', 'Add power, or cut drag with smaller wings, narrower tyres or a nose cone.', 'body'],
  power: ['You were slower to pick up speed', 'Add power or cut weight. Better grades of most engine parts do both.', 'engine'],
};
export function analyse(race, log) {
  const me = race.racers.find(r => r.me), T = log.times, mt = T.get(me), rival = race.order().find(r => !r.me), rt = T.get(rival), N = Math.min(mt.length, rt.length, log.mine.length) - 1, w = Math.max(8, Math.round(N * .08));
  if (N < w * 2) return null;
  let at = 0, lost = -1e9; for (let i = 0; i + w <= N; i++) { const d = (mt[i + w] - mt[i]) - (rt[i + w] - rt[i]); if (d > lost) { lost = d; at = i; } }
  const win = log.mine.slice(at, at + w), avg = k => win.reduce((t, s) => t + s[k], 0) / w, vmax = Math.max(...log.mine.map(s => s.u)), hot = win.filter(s => s.temp > 114).length / w;
  const cooked = log.mine.slice(0, at + w).filter(s => s.temp > 118 && !s.sick).length > w * .5; // a dead engine usually has an earlier cause
  const cause = avg('sick') > .3 ? (cooked ? 'hot' : 'sick') : avg('flat') > .3 ? 'flat' : hot > .4 ? 'hot' : avg('off') > .3 ? 'off' : avg('slip') > .16 ? 'spin' : avg('limit') > .35 ? 'limit' : avg('brake') > .3 ? 'brake' : avg('gas') < .75 || avg('slide') > .3 ? 'grip' : avg('u') > vmax * .92 ? 'drag' : 'power';
  const [title, fix, tab] = ADVICE[cause], speed = t => t.slice(0, N + 1).map((_, i) => { const a = Math.max(0, i - 2), b = Math.min(N, i + 2); return (b - a) * 4 / Math.max(.02, t[b] - t[a]); });
  return { cause, title, fix, tab, lost, at, w, N, rival, from: at / N, to: (at + w) / N, clean: lost < .12, mine: log.mine.slice(0, N + 1), theirs: speed(rt).map(v => clamp(v, 0, 130)) };
}

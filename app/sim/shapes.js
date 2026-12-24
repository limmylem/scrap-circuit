// Decals: small drawings the player puts on the paintwork.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), num = v => typeof v === 'number' && Number.isFinite(v), r3 = v => Math.round(v * 1000) / 1000;
export const halfWidth = track => .4 * clamp(track / 1.26, .75, 1.45);
export const SHAPES = { circle: 'Circle', bar: 'Stripe', star: 'Star', bolt: 'Bolt', flame: 'Flame', check: 'Checks', text: 'Text' };
export const VIEWS = { left: 'Left side', right: 'Right side', top: 'Top' };
export const DECAL_MAX = 16;
export const cleanDecals = a => (Array.isArray(a) ? a : []).slice(0, DECAL_MAX).filter(q => q && Object.hasOwn(SHAPES, q.s) && Object.hasOwn(VIEWS, q.v) && [q.x, q.y, q.z, q.r].every(num) && /^#[0-9a-f]{6}$/i.test(q.c)).map(q => ({ s: q.s, v: q.v, x: r3(clamp(q.x, 0, 1)), y: r3(clamp(q.y, 0, 1)), z: r3(clamp(q.z, .03, 1)), r: r3(q.r % 360), c: q.c, ...(q.s === 'text' ? { t: String(q.t ?? '7').slice(0, 10) } : {}) }));

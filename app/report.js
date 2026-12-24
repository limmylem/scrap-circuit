// The race report: your speed, rpm, temperature and wheelspin along the lap, with the costliest stretch marked.
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export function drawReport(c, a) {
  const k = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = 372; c.style.height = H + 'px'; c.width = W * k; c.height = H * k; const g = c.getContext('2d'); g.scale(k, k); g.font = '600 13px Archivo'; g.lineJoin = 'round';
  const m = a.mine, X = i => i / a.N * W, rows = [['Speed', 132, s => s.u * 3.6, 'km/h'], ['Engine rpm', 70, s => s.rpm, ''], ['Temperature', 58, s => s.temp, '°C'], ['Wheelspin', 58, s => s.slip * 100, '%']]; let y = 4;
  g.fillStyle = css('--line'); if (!a.clean) g.fillRect(X(a.at), 0, X(a.w), H);
  for (const [name, h, f, unit] of rows) { const v = m.map(f), o = name === 'Speed' ? a.theirs.map(q => q * 3.6) : null, hi = Math.max(...v, ...(o || []), name === 'Wheelspin' ? 40 : name === 'Temperature' ? 125 : 1) * 1.06, lo = name === 'Temperature' ? 40 : 0, Y = q => y + h - (q - lo) / (hi - lo) * (h - 20);
    const line = (q, col, w, dash = []) => { g.setLineDash(dash); g.beginPath(); q.forEach((z, i) => i ? g.lineTo(X(i), Y(Math.max(lo, z))) : g.moveTo(X(i), Y(Math.max(lo, z)))); g.strokeStyle = col; g.lineWidth = w; g.stroke(); g.setLineDash([]); };
    if (name === 'Temperature') { g.globalAlpha = .6; line(v.map(() => 112), css('--accent'), 1.5, [2, 4]); g.globalAlpha = 1; } if (o) line(o, css('--dim'), 2, [5, 4]); line(v, name === 'Speed' ? css('--accent') : css('--second'), 2.5);
    g.fillStyle = css('--panel'); const label = `${name}, best ${Math.max(...v).toFixed(0)}${unit ? ' ' + unit : ''}`; g.globalAlpha = .75; g.fillRect(0, y, g.measureText(label).width + 8, 18); g.globalAlpha = 1; g.fillStyle = css('--ink'); g.textAlign = 'left'; g.fillText(name === 'Speed' || name === 'Engine rpm' ? label : label.replace('best', 'peak'), 2, y + 13); y += h + 14; }
}

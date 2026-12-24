// Opens the race rooms to the network. Used by "Host a room" in the game and by `npm run server`.
import http from 'node:http'; import { WebSocketServer } from 'ws'; import { Hub } from './rooms.js';
export const PORT = 4747;
export async function serve({ port = PORT, host, maxRooms, perAddress = 16 } = {}) {
  const hub = new Hub({ maxRooms }), now = () => performance.now() / 1000, from = new Map(), web = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/plain' }); r.end('Scrap Circuit race server\n'); });
  const wss = new WebSocketServer({ server: web, maxPayload: 65536, perMessageDeflate: false });
  wss.on('connection', (ws, q) => {
    const ip = q.socket.remoteAddress, n = (from.get(ip) || 0) + 1; if (n > perAddress) return ws.close(1013); from.set(ip, n); ws._socket?.setNoDelay(true);
    const conn = { send: d => { if (ws.readyState === 1) ws.send(d); }, busy: () => ws.bufferedAmount > 32768 }; let count = 0, since = now(); ws.alive = true; ws.on('pong', () => { ws.alive = true; });
    ws.on('message', (d, bin) => { const t = now(); if (t - since > 1) { since = t; count = 0; } if (++count > 400) return ws.terminate(); try { hub.message(conn, bin ? new Uint8Array(d.buffer, d.byteOffset, d.length) : d.toString(), t); } catch (e) { console.error('message failed:', e.message); } });
    ws.on('close', () => { from.set(ip, from.get(ip) - 1); if (!from.get(ip)) from.delete(ip); hub.closed(conn, now()); }); ws.on('error', () => {});
  });
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, 5000), loop = setInterval(() => { try { hub.update(now()); } catch (e) { console.error('update failed:', e); } }, 8);
  await new Promise((ok, no) => { wss.on('error', no); web.once('error', no); web.listen(port, host, ok); });
  return { hub, port: web.address().port, close() { clearInterval(beat); clearInterval(loop); for (const ws of wss.clients) ws.terminate(); wss.close(); web.close(); } };
}

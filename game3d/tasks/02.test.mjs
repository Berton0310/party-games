// 02 的驗收：開手機版伺服器，丟怪網址，看它還在不在
import test from 'node:test'; import assert from 'node:assert/strict'; import net from 'node:net'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const P = 8197, wait = t => new Promise(r => setTimeout(r, t)), raw = s => new Promise(r => { let o = ''; const c = net.connect(P, 'localhost', () => c.write(s)); c.setTimeout(1500, () => c.destroy()); c.on('data', d => { o += d; c.destroy(); }); c.on('error', () => {}); c.on('close', () => r(o)); });
test('怪網址不會讓伺服器關掉', async () => {
  const s = spawn('node', [fileURLToPath(new URL('../../手機版/server.js', import.meta.url)), '--port', String(P), '--no-open'], { stdio: 'ignore' });
  try { for (let i = 0; i < 40 && !(await raw('GET / HTTP/1.1\r\nHost: x\r\n\r\n')); i++) await wait(150); assert.match(await raw('GET // HTTP/1.1\r\nHost: x\r\n\r\n'), /^HTTP\/1\.1 400/); await raw('GET // HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==\r\nSec-WebSocket-Version: 13\r\n\r\n'); await wait(200); assert.equal(s.exitCode, null, '伺服器關掉了'); assert.match(await raw('GET / HTTP/1.1\r\nHost: x\r\n\r\n'), /^HTTP\/1\.1 200/); } finally { s.kill(); }
});

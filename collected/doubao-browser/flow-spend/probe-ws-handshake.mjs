// Raw TCP WebSocket handshake probe against a CDP daemon/port.
// Usage: CDP_HOST=127.0.0.1 CDP_PORT=9222 node probe-ws-handshake.mjs
import net from 'node:net';
import crypto from 'node:crypto';
const HOST = process.env.CDP_HOST || '127.0.0.1';
const PORT = Number(process.env.CDP_PORT || '9222');
const key = crypto.randomBytes(16).toString('base64');
const paths = ['/', '/devtools/browser', '/devtools/page/x', '/devtools/browser/abc'];
for (const p of paths) {
  await new Promise((resolve) => {
    const s = net.connect(PORT, HOST);
    let buf = '';
    s.on('connect', () => {
      s.write(`GET ${p} HTTP/1.1\r\nHost: ${HOST}:${PORT}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
    });
    s.on('data', d => { buf += d.toString('latin1'); });
    s.on('close', () => { console.log('PATH', p, '=>', JSON.stringify(buf.slice(0, 400))); resolve(); });
    s.on('error', e => { console.log('PATH', p, 'ERR', e.message); resolve(); });
    setTimeout(() => { s.destroy(); console.log('PATH', p, 'TIMEOUT', JSON.stringify(buf.slice(0,200))); resolve(); }, 4000);
  });
}
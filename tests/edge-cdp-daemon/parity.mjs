// parity.mjs — compare browser port (65206, direct) vs daemon (9222) behaviors
import net from 'node:net';
import crypto from 'node:crypto';

const BROWSER = Number(process.env.BROWSER_PORT || 65206);
const DAEMON = Number(process.env.DAEMON_PORT || 9222);
const UUID = process.env.BROWSER_UUID || '';
if (!UUID) { console.error('Set BROWSER_UUID (browser endpoint id)'); process.exit(2); }

function rawHandshake(port, path, extraHeaders = '') {
  return new Promise((resolve) => {
    const key = crypto.randomBytes(16).toString('base64');
    const s = net.connect(port, '127.0.0.1');
    let data = '';
    s.on('connect', () => {
      s.write(
        `GET ${path} HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n${extraHeaders}\r\n`
      );
    });
    s.on('data', (d) => {
      data += d.toString('latin1');
      resolve(data.split('\r\n')[0] + ' | ' + (data.match(/Sec-WebSocket-Accept:.*/i) || [''])[0] + ' | len=' + data.length);
      s.destroy();
    });
    s.on('error', (e) => resolve('ERR ' + e.message));
    s.on('end', () => resolve('END ' + JSON.stringify(data.slice(0, 200))));
    setTimeout(() => { resolve('TIMEOUT ' + JSON.stringify(data.slice(0, 200))); s.destroy(); }, 3000).unref();
  });
}

console.log('== WS handshake with Origin: http://evil.com ==');
for (const [name, port] of [['browser', BROWSER], ['daemon', DAEMON]]) {
  console.log(name.padEnd(8), await rawHandshake(port, `/devtools/browser/${UUID}`, 'Origin: http://evil.com\r\n'));
}
console.log('== WS handshake no Origin ==');
for (const [name, port] of [['browser', BROWSER], ['daemon', DAEMON]]) {
  console.log(name.padEnd(8), await rawHandshake(port, `/devtools/browser/${UUID}`));
}
console.log('== WS handshake bad Host (DNS rebinding style) ==');
for (const [name, port] of [['browser', BROWSER], ['daemon', DAEMON]]) {
  const key = crypto.randomBytes(16).toString('base64');
  const res = await new Promise((resolve) => {
    const s = net.connect(port, '127.0.0.1');
    let data = '';
    s.on('connect', () => s.write(`GET /devtools/browser/${UUID} HTTP/1.1\r\nHost: evil.example:${port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`));
    s.on('data', (d) => { data += d.toString('latin1'); resolve(data.split('\r\n')[0]); s.destroy(); });
    s.on('error', (e) => resolve('ERR ' + e.message));
    setTimeout(() => { resolve('TIMEOUT ' + JSON.stringify(data.slice(0, 80))); s.destroy(); }, 3000).unref();
  });
  console.log(name.padEnd(8), res);
}

console.log('== HTTP keep-alive: two requests on one connection ==');
for (const [name, port] of [['browser', BROWSER], ['daemon', DAEMON]]) {
  const res = await new Promise((resolve) => {
    const s = net.connect(port, '127.0.0.1');
    let data = '';
    s.on('connect', () => {
      s.write(`GET /json/version HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\n\r\n`);
      setTimeout(() => s.write(`GET /json/version HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nConnection: close\r\n\r\n`), 300);
    });
    s.on('data', (d) => (data += d.toString('latin1')));
    s.on('close', () => resolve(`responses=${(data.match(/HTTP\/1\.1/g) || []).length} closed`));
    setTimeout(() => { resolve(`responses=${(data.match(/HTTP\/1\.1/g) || []).length} open(kept alive)`); s.destroy(); }, 2500).unref();
  });
  console.log(name.padEnd(8), res);
}
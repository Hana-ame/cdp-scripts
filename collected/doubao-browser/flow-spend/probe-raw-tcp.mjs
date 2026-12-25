// Raw TCP probe: send one CDP JSON-RPC line without a WebSocket handshake.
// Usage: CDP_HOST=127.0.0.1 CDP_PORT=9222 node probe-raw-tcp.mjs
import net from 'node:net';
const HOST = process.env.CDP_HOST || '127.0.0.1';
const PORT = Number(process.env.CDP_PORT || '9222');
await new Promise((resolve) => {
  const s = net.connect(PORT, HOST);
  let buf = Buffer.alloc(0);
  s.on('connect', () => {
    console.log('TCP connected');
    s.write(JSON.stringify({id:1, method:'Target.getTargets', params:{}}) + '\n');
  });
  s.on('data', d => { buf = Buffer.concat([buf, d]); console.log('DATA', JSON.stringify(d.toString('utf8').slice(0,500))); });
  s.on('close', () => { console.log('CLOSE, total', buf.length); resolve(); });
  s.on('error', e => { console.log('ERR', e.message); resolve(); });
  setTimeout(() => { console.log('timeout, total', buf.length); s.destroy(); resolve(); }, 4000);
});
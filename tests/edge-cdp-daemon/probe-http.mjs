// probe.mjs — compare HTTP surface of daemon (9222) and browser debug port (65206)
import net from 'node:net';

const PORTS = { browser: Number(process.env.BROWSER_PORT || 65206), daemon: Number(process.env.DAEMON_PORT || 9222) };
const reqs = [
  ['GET', '/'],
  ['GET', '/json/version'],
  ['GET', '/json'],
  ['GET', '/json/list'],
  ['GET', '/json/protocol'],
  ['GET', '/json/new?url=about:blank'],
  ['PUT', '/json/new?url=about:blank'],
  ['GET', '/json/activate/DEADBEEF'],
  ['GET', '/json/close/DEADBEEF'],
  ['GET', '/devtools/browser'],
  ['GET', '/json/version?x=1'],
  ['OPTIONS', '/json/version'],
];

function raw(port, method, path) {
  return new Promise((resolve) => {
    const s = net.connect(port, '127.0.0.1');
    let data = '';
    s.on('connect', () => {
      s.write(`${method} ${path} HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    });
    s.on('data', (d) => (data += d.toString('latin1')));
    s.on('end', () => resolve(data));
    s.on('error', (e) => resolve('ERR ' + e.message));
    s.setTimeout(5000, () => { s.destroy(); resolve('TIMEOUT'); });
  });
}

function summarize(rawResp) {
  if (rawResp.startsWith('ERR') || rawResp === 'TIMEOUT') return rawResp;
  const [head, ...rest] = rawResp.split('\r\n\r\n');
  const lines = head.split('\r\n');
  const status = lines[0];
  const len = lines.find((l) => /^content-length:/i.test(l)) || '';
  const body = rest.join('\r\n\r\n');
  return `${status} | ${len.trim()} | body=${body.length} | ${JSON.stringify(body.slice(0, 80))}`;
}

for (const [method, path] of reqs) {
  for (const [name, port] of Object.entries(PORTS)) {
    const r = await raw(port, method, path);
    console.log(`${name.padEnd(7)} ${method.padEnd(7)} ${path.padEnd(32)} => ${summarize(r)}`);
  }
  console.log('---');
}
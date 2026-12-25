// dbg.mjs
import net from 'node:net';
const port = Number(process.argv[2] || 65206);
const variants = {
  'minimal': 'GET /json/version HTTP/1.1\r\nHost: 127.0.0.1:' + port + '\r\n\r\n',
  'conn-close': 'GET /json/version HTTP/1.1\r\nHost: 127.0.0.1:' + port + '\r\nConnection: close\r\n\r\n',
  'with-cl0': 'GET /json/version HTTP/1.1\r\nHost: 127.0.0.1:' + port + '\r\nConnection: close\r\nContent-Length: 0\r\n\r\n',
  'http10': 'GET /json/version HTTP/1.0\r\n\r\n',
};
for (const [name, req] of Object.entries(variants)) {
  await new Promise((resolve) => {
    const s = net.connect(port, '127.0.0.1');
    let data = '';
    s.on('connect', () => s.write(req));
    s.on('data', (d) => { data += d.toString('latin1'); });
    s.on('end', () => { console.log(name.padEnd(12), 'END', JSON.stringify(data.slice(0, 200))); resolve(); });
    s.on('close', () => { if (!data) console.log(name.padEnd(12), 'CLOSE(no data)'); resolve(); });
    s.on('error', (e) => { console.log(name.padEnd(12), 'ERR', e.message); resolve(); });
    setTimeout(() => { console.log(name.padEnd(12), 'TIMEOUT data=', JSON.stringify(data.slice(0, 200))); s.destroy(); }, 3000).unref();
  });
}
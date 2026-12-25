# -*- coding: utf-8 -*-
import io
p = r'C:\Users\<user>\DoubaoWork\chats\2026-12-23\new-chat\v2-test.mjs'
s = io.open(p, encoding='utf-8').read()

helper = r'''
function openRawWs(port, wsPath) {
  return new Promise((resolve, reject) => {
    const sock = net.connect(port, '127.0.0.1');
    const key = crypto.randomBytes(16).toString('base64');
    let buf = Buffer.alloc(0);
    let upgraded = false;
    const listeners = [];
    const stt = { sock, msgs: [], cnt: 0, send(obj) { this._writeText(JSON.stringify(obj)); }, _writeText(text) {
      const p = Buffer.from(text); const mask = crypto.randomBytes(4);
      let head;
      if (p.length < 126) head = Buffer.from([0x81, 0x80 | p.length]);
      else if (p.length < 65536) { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 0x80 | 126; head.writeUInt16BE(p.length, 2); }
      else { head = Buffer.alloc(10); head[0] = 0x81; head[1] = 0x80 | 127; head.writeBigUInt64BE(BigInt(p.length), 2); }
      const payload = Buffer.from(p); for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      sock.write(Buffer.concat([head, mask, payload]));
    } };
    sock.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      if (!upgraded) {
        const i = buf.indexOf('\r\n\r\n');
        if (i < 0) return;
        const head = buf.subarray(0, i).toString();
        buf = buf.subarray(i + 4);
        if (!head.includes(' 101 ')) { reject(new Error('handshake failed ' + head.split('\r\n')[0])); return; }
        upgraded = true;
        resolve(stt);
      }
      while (buf.length >= 2) {
        const b1 = buf[1]; const op = buf[0] & 0x0f; let len = b1 & 0x7f, off = 2;
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
        else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
        if (buf.length < off + len) return;
        const payload = buf.subarray(off, off + len);
        buf = buf.subarray(off + len);
        if (op === 1) { stt.cnt++; if (listeners.length) listeners.shift()(payload.toString('utf8')); }
      }
    });
    stt.nextText = () => new Promise((res) => listeners.push(res));
    sock.on('error', () => {});
    sock.on('connect', () => {
      sock.write(`GET ${wsPath} HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
    });
  });
}
'''

anchor = 'function wsClient(url) {'
assert s.count(anchor) == 1
s = s.replace(anchor, helper.strip('\n') + '\n\n' + anchor)

t6_start = s.index('  // ---- T6: slow client does not block others ----')
t6_end = s.index('  // ---- T7: HTTP keep-alive on client connection ----')
new_t6 = r'''  // ---- T6: slow client does not block others ----
  {
    const slow = await openRawWs(daemonPort, '/devtools/browser/mock-uuid-2');
    slow.sock.pause();
    slow.sock.resume(); // need to read the attach response (small) once
    slow.send({ id: 1, method: 'Target.attachToTarget', params: { targetId: 'T1', flatten: true } });
    const attachResp = await slow.nextText();
    const slowSid = JSON.parse(attachResp).result?.sessionId;
    slow.sock.pause(); // stop reading from now on
    let slowClosed = false;
    slow.sock.on('close', () => (slowClosed = true));
    slow.sock.on('end', () => (slowClosed = true));
    // pipeline 320 big requests without reading the responses (~96MB)
    for (let i = 2; i < 322; i++) slow.send({ id: i, method: 'Runtime.evaluate', params: { expression: '__big__' }, sessionId: slowSid });
    await sleep(200);
    const D = await wsClient(WSB);
    const rd = await D.send('Target.attachToTarget', { targetId: 'T1', flatten: true });
    const sd = rd.result?.sessionId;
    const t0 = Date.now();
    let okCount = 0;
    const N = 260;
    for (let i = 0; i < N; i++) {
      const r = await D.send('Runtime.evaluate', { expression: '__big__' }, sd);
      if (r.result?.result?.value?.length === 300000) okCount++;
    }
    const dt = Date.now() - t0;
    check(`fast client completed ${N} big responses while slow client stalled (${dt}ms)`, okCount === N, { okCount, dt });
    await sleep(300);
    // drain the slow socket: if the daemon dropped it, we get an early end and fewer than 320 responses
    let slowResp = 0;
    let slowEnded = false;
    slow.sock.on('data', () => {});
    slow.nextText = () => new Promise((res) => { const t = setTimeout(() => res(''), 400); slow.sock.once('data', () => { clearTimeout(t); res(''); }); });
    slow.sock.resume();
    await new Promise((r) => { slow.sock.on('close', r); slow.sock.on('end', r); setTimeout(r, 1500); });
    const dropped = slowClosed || slowEnded;
    check('slow client dropped by daemon before receiving all 320 responses', dropped && slow.cnt < 320, { dropped, cnt: slow.cnt, responsesSent: 320 });
    D.ws.close();
  }

'''
s = s[:t6_start] + new_t6 + s[t6_end:]
io.open(p, 'w', encoding='utf-8').write(s)
print('patched test ok')

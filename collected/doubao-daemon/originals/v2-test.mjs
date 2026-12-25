// v2-test.mjs — mock CDP browser + ownership / multi-client / slow-client / keepalive tests for the patched daemon
import http from 'node:http';
import net from 'node:net';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const EXE = 'C:\\Users\\<user>\\DoubaoWork\\chats\\2026-12-17\\new-chat-1\\edge-cdp-daemon-cpp-v2.exe';
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeMock(eventFirst) {
  const st = {
    targets: [{ targetId: 'T1', type: 'page', title: 'Mock Page', url: 'https://mock.local/' }],
    sessions: new Map(),       // sid -> targetId
    sids: [],                  // all created sids in order
    detached: [],              // sids detached via Target.detachFromTarget
    conns: 0,
    autoAttach: false,
    sock: null,
    seq: 0,
  };
  const srv = http.createServer((req, res) => {
    if (req.url.startsWith('/json/version')) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': '2' });
      res.end('{}');
    } else {
      res.writeHead(404, { 'Content-Type': 'text/html', 'Content-Length': '0' });
      res.end();
    }
  });
  srv.on('upgrade', (req, socket) => {
    st.conns++;
    const key = req.headers['sec-websocket-key'];
    const acc = crypto.createHash('sha1').update(key + GUID).digest('base64');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
    st.sock = socket;
    let buf = Buffer.alloc(0);
    socket.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 2) {
        const b0 = buf[0], b1 = buf[1];
        const op = b0 & 0x0f;
        const masked = (b1 & 0x80) !== 0;
        let len = b1 & 0x7f, off = 2;
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
        else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
        let mask = null;
        if (masked) { if (buf.length < off + 4) return; mask = buf.subarray(off, off + 4); off += 4; }
        if (buf.length < off + len) return;
        const payload = Buffer.from(buf.subarray(off, off + len));
        if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
        buf = buf.subarray(off + len);
        if (op === 1) onText(payload.toString('utf8'));
      }
    });
    socket.on('error', () => {});
  });
  function send(obj) {
    if (!st.sock) return;
    const p = Buffer.from(JSON.stringify(obj));
    let head;
    if (p.length < 126) head = Buffer.from([0x81, p.length]);
    else if (p.length < 65536) { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 126; head.writeUInt16BE(p.length, 2); }
    else { head = Buffer.alloc(10); head[0] = 0x81; head[1] = 127; head.writeBigUInt64BE(BigInt(p.length), 2); }
    st.sock.write(Buffer.concat([head, p]));
  }
  function newSession(targetId) {
    const sid = 'S' + (++st.seq);
    st.sessions.set(sid, targetId);
    st.sids.push(sid);
    return sid;
  }
  function sendAttached(sid, targetId) {
    send({ method: 'Target.attachedToTarget', params: { sessionId: sid, targetInfo: { targetId, type: 'page', title: 'Mock Page', url: 'https://mock.local/' }, waitingForDebugger: false } });
  }
  function emitConsole(sid) {
    send({ method: 'Runtime.consoleAPICalled', params: { type: 'log', args: [] }, sessionId: sid });
  }
  function onText(txt) {
    let m;
    try { m = JSON.parse(txt); } catch { return; }
    const method = m.method, p = m.params || {}, sid = m.sessionId;
    if (method !== undefined && m.id !== undefined) {
      if (sid !== undefined && !st.sessions.has(sid)) {
        send({ id: m.id, error: { code: -32001, message: 'Session with given id not found.' }, sessionId: sid });
        return;
      }
      if (method === 'Browser.getVersion') return send({ id: m.id, result: { product: 'MockEdge/2.0', protocolVersion: '1.3' } });
      if (method === 'Target.getTargets') return send({ id: m.id, result: { targetInfos: st.targets } });
      if (method === 'Target.attachToTarget') {
        const tid = p.targetId;
        if (!st.targets.some((t) => t.targetId === tid)) return send({ id: m.id, error: { code: -32000, message: 'No target with given id' } });
        const ns = newSession(tid);
        if (eventFirst) sendAttached(ns, tid);
        send({ id: m.id, result: { sessionId: ns } });
        if (!eventFirst) sendAttached(ns, tid);
        return;
      }
      if (method === 'Target.setAutoAttach') {
        st.autoAttach = !!p.autoAttach;
        send({ id: m.id, result: {} });
        if (st.autoAttach) {
          for (const t of st.targets) {
            const ns = newSession(t.targetId);
            sendAttached(ns, t.targetId);
          }
        }
        return;
      }
      if (method === 'Target.detachFromTarget') {
        if (st.sessions.has(p.sessionId)) { st.sessions.delete(p.sessionId); st.detached.push(p.sessionId); }
        return send({ id: m.id, result: {} });
      }
      if (method === 'Mock.state') {
        return send({ id: m.id, result: { conns: st.conns, sessions: [...st.sessions.keys()], sids: st.sids, detached: st.detached, autoAttach: st.autoAttach } });
      }
      if (method === 'Runtime.evaluate') {
        const expr = p.expression || '';
        if (expr === '__evt__') emitConsole(sid);
        const out = { id: m.id, result: { result: { type: 'string', value: expr === '__big__' ? 'x'.repeat(300000) : '2' } } };
        if (sid !== undefined) out.sessionId = sid;
        return send(out);
      }
      const out = { id: m.id, result: { result: { type: 'number', value: 2 } } };
      if (sid !== undefined) out.sessionId = sid;
      return send(out);
    }
  }
  return { st, srv, st_meta: true };
}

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

function wsClient(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const stt = { ws, msgs: [], pending: new Map(), id: 0 };
    stt.send = (method, params = {}, sessionId) => new Promise((res) => {
      const i = ++stt.id; stt.pending.set(i, res);
      const m = { id: i, method, params }; if (sessionId) m.sessionId = sessionId;
      ws.send(JSON.stringify(m));
      setTimeout(() => { if (stt.pending.has(i)) { stt.pending.delete(i); res({ TIMEOUT: true, id: i }); } }, 8000);
    });
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== undefined && stt.pending.has(m.id)) { stt.pending.get(m.id)(m); stt.pending.delete(m.id); }
      else stt.msgs.push(m);
    };
    ws.onopen = () => resolve(stt);
    ws.onerror = () => reject(new Error('ws connect error ' + url));
  });
}

let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log('  ok  ' + name);
  else { failures++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra).slice(0, 300) : '')); }
}

async function runSuite(eventFirst, basePort) {
  console.log(`\n===== suite eventFirst=${eventFirst} =====`);
  const mock = makeMock(eventFirst);
  const mockPort = basePort, daemonPort = basePort + 1;
  await new Promise((r) => mock.srv.listen(mockPort, '127.0.0.1', r));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cdpv2-'));
  const portFile = path.join(tmpDir, 'DevToolsActivePort');
  fs.writeFileSync(portFile, `${mockPort}\n/devtools/browser/mock-uuid-2\n`);
  const daemon = spawn(EXE, ['--port', String(daemonPort)], { env: { ...process.env, CDP_DEVTOOLS_PORT_FILE: portFile }, stdio: ['ignore', 'pipe', 'pipe'] });
  let dlog = '';
  daemon.stdout.on('data', (d) => (dlog += d));
  daemon.stderr.on('data', (d) => (dlog += d));
  for (let i = 0; i < 50 && !dlog.includes('listening'); i++) await sleep(100);
  check('daemon started', dlog.includes('listening'), dlog);

  const WSB = `ws://127.0.0.1:${daemonPort}/devtools/browser/mock-uuid-2`;

  // ---- T2: two browser clients, explicit attach ----
  {
    const A = await wsClient(WSB);
    const B = await wsClient(WSB);
    const ra = await A.send('Target.attachToTarget', { targetId: 'T1', flatten: true });
    const rb = await B.send('Target.attachToTarget', { targetId: 'T1', flatten: true });
    const s1 = ra.result?.sessionId, s2 = rb.result?.sessionId;
    check('A,B got distinct sessionIds', s1 && s2 && s1 !== s2, { ra, rb });
    await sleep(200);
    const aEvents = A.msgs.filter((m) => m.method === 'Target.attachedToTarget');
    const bEvents = B.msgs.filter((m) => m.method === 'Target.attachedToTarget');
    check('A got only its own attachedToTarget (1)', aEvents.length === 1 && aEvents[0].params.sessionId === s1, aEvents.map((e) => e.params.sessionId));
    check('B got only its own attachedToTarget (1)', bEvents.length === 1 && bEvents[0].params.sessionId === s2, bEvents.map((e) => e.params.sessionId));
    const ea = await A.send('Runtime.evaluate', { expression: '1+1' }, s1);
    check('A can use its session', ea.result?.result?.value === '2', ea);
    const eb = await A.send('Runtime.evaluate', { expression: '1+1' }, s2);
    check('A cannot use B session (rejected)', eb.error && /No session/.test(eb.error.message), eb);
    const eb2 = await B.send('Runtime.evaluate', { expression: '1+1' }, s2);
    check('B can use its session', eb2.result?.result?.value === '2', eb2);
    await A.send('Runtime.evaluate', { expression: '__evt__' }, s1);
    await sleep(200);
    check('console event for s1 goes only to A', A.msgs.some((m) => m.method === 'Runtime.consoleAPICalled' && m.sessionId === s1) && !B.msgs.some((m) => m.method === 'Runtime.consoleAPICalled'), { a: A.msgs.length, b: B.msgs.length });

    // ---- T5: page-level client attach must not leak attachedToTarget to browser clients ----
    const beforeA = A.msgs.filter((m) => m.method === 'Target.attachedToTarget').length;
    const P = await wsClient(`ws://127.0.0.1:${daemonPort}/devtools/page/T1`);
    const rp = await P.send('Runtime.evaluate', { expression: '2+2' });
    check('page client evaluate works', rp.result?.result?.value === '2' && !('sessionId' in rp), rp);
    await sleep(200);
    const afterA = A.msgs.filter((m) => m.method === 'Target.attachedToTarget').length;
    check('page attach does not leak attachedToTarget to browser clients', afterA === beforeA, { beforeA, afterA });
    P.ws.close();

    // ---- T3: auto-attach with 2 browser clients ----
    const sa = await A.send('Target.setAutoAttach', { autoAttach: true, flatten: true, waitForDebuggerOnStart: false });
    await sleep(200);
    const aAuto = A.msgs.filter((m) => m.method === 'Target.attachedToTarget').filter((e) => !e.params.sessionId.includes(s1) && !e.params.sessionId.includes(s2) && !aEvents.concat(aEvents).some((x) => x.params.sessionId === e.params.sessionId));
    check('A got auto-attach event', A.msgs.some((m) => m.method === 'Target.attachedToTarget' && m.params.sessionId === mock.st.sids[mock.st.sids.length - 1]), A.msgs.filter((m) => m.method === 'Target.attachedToTarget').length);
    const autoSidA = mock.st.sids[mock.st.sids.length - 1];
    const sb = await B.send('Target.setAutoAttach', { autoAttach: true, flatten: true, waitForDebuggerOnStart: false });
    await sleep(200);
    const autoSidB = mock.st.sids[mock.st.sids.length - 1];
    check('B got auto-attach event with new session', B.msgs.some((m) => m.method === 'Target.attachedToTarget' && m.params.sessionId === autoSidB), B.msgs.filter((m) => m.method === 'Target.attachedToTarget').map((e) => e.params.sessionId));
    const ea2 = await A.send('Runtime.evaluate', { expression: 'x' }, autoSidA);
    check('A can use its auto-attach session', ea2.result?.result?.value === '2', ea2);
    // B disables: should not be forwarded (A still wants auto attach)
    const rbOff = await B.send('Target.setAutoAttach', { autoAttach: false, flatten: true });
    await sleep(200);
    check('B disable answered locally (success, mock still autoAttach)', rbOff.result !== undefined && mock.st.autoAttach === true, { rbOff, auto: mock.st.autoAttach });
    const ea3 = await A.send('Runtime.evaluate', { expression: 'x' }, autoSidA);
    check('A auto-attach session still works after B disabled', ea3.result?.result?.value === '2', ea3);
    const raOff = await A.send('Target.setAutoAttach', { autoAttach: false, flatten: true });
    await sleep(200);
    check('A disable forwarded to mock', mock.st.autoAttach === false, mock.st.autoAttach);
    A.ws.close(); B.ws.close();
    await sleep(300);
  }

  // ---- T4: disconnect cleans up sessions ----
  {
    const snapBefore = mock.st.sids.length;
    const C = await wsClient(WSB);
    const rc = await C.send('Target.attachToTarget', { targetId: 'T1', flatten: true });
    const s3 = rc.result?.sessionId;
    await sleep(100);
    check('C attached', !!s3 && mock.st.sessions.has(s3), rc);
    C.ws.close();
    await sleep(500);
    check('C disconnect detaches its session upstream', mock.st.detached.includes(s3), { detached: mock.st.detached, sessions: [...mock.st.sessions.keys()] });
  }

  // ---- T6: slow client does not block others ----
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

  // ---- T7: HTTP keep-alive on client connection ----
  {
    const body = await new Promise((resolve) => {
      const s = net.connect(daemonPort, '127.0.0.1');
      let data = '';
      s.on('connect', () => {
        s.write(`GET /json/version HTTP/1.1\r\nHost: 127.0.0.1:${daemonPort}\r\n\r\n`);
        setTimeout(() => s.write(`GET /json/version HTTP/1.1\r\nHost: 127.0.0.1:${daemonPort}\r\nConnection: close\r\n\r\n`), 400);
      });
      s.on('data', (d) => (data += d.toString('latin1')));
      s.on('close', () => resolve(data));
      setTimeout(() => { s.destroy(); resolve(data); }, 3000).unref();
    });
    const n = (body.match(/HTTP\/1\.1 200/g) || []).length;
    check('two HTTP requests served on one kept-alive connection', n === 2, { n, sample: body.slice(0, 160) });
  }

  // ---- T8: SO_EXCLUSIVEADDRUSE: second instance cannot bind the same port ----
  {
    const connsBefore = mock.st.conns;
    const d2 = spawn(EXE, ['--port', String(daemonPort)], { env: { ...process.env, CDP_DEVTOOLS_PORT_FILE: portFile }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log2 = '';
    d2.stdout.on('data', (d) => (log2 += d));
    d2.stderr.on('data', (d) => (log2 += d));
    const code = await new Promise((r) => { d2.on('exit', (c) => r(c)); setTimeout(() => { d2.kill(); r('timeout'); }, 3000); });
    check('second instance exits with listen failed (no double bind, no new upstream conn)', code === 1 && /listen failed/.test(log2) && mock.st.conns === connsBefore, { code, log2: log2.slice(0, 200), conns: mock.st.conns, connsBefore });
  }

  // ---- T9: upstream connection count is still 1 ----
  {
    const E = await wsClient(WSB);
    const r = await E.send('Mock.state');
    check('exactly one upstream WS connection ever made', r.result?.conns === 1, r.result?.conns);
    E.ws.close();
  }

  daemon.kill();
  mock.srv.close();
  await sleep(300);
}

(async () => {
  await runSuite(true, 12010);
  await runSuite(false, 12020);
  console.log(failures === 0 ? '\nALL OK' : `\nFAILURES: ${failures}`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
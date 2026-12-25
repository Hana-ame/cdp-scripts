#!/usr/bin/env node
/**
 * wb-cdp.mjs — 通过 Chrome DevTools Protocol 操作 WorkBuddy（Electron）窗口
 *
 * 前置：WorkBuddy 必须以 --remote-debugging-port=9222 启动（见文末用法）。
 * 零依赖：Node >= 21 自带 fetch / WebSocket。
 *
 * 用法：
 *   node wb-cdp.mjs list                      列出所有 target
 *   node wb-cdp.mjs eval "<js 表达式>"        在首个 page 里求值，打印 JSON 结果
 *   node wb-cdp.mjs evalall "<js>"            在所有 page 里求值（带 title 前缀输出）
 *   node wb-cdp.mjs shot out.png              截图首个 page
 *   node wb-cdp.mjs click <x> <y>             在首个 page 注入一次鼠标点击
 *   node wb-cdp.mjs type "<text>"             在首个 page 的聚焦元素里输入文本
 *
 * 环境变量：WB_CDP=http://127.0.0.1:9222 可改端点。
 */

const ENDPOINT = process.env.WB_CDP || 'http://127.0.0.1:9222';

async function listTargets() {
  let res;
  try {
    res = await fetch(`${ENDPOINT}/json/list`, { signal: AbortSignal.timeout(5000) });
  } catch (e) {
    throw new Error(
      `连不上 ${ENDPOINT}（${e.cause?.code || e.name}）。\n` +
      `  · 确认 WorkBuddy 是带 --remote-debugging-port=9222 启动的，而不是普通双击启动；\n` +
      `  · 确认端口没被别的进程占用：netstat -ano | findstr :9222`
    );
  }
  if (!res.ok) throw new Error(`GET /json/list -> HTTP ${res.status}`);
  return res.json();
}

function pickPages(targets) {
  return targets.filter((t) => t.type === 'page' && t.webSocketDebuggerUrl);
}

/** 极简 CDP 客户端：一个 ws 连接 + 按 id 配对 + 事件缓冲 */
class CDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`连接超时: ${this.wsUrl}`)), 8000);
      this.ws.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
      this.ws.addEventListener('error', (e) => { clearTimeout(timer); reject(new Error(`ws error: ${e.message || 'unknown'}`)); }, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString()); } catch { return; }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? reject(new Error(`${msg.error.message} (code ${msg.error.code})`)) : resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
    return this;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP ${method} 超时（8s）`));
        }
      }, 8000);
    });
  }
  close() { try { this.ws.close(); } catch {} }
}

async function withPage(fn) {
  const pages = pickPages(await listTargets());
  if (!pages.length) {
    throw new Error('没有 page target。确认 WorkBuddy 是带 --remote-debugging-port=9222 启动的，且已打开窗口。');
  }
  const cdp = await new CDP(pages[0].webSocketDebuggerUrl).connect();
  try { return await fn(cdp, pages[0]); } finally { cdp.close(); }
}

const cmd = process.argv[2];

try {
  if (cmd === 'list') {
    const targets = await listTargets();
    for (const t of targets) {
      console.log(`${t.type.padEnd(14)} ${(t.title || '').slice(0, 42).padEnd(44)} ${(t.url || '').slice(0, 60)}`);
      console.log(`  ${t.webSocketDebuggerUrl}`);
    }
    console.log(`\n共 ${targets.length} 个 target，其中 page ${pickPages(targets).length} 个`);
  } else if (cmd === 'eval') {
    const expr = process.argv.slice(3).join(' ');
    const r = await withPage((cdp) => cdp.send('Runtime.evaluate', {
      expression: expr, returnByValue: true, awaitPromise: true, userGesture: true,
    }));
    if (r.exceptionDetails) {
      console.error('表达式抛错:', r.exceptionDetails.text, r.exceptionDetails.exception?.description || '');
      process.exit(1);
    }
    console.log(JSON.stringify(r.result?.value, null, 2));
  } else if (cmd === 'evalall') {
    const expr = process.argv.slice(3).join(' ');
    const pages = pickPages(await listTargets());
    for (const p of pages) {
      const cdp = await new CDP(p.webSocketDebuggerUrl).connect();
      try {
        const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
        console.log(`--- [${p.title}] ${p.url}`);
        console.log(r.exceptionDetails ? `ERROR: ${r.exceptionDetails.text}` : JSON.stringify(r.result?.value, null, 2));
      } finally { cdp.close(); }
    }
  } else if (cmd === 'shot') {
    const out = process.argv[3] || 'shot.png';
    const b64 = await withPage(async (cdp) => {
      const r = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      return r.data;
    });
    const { writeFileSync } = await import('node:fs');
    writeFileSync(out, Buffer.from(b64, 'base64'));
    console.log(`已保存 ${out}（${Buffer.from(b64, 'base64').length} bytes）`);
  } else if (cmd === 'click') {
    const x = Number(process.argv[3]);
    const y = Number(process.argv[4]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('用法: click <x> <y>');
    await withPage(async (cdp) => {
      for (const type of ['mousePressed', 'mouseReleased']) {
        await cdp.send('Input.dispatchMouseEvent', {
          type, x, y, button: 'left', clickCount: 1, buttons: type === 'mousePressed' ? 1 : 0,
        });
      }
    });
    console.log(`已点击 (${x}, ${y})`);
  } else if (cmd === 'type') {
    const text = process.argv.slice(3).join(' ');
    await withPage(async (cdp) => {
      await cdp.send('Input.insertText', { text });
    });
    console.log(`已输入 ${text.length} 个字符`);
  } else {
    console.log(`wb-cdp.mjs — 通过 CDP 操作 WorkBuddy

  node wb-cdp.mjs list
  node wb-cdp.mjs eval "<js>"
  node wb-cdp.mjs evalall "<js>"
  node wb-cdp.mjs shot out.png
  node wb-cdp.mjs click <x> <y>
  node wb-cdp.mjs type "<text>"

端点：${ENDPOINT}（改 WB_CDP 环境变量）
启动要求：WorkBuddy.exe --remote-debugging-port=9222`);
    process.exit(cmd ? 1 : 0);
  }
} catch (err) {
  console.error('失败:', err.message);
  process.exit(1);
}

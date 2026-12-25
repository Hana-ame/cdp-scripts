// List page targets from a local CDP endpoint.
// Usage:
//   node cdp-list-targets.mjs [browserWsUrl]
// Env:
//   CDP_BASE        HTTP endpoint (default http://127.0.0.1:9222)
//   CDP_BROWSER_WS  browser WebSocket URL (alternative to argv[2])

const arg = process.argv[2] || process.env.CDP_BROWSER_WS;

async function listViaHttp() {
  const base = process.env.CDP_BASE || ('http://127.0.0.1:' + (process.env.CDP_PORT || 9222));
  const res = await fetch(base + '/json/list');
  if (!res.ok) throw new Error('HTTP ' + res.status + ' from ' + base + '/json/list');
  const targets = await res.json();
  for (const t of targets) {
    if (t.type === 'page') console.log(JSON.stringify({ id: t.id, title: t.title, url: t.url }));
  }
}

function listViaWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const timer = setTimeout(() => { try { ws.close(); } catch {} reject(new Error('TIMEOUT')); }, 10000);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Target.getTargets' }));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id !== 1) return;
      clearTimeout(timer);
      for (const t of m.result.targetInfos) {
        if (t.type === 'page') console.log(JSON.stringify({ id: t.targetId, title: t.title, url: t.url }));
      }
      ws.close();
      resolve();
    };
    ws.onerror = (e) => { clearTimeout(timer); reject(new Error(e.message || 'WebSocket error')); };
  });
}

try {
  if (arg) await listViaWs(arg);
  else await listViaHttp();
} catch (e) {
  console.error('ERR', e.message || e);
  process.exit(1);
}
const BROWSER = process.env.CDP_WS;
function conn(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 1; const pending = new Map();
    ws.onopen = () => resolve({
      ws,
      send(method, params = {}) {
        const mid = id++;
        return new Promise((res, rej) => { pending.set(mid, {res, rej}); ws.send(JSON.stringify({id: mid, method, params})); });
      },
      close() { ws.close(); }
    });
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.rej(new Error(JSON.stringify(m.error))); else p.res(m.result); }
    };
    ws.onerror = (e) => reject(new Error('ws error'));
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await conn(BROWSER);
  const {targetId} = await b.send('Target.createTarget', {url: 'about:blank'});
  console.log('created target', targetId);
  const p = await conn(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
  await p.send('Page.enable');
  await p.send('Runtime.enable');
  await p.send('Page.navigate', {url: 'https://gemini.google.com/app'});
  for (let i = 0; i < 60; i++) {
    await sleep(1000);
    try {
      const r = await p.send('Runtime.evaluate', {expression: `JSON.stringify({ready:document.readyState, url:location.href, title:document.title, input:!!document.querySelector('[contenteditable="true"]'), text:(document.body?.innerText||'').slice(0,500)})`, returnByValue: true});
      const v = JSON.parse(r.result.value);
      if (v.ready === 'complete' && v.input) { console.log(JSON.stringify({targetId, ...v}, null, 2)); p.close(); b.close(); return; }
      if (i === 59) console.log(JSON.stringify({targetId, ...v}, null, 2));
    } catch(e) {}
  }
  p.close(); b.close();
})();

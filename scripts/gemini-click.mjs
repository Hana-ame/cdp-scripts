const [target, label] = process.argv.slice(2);
const ws = new WebSocket('ws://127.0.0.1:' + (process.env.CDP_PORT || 9222) + '/devtools/page/' + target);
ws.onopen = () => ws.send(JSON.stringify({id: 1, method: 'Runtime.evaluate', params: {expression: `(() => { const b=[...document.querySelectorAll('button')].find(x=>((x.getAttribute('aria-label')||x.innerText||'').trim())===${JSON.stringify(label)}); if(!b) return 'not-found'; b.click(); return 'clicked'; })()`, returnByValue: true}}));
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id === 1) { console.log(m.result?.result?.value); setTimeout(() => process.exit(0), 1500); } };
setTimeout(() => process.exit(2), 10000);
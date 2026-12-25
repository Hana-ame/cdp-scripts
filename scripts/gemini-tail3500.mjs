const target = process.argv[2];
const ws = new WebSocket('ws://127.0.0.1:' + (process.env.CDP_PORT || 9222) + '/devtools/page/' + target);
ws.onopen = () => ws.send(JSON.stringify({id:1, method:'Runtime.evaluate', params:{expression:`(() => { const t=document.body.innerText; return JSON.stringify({len:t.length, slice:t.slice(-3500), tail:t.slice(-400)}); })()`, returnByValue:true}}));
ws.onmessage = (ev) => { const m=JSON.parse(ev.data); if(m.id===1){ const o=JSON.parse(m.result.result.value); console.log(o.slice); process.exit(0);} };
setTimeout(()=>process.exit(2),15000);

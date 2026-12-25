const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/<TARGET_ID>');
const expr = `(() => { const t=document.body.innerText; const i=t.lastIndexOf('这是整个本地知识库'); return JSON.stringify({vis:document.visibilityState, len:t.length, tail: i>=0 ? t.slice(i) : t.slice(-600)}); })()`;
ws.onopen = () => ws.send(JSON.stringify({id:1, method:'Runtime.evaluate', params:{expression:expr, returnByValue:true}}));
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id===1) { const o=JSON.parse(m.result.result.value); console.log('vis',o.vis,'len',o.len); console.log(o.tail.slice(0,7000)); ws.close(); process.exit(0); } };
ws.onerror = () => process.exit(1);
setTimeout(()=>process.exit(2),15000);

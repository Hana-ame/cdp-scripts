import fs from 'node:fs';
const out = process.argv[2];
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/<TARGET_ID>');
const expr = `(() => { const t=document.body.innerText; const i=t.lastIndexOf('一、整体评价'); const j=t.indexOf('\\nNeon\\n', i); let s = i>=0 ? t.slice(i, j>i?j:undefined) : ''; return s.trim(); })()`;
ws.onopen = () => ws.send(JSON.stringify({id:1, method:'Runtime.evaluate', params:{expression:expr, returnByValue:true}}));
ws.onmessage = (ev) => { const m=JSON.parse(ev.data); if (m.id===1) { const s=m.result.result.value||''; fs.writeFileSync(out, s+'\n', 'utf8'); console.log('chars', s.length); ws.close(); process.exit(0); } };
ws.onerror = () => process.exit(1);
setTimeout(()=>process.exit(2),15000);

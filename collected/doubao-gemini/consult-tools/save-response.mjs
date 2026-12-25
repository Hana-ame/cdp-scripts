import fs from 'node:fs';
const [target, out] = process.argv.slice(2);
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/'+target);
const expr = `(() => { const t=document.body.innerText; const i=t.lastIndexOf('Gemini said'); if(i<0) return JSON.stringify({vis:document.visibilityState,len:0,tail:t.slice(-300)}); let s=t.slice(i+11); const j=s.indexOf('\\nNeon\\n'); if(j>=0) s=s.slice(0,j); return JSON.stringify({vis:document.visibilityState,len:s.length,text:s.trim()}); })()`;
ws.onopen = () => ws.send(JSON.stringify({id:1, method:'Runtime.evaluate', params:{expression:expr, returnByValue:true}}));
ws.onmessage = (ev) => { const m=JSON.parse(ev.data); if(m.id===1){ const o=JSON.parse(m.result.result.value); fs.writeFileSync(out, o.text+'\n', 'utf8'); console.log('vis',o.vis,'len',o.len,'tail',o.tail||''); ws.close(); process.exit(0);} };
ws.onerror=()=>process.exit(1); setTimeout(()=>process.exit(2),20000);

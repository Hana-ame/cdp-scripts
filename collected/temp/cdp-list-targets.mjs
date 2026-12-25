const ws = new WebSocket('ws://127.0.0.1:9222/devtools/browser/<UUID>');
ws.onopen = () => ws.send(JSON.stringify({id:1, method:'Target.getTargets'}));
ws.onmessage = (ev) => { const m=JSON.parse(ev.data); if(m.id===1){ for(const t of m.result.targetInfos){ if(t.type==='page') console.log(t.targetId+' | '+t.title+' | '+t.url); } ws.close(); process.exit(0); } };
ws.onerror = (e)=>{ console.error('ws err', e.message||e); process.exit(1); };
setTimeout(()=>process.exit(2),10000);

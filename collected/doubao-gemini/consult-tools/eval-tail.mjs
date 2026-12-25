const target = process.argv[2];
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/' + target);
ws.onopen = () => ws.send(JSON.stringify({id:1, method:'Runtime.evaluate', params:{expression:`(() => { const t=document.body.innerText; return JSON.stringify({len:t.length, tail:t.slice(-1200), btns:[...document.querySelectorAll('button')].map(b=>(b.getAttribute('aria-label')||b.innerText||'').trim()).filter(x=>x && x.length<60).slice(-30)}); })()`, returnByValue:true}}));
ws.onmessage = (ev) => { const m=JSON.parse(ev.data); if(m.id===1){ console.log(m.result.result.value); process.exit(0);} };
setTimeout(()=>process.exit(2),15000);
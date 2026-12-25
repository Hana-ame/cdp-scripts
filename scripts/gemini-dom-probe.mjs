const target = process.argv[2]; const needle = process.argv[3] || 'Gemini said';
const ws = new WebSocket('ws://127.0.0.1:' + (process.env.CDP_PORT || 9222) + '/devtools/page/' + target);
ws.onopen = () => ws.send(JSON.stringify({id:1, method:'Runtime.evaluate', params:{expression:`(() => {
  const all = [...document.querySelectorAll('*')].filter(e => e.children.length===0 && (e.textContent||'').includes(${JSON.stringify(needle)}));
  return JSON.stringify(all.slice(-3).map(e => { let p=e, path=[]; for(let i=0;i<6&&p;i++){ path.push(p.tagName+'.'+(p.className||'').toString().slice(0,60)); p=p.parentElement; } return {tag:e.tagName, cls:String(e.className).slice(0,80), text:(e.textContent||'').slice(0,120), path, parent:(e.parentElement?.outerHTML||'').slice(0,1200)}; }));
})()`, returnByValue:true}}));
ws.onmessage = (ev) => { const m=JSON.parse(ev.data); if(m.id===1){ console.log(m.result?.result?.value || JSON.stringify(m).slice(0,2000)); process.exit(0);} };
setTimeout(()=>process.exit(2),15000);

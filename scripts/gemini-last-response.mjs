const target = process.argv[2];
const ws = new WebSocket('ws://127.0.0.1:' + (process.env.CDP_PORT || 9222) + '/devtools/page/' + target);
ws.onopen = () => ws.send(JSON.stringify({id:1, method:'Runtime.evaluate', params:{expression:`(() => {
  const cs=[...document.querySelectorAll('.response-container')]; const last=cs[cs.length-1];
  return JSON.stringify({n:cs.length, text:(last.innerText||'').slice(0,3000), html:(last.outerHTML||'').slice(-4000)});
})()`, returnByValue:true}}));
ws.onmessage = (ev) => { const m=JSON.parse(ev.data); if(m.id===1){ console.log(m.result?.result?.value || JSON.stringify(m).slice(0,2000)); process.exit(0);} };
setTimeout(()=>process.exit(2),15000);

const target = process.argv[2];
const ws = new WebSocket('ws://127.0.0.1:' + (process.env.CDP_PORT || 9222) + '/devtools/page/' + target);
ws.onopen = () => ws.send(JSON.stringify({id:1, method:'Runtime.evaluate', params:{expression:`(() => {
  const qs=[...document.querySelectorAll('div.query-content, user-query, .query-content')];
  const last=qs[qs.length-1] || document.body;
  const html=(last.outerHTML||'').slice(-5000);
  const files=[...document.querySelectorAll('[class*=file], [class*=attachment], [class*=chip]')].map(e=>({tag:e.tagName,cls:String(e.className).slice(0,80),txt:(e.innerText||'').slice(0,120),aria:e.getAttribute('aria-label'),title:e.getAttribute('title')})).filter(x=>JSON.stringify(x).toLowerCase().includes('zip')||JSON.stringify(x).toLowerCase().includes('kb-http'));
  return JSON.stringify({html,files}, null, 2);
})()`, returnByValue:true}}));
ws.onmessage = (ev) => { const m=JSON.parse(ev.data); if(m.id===1){ console.log(m.result?.result?.value || JSON.stringify(m).slice(0,2000)); process.exit(0);} };
setTimeout(()=>process.exit(2),15000);
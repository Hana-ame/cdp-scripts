const target = process.argv[2];
const ws = new WebSocket('ws://127.0.0.1:' + (process.env.CDP_PORT || 9222) + '/devtools/page/' + target);
ws.onopen = () => ws.send(JSON.stringify({id:1, method:'Runtime.evaluate', params:{expression:`(() => {
  const cs=[...document.querySelectorAll('.response-container')]; const last=cs[cs.length-1];
  const inside=[...last.querySelectorAll('*')].map(e=>({cls:String(e.className||''),tag:e.tagName, len:(e.textContent||'').length})).filter(x=>/message-content|structured|model-response|thought|canvas|artifact|pending/.test(x.cls));
  const mc=last.querySelector('.message-content') || last;
  return JSON.stringify({mcLen:(mc.textContent||'').length, mcHead:(mc.textContent||'').slice(0,300), mcTail:(mc.textContent||'').slice(-500), classes:inside.slice(-40)});
})()`, returnByValue:true}}));
ws.onmessage = (ev) => { const m=JSON.parse(ev.data); if(m.id===1){ console.log(m.result?.result?.value || JSON.stringify(m).slice(0,2000)); process.exit(0);} };
setTimeout(()=>process.exit(2),15000);

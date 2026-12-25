const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); const events=[];
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.method&&/Network\.(requestWillBeSent|responseReceived|loadingFinished)|Page\.downloadWillBegin/.test(m.method)){events.push(m);} if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res; ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
await send('Network.enable'); await send('Page.enable');
const r=await send('Runtime.evaluate',{expression:`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||'').includes('94a0df7-fixed')&&(b.getAttribute('aria-label')||'').startsWith('下载')); if(!b)return 'no-btn'; const r=b.getBoundingClientRect(); b.scrollIntoView({block:'center'}); b.click(); return JSON.stringify({t:b.getAttribute('aria-label'),x:r.x,y:r.y});})()`,returnByValue:true});
console.log('CLICK', r.result?.result?.value);
await new Promise(r=>setTimeout(r,4000));
for(const e of events){ if(e.method==='Network.requestWillBeSent') console.log('REQ',e.params.request.method,e.params.request.url.slice(0,300), JSON.stringify(e.params.request.headers).slice(0,200)); else if(e.method==='Network.responseReceived') console.log('RESP',e.params.response.status,e.params.response.url.slice(0,300),e.params.response.mimeType); else if(e.method==='Network.loadingFinished') console.log('FIN',e.params.requestId,e.params.encodedDataLength); else if(e.method==='Page.downloadWillBegin') console.log('DL',JSON.stringify(e.params)); }
ws.close();

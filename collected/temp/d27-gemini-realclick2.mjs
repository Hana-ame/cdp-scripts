const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); const evs=[];
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.method==='Network.requestWillBeSent' && !/BardChatUi\/data\/batchexecute/.test(m.params.request.url)) evs.push({m:m.params.request.method,u:m.params.request.url,type:m.params.type}); if(m.method&&m.method.startsWith('Page.download')) evs.push({ev:m.method,p:m.params}); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res; ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
await send('Network.enable'); await send('Page.enable');
const rect=await send('Runtime.evaluate',{expression:`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||'').includes('94a0df7-fixed')&&(b.getAttribute('aria-label')||'').startsWith('下载')); if(!b)return null; b.scrollIntoView({block:'center'}); const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const top=document.elementFromPoint(x,y); return {x,y,top:top?top.tagName+'.'+String(top.className).slice(0,40):null,topAria:top?.closest('button')?.getAttribute('aria-label')||''};})()`,returnByValue:true});
const pt=rect.result?.result?.value; console.log('PT',JSON.stringify(pt));
if(pt){
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:pt.x,y:pt.y,button:'none'});
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:pt.x,y:pt.y,button:'left',clickCount:1});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:pt.x,y:pt.y,button:'left',clickCount:1});
}
await new Promise(r=>setTimeout(r,6000));
const post=await send('Runtime.evaluate',{expression:`JSON.stringify({res:performance.getEntriesByType('resource').slice(-15).map(e=>({name:e.name.slice(0,220),size:e.transferSize})), tail:document.body.innerText.slice(-300)})`,returnByValue:true});
console.log('POST',post.result?.result?.value);
console.log('NET',JSON.stringify(evs));
ws.close();

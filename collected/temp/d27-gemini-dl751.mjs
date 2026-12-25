const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.bringToFront');
const rect=await send('Runtime.evaluate',{expression:`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||'').includes('751de32-fixed')&&(b.getAttribute('aria-label')||'').startsWith('下载')); if(!b)return null; b.scrollIntoView({block:'center'}); const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`,returnByValue:true});
const pt=rect.result?.result?.value; console.log('PT',JSON.stringify(pt));
if(pt){ await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:pt.x,y:pt.y,button:'none'}); await send('Input.dispatchMouseEvent',{type:'mousePressed',x:pt.x,y:pt.y,button:'left',clickCount:1}); await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:pt.x,y:pt.y,button:'left',clickCount:1}); }
await new Promise(r=>setTimeout(r,7000));
ws.close();
const bus=await (await fetch('http://127.0.0.1:9222/json/version')).json();

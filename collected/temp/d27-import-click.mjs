const target='<TARGET_ID>';
const ws=new WebSocket('ws://127.0.0.1:9222/devtools/page/'+target);
let seq=0; const pend=new Map();
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.bringToFront');
const r=await send('Runtime.evaluate',{expression:`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='立即导入'); if(!b)return null; const rr=b.getBoundingClientRect(); return {x:rr.x+rr.width/2,y:rr.y+rr.height/2};})()`,returnByValue:true});
const pt=r.result?.result?.value; console.log('PT',JSON.stringify(pt));
if(pt){
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:pt.x,y:pt.y,button:'none'});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:pt.x,y:pt.y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:pt.x,y:pt.y,button:'left',clickCount:1});
}
for(let k=0;k<4;k++){
  await new Promise(r=>setTimeout(r,1500));
  const d=await send('Runtime.evaluate',{expression:`(()=>{const vis=e=>{const r=e.getBoundingClientRect(); return r.width>0&&r.height>0;}; const ta=[...document.querySelectorAll('textarea')].find(e=>/GitHub/.test(e.placeholder||'')&&vis(e)); const toast=[...document.querySelectorAll('.Toastify__toast, [class*=toast], [role=status], [role=alert]')].map(e=>(e.innerText||'').trim()).filter(Boolean).slice(-5); const msgs=[...document.querySelectorAll('user-query, model-response, message-content')].map(e=>(e.innerText||'').trim()).filter(Boolean).slice(-4).map(s=>s.slice(0,220)); return JSON.stringify({modal:!!ta,toast,msgs,tail:document.body.innerText.slice(-500)});})()`,returnByValue:true});
  console.log('STEP',k,d.result?.result?.value);
}
ws.close();
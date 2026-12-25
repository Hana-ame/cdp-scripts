const target='<TARGET_ID>';
const ws=new WebSocket('ws://127.0.0.1:9222/devtools/page/'+target);
let seq=0; const pend=new Map();
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.bringToFront');
const before=await send('Runtime.evaluate',{expression:`(()=>{const e=[...document.querySelectorAll('input[type=text]')].find(e=>/GitHub/.test(e.getAttribute('aria-label')||'')); const b=[...document.querySelectorAll('button')].map(b=>({b,t:(b.innerText||'').trim(),r:b.getBoundingClientRect()})).find(x=>x.t==='导入'&&x.r.width>0); return JSON.stringify({val:e?.value,hasImport:!!b,x:b?b.r.x+b.r.width/2:null,y:b?b.r.y+b.r.height/2:null});})()`,returnByValue:true});
console.log('BEFORE',before.result?.result?.value);
const info=JSON.parse(before.result?.result?.value||'{}');
if(info.hasImport){
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:info.x,y:info.y,button:'none'});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:info.x,y:info.y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:info.x,y:info.y,button:'left',clickCount:1});
}
for(let k=0;k<10;k++){
  await new Promise(r=>setTimeout(r,2000));
  const d=await send('Runtime.evaluate',{expression:`(()=>{const vis=e=>{const r=e.getBoundingClientRect(); return r.width>0&&r.height>0;}; const inp=[...document.querySelectorAll('input[type=text]')].filter(vis).map(e=>({aria:e.getAttribute('aria-label'),val:e.value})); const btns=[...document.querySelectorAll('button')].filter(vis).map(e=>(e.innerText||'').trim()).filter(t=>/导入|上传文件夹|取消代码/.test(t)); const toast=[...document.querySelectorAll('.Toastify__toast, [role=status], [role=alert]')].map(e=>(e.innerText||'').trim()).filter(Boolean).slice(-3); return JSON.stringify({inp,btns,toast,tail:document.body.innerText.slice(-350)});})()`,returnByValue:true});
  console.log('STEP',k,d.result?.result?.value);
}
ws.close();
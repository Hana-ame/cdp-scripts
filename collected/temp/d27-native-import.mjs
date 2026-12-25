const target='<TARGET_ID>';
const ws=new WebSocket('ws://127.0.0.1:9222/devtools/page/'+target);
let seq=0; const pend=new Map();
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.bringToFront');
const url=process.argv[2]||'https://github.com/Hana-ame/atlas-hybrid-canvas/tree/aac1a6bf274f6f24723dac19f9c0a5902ed2d213';
await send('Runtime.evaluate',{expression:`(()=>{const e=[...document.querySelectorAll('input[type=text]')].find(e=>/GitHub/.test(e.getAttribute('aria-label')||'')||/github/i.test(e.placeholder||'')); if(!e)return false; e.focus(); const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(url)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`,returnByValue:true});
await new Promise(r=>setTimeout(r,800));
let st=await send('Runtime.evaluate',{expression:`(()=>{const e=[...document.querySelectorAll('input[type=text]')].find(e=>/GitHub/.test(e.getAttribute('aria-label')||'')||/github/i.test(e.placeholder||'')); const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='导入'&&b.getBoundingClientRect().width>0); if(!b)return JSON.stringify({val:e?.value,noBtn:true,err:document.body.innerText.slice(-300)}); const r=b.getBoundingClientRect(); return JSON.stringify({val:e?.value,x:r.x+r.width/2,y:r.y+r.height/2,err:document.body.innerText.slice(-220)});})()`,returnByValue:true});
console.log('BEFORE',st.result?.result?.value);
const info=JSON.parse(st.result?.result?.value||'{}');
if(info.x){
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:info.x,y:info.y,button:'none'});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:info.x,y:info.y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:info.x,y:info.y,button:'left',clickCount:1});
}
for(let k=0;k<5;k++){
  await new Promise(r=>setTimeout(r,1500));
  const d=await send('Runtime.evaluate',{expression:`(()=>{const vis=e=>{const r=e.getBoundingClientRect(); return r.width>0&&r.height>0;}; const inputs=[...document.querySelectorAll('input,textarea')].filter(vis).map(e=>({aria:e.getAttribute('aria-label'),ph:e.placeholder,val:e.value})).slice(0,5); const toasts=[...document.querySelectorAll('.Toastify__toast, [role=status], [role=alert]')].map(e=>(e.innerText||'').trim()).filter(Boolean).slice(-3); return JSON.stringify({inputs,toasts,tail:document.body.innerText.slice(-600)});})()`,returnByValue:true});
  console.log('STEP',k,d.result?.result?.value);
}
ws.close();
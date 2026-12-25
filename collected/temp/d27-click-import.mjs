const target='<TARGET_ID>';
const ws=new WebSocket('ws://127.0.0.1:9222/devtools/page/'+target);
let seq=0; const pend=new Map();
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.bringToFront');
const r=await send('Runtime.evaluate',{expression:`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='导入 GitHub'); if(!b)return null; b.scrollIntoView({block:'center'}); const rr=b.getBoundingClientRect(); return {x:rr.x+rr.width/2,y:rr.y+rr.height/2};})()`,returnByValue:true});
const pt=r.result?.result?.value; console.log('PT',JSON.stringify(pt));
if(pt){
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:pt.x,y:pt.y,button:'none'});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:pt.x,y:pt.y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:pt.x,y:pt.y,button:'left',clickCount:1});
}
await new Promise(r=>setTimeout(r,1200));
const d=await send('Runtime.evaluate',{expression:`(()=>{const vis=e=>{const r=e.getBoundingClientRect(); const s=getComputedStyle(e); return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'&&s.opacity!=='0';}; const inputs=[...document.querySelectorAll('input,textarea')].filter(vis).map(e=>({tag:e.tagName,type:e.type,placeholder:e.placeholder,aria:e.getAttribute('aria-label'),value:e.value})); const btns=[...document.querySelectorAll('button')].filter(vis).map(e=>(e.innerText||e.getAttribute('aria-label')||'').trim()).filter(Boolean).slice(-25); const modal=[...document.querySelectorAll('div[role=dialog],dialog,[class*=modal],[class*=dialog]')].filter(vis).map(e=>(e.innerText||'').slice(0,500)); return JSON.stringify({inputs,btns,tail:document.body.innerText.slice(-900)});})()`,returnByValue:true});
console.log('AFTER',d.result?.result?.value);
ws.close();
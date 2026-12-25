import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p); const out={}; const net=[];
p.ws.addEventListener('message', ev=>{ let m; try{m=JSON.parse(ev.data);}catch{return;} if(m.method==='Network.requestWillBeSent' && /\/api\/health|\/api\/proxy|httpbin\.org/.test(m.params?.request?.url||'')) net.push({ev:'req',method:m.params.request.method,url:m.params.request.url.slice(0,120)}); if(m.method==='Network.responseReceived' && /\/api\/health|\/api\/proxy|httpbin\.org/.test(m.params?.response?.url||'')) net.push({ev:'resp',status:m.params.response.status,url:m.params.response.url.slice(0,120)}); if(m.method==='Network.loadingFailed' && m.params?.type==='Fetch') net.push({ev:'fail',err:m.params.errorText}); });
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=20`)) break; await sleep(800); }
  await h.focus('联合检验 · HTTP按钮探针'); await h.closeInspector(); await sleep(500);
  const read=()=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="probe-http-btn"]'); return {text:n?.innerText, html:n?.innerHTML.includes('请求成功')};})()`);
  out.before=await read();
  const click=async(label)=>{ const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="probe-http-btn"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes(${JSON.stringify(label)})); if(!b)return {missing:true,labels:[...n.querySelectorAll('button')].map(x=>x.innerText)}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const top=document.elementFromPoint(x,y); return {x,y,topOk:!!top&&(top===b||b.contains(top)),disabled:b.disabled,title:b.title};})()`); if(r.missing) return r; await p.clickAt(r.x,r.y); await sleep(2500); return r; };
  net.length=0; out.clickSame=await click('同源 GET'); await sleep(500);
  out.afterSame={node:await read(),net:JSON.parse(JSON.stringify(net)),tail:(await p.evalv('document.body.innerText')).slice(-700)};
  net.length=0; out.clickProxy=await click('外链经代理 GET'); await sleep(1500);
  out.afterProxy={node:await read(),net:JSON.parse(JSON.stringify(net)),tail:(await p.evalv('document.body.innerText')).slice(-700)};
  out.errors=p.errors; out.bad=p.bad.slice(0,6);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,net,errors:p.errors,bad:p.bad.slice(0,6)},null,2)); }
finally{await p.close();}
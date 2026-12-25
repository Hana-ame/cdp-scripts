import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p); const out={}; const smoke=[];
p.ws.addEventListener('message', ev=>{ let m; try{m=JSON.parse(ev.data);}catch{return;} if(m.method==='Network.requestWillBeSent' && m.params?.request?.method==='POST' && m.params.request.url.includes('/fn/atlas-canvas/smoke')){ let j=null; try{j=JSON.parse(m.params.request.postData||'{}');}catch{} smoke.push({nodeId:j?.nodeId,varsTick:j?.vars?.tick,selfTick:j?.selfEntity?.vars?.tick}); }});
const read=async()=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-timer-probe"]'); if(!n)return null; const e=n.querySelector('input[aria-label="定时间隔秒数"]'); return {text:n.innerText, interval:e?e.value:null};})()`);
const clickBtn=async(label)=>{ const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-timer-probe"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').trim()===${JSON.stringify(label)}||(b.innerText||'').trim().includes(${JSON.stringify(label)})); if(!b)return {missing:true,labels:[...n.querySelectorAll('button')].map(x=>(x.innerText||'').trim()).filter(Boolean)}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const top=document.elementFromPoint(x,y); return {x,y,topOk:!!top&&(top===b||b.contains(top)),txt:b.innerText.trim(),rect:r.toJSON()};})()`); if(!r||r.missing) return r; if(!r.topOk){ await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="joint-timer-probe"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes(${JSON.stringify(label)})); if(b)b.scrollIntoView({block:'center'});})()`); await sleep(500); } await p.clickAt(r.x,r.y); await sleep(150); return r; };
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=40`)) break; await sleep(800); }
  out.asset=await p.evalv(`performance.getEntriesByType('resource').filter(x=>x.name.includes('/assets/index-')).map(x=>x.name.split('/').pop())`);
  out.hasMockBanner=await p.evalv(`document.body.innerText.includes('静态演示模式')`);
  await h.focus('联合检验 · 定时器边界探针'); await h.closeInspector(); await sleep(500);
  out.initial=await read();
  // start 1s timer
  smoke.length=0; out.startClick=await clickBtn('开始定时'); await sleep(2400);
  out.afterStart={state:await read(),smoke:JSON.parse(JSON.stringify(smoke))};
  // pause
  smoke.length=0; out.pauseClick=await clickBtn('暂停定时'); await sleep(1400);
  out.afterPause={state:await read(),smoke:JSON.parse(JSON.stringify(smoke))};
  // change to 15s while paused
  smoke.length=0; out.afterIntervalClick=await clickBtn('15s'); await sleep(700);
  out.afterInterval={state:await read(),smoke:JSON.parse(JSON.stringify(smoke))};
  // fire once
  smoke.length=0; out.fireClick=await clickBtn('触发一次'); await sleep(1000);
  out.afterFireOnce={state:await read(),smoke:JSON.parse(JSON.stringify(smoke))};
  // start with 15s then pause, ensure no immediate fn
  smoke.length=0; out.start2Click=await clickBtn('开始定时'); await sleep(700);
  out.afterStart2={state:await read(),smoke:JSON.parse(JSON.stringify(smoke))};
  smoke.length=0; out.pause2Click=await clickBtn('暂停定时'); await sleep(400);
  out.afterPause2={state:await read(),smoke:JSON.parse(JSON.stringify(smoke))};
  out.errors=p.errors; out.bad=p.bad.slice(0,6);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,6)},null,2)); }
finally{await p.close();}
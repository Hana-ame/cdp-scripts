import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p); const out={};
const piNet=[]; const reqIds=new Map();
p.ws.addEventListener('message', ev=>{ let m; try{m=JSON.parse(ev.data);}catch{return;}
  const u=m.params?.request?.url||m.params?.response?.url||'';
  if(u.includes('/pi/admin/')||u.includes('/pi/runs/')) {
    if(m.method==='Network.requestWillBeSent'){ reqIds.set(m.params.requestId,{url:u.replace('http://127.0.0.1:8787',''),method:m.params.request.method,post:m.params.request.postData?.slice(0,200)}); }
    else if(m.method==='Network.responseReceived'){ piNet.push({url:u.replace('http://127.0.0.1:8787',''),status:m.params.response.status,method:reqIds.get(m.params.requestId)?.method}); }
    else if(m.method==='Network.loadingFailed'){ piNet.push({url:u.replace('http://127.0.0.1:8787',''),failed:m.params.errorText}); }
  }
});
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=20`)) break; await sleep(800); }
  await h.focus('Pi Agent 运行卡'); await h.closeInspector(); await sleep(800);
  const read=()=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-pi-agent"]'); return {text:(n?.innerText||'').slice(0,1200), inputs:[...(n?.querySelectorAll('input')||[])].map(e=>({ph:e.placeholder,val:e.value})), buttons:[...(n?.querySelectorAll('button')||[])].map(b=>({t:(b.innerText||'').trim(),disabled:b.disabled})).filter(x=>x.t)};})()`);
  out.before=await read();
  const inp=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-pi-agent"]'); const e=[...n.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('快速下发任务')); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,ph:e.placeholder};})()`);
  out.inp=inp;
  if(inp){
    await p.clickAt(inp.x,inp.y); await sleep(200); await p.typeText('请只回复两个字母 OK，不要调用工具，不要解释。'); await sleep(200);
    await p.key('Enter','Enter'); await sleep(1500);
    out.afterSubmit=await read();
    let last=null;
    for(let i=0;i<90;i++){ await sleep(1000); const now=await read(); const txt=now.text;
      const running=/运行中|running/.test(txt) || now.buttons.some(b=>b.t.includes('中断'));
      last=now;
      if(i%10===0) out['poll'+i]={txt:txt.slice(-260),net:piNet.slice(-3)};
      if(!running && i>2 && (now.text.includes('OK') || now.text.includes('completed') || now.text.includes('完成') || now.text.includes('失败') || now.text.includes('error'))) { out.finishedAtSec=i+1; break; }
      if(!running && i>=4) { out.finishedAtSec=i+1; break; }
    }
    out.afterRun=last; out.net=JSON.parse(JSON.stringify(piNet));
  }
  out.errors=p.errors; out.bad=p.bad.slice(0,10);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,net:piNet,errors:p.errors,bad:p.bad.slice(0,10)},null,2)); }
finally{await p.close();}
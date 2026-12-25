import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p); const out={};
const fnReqs=[];
p.ws.addEventListener('message', ev=>{ let m; try{m=JSON.parse(ev.data);}catch{return;} if(m.method==='Network.requestWillBeSent' && m.params?.request?.method==='POST' && m.params.request.url.includes('/fn/atlas-canvas/')){ fnReqs.push({p:new URL(m.params.request.url).pathname, nodeId:(()=>{try{return JSON.parse(m.params.request.postData||'{}').nodeId;}catch{return null;}})()}); }});
const focus=async(q)=>{ await h.focus(q); await sleep(300); await h.closeInspector(); await sleep(350); };
const textOf=(id)=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
const clickIn=async(id,label)=>{ const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return {missing:true}; const b=[...n.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)});}); if(!b)return {missing:true,labels:[...n.querySelectorAll('button')].map(x=>(x.innerText||'').trim()).filter(Boolean)}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const top=document.elementFromPoint(x,y); return {x,y,topOk:!!top&&(top===b||b.contains(top)),txt:b.innerText.trim()};})()`); if(!r||r.missing) return r; if(!r.topOk){ await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes(${JSON.stringify(label)})); if(b)b.scrollIntoView({block:'center'});})()`); await sleep(500); } await p.clickAt(r.x,r.y); await sleep(350); return r; };
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=40`)) break; await sleep(800); }
  // all-in-one tabs
  await focus('全能控件用法百科');
  out.aioBefore={text:await textOf('eg-all-in-one')};
  out.aioTabs=[];
  for(const tab of ['脚本 API','联动/边','正文/MCP','UI 块']){
    const c=await clickIn('eg-all-in-one',tab); await sleep(500);
    out.aioTabs.push({tab,click:c,text:(await textOf('eg-all-in-one'))?.slice(0,260)});
  }
  const aioBtn=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); return [...n.querySelectorAll('button')].map(b=>(b.innerText||'').trim()).filter(Boolean);})()`);
  out.aioButtons=aioBtn;
  // fsm edge
  await focus('Edge 状态 A：IDLE');
  out.efsmIdleBefore=await textOf('efsm-idle');
  out.efsmWrite=await clickIn('efsm-idle','写入 start 连线'); await sleep(900);
  out.efsmIdleAfter=await textOf('efsm-idle');
  await focus('Edge 状态 B：RUNNING');
  out.efsmRunningBefore=await textOf('efsm-running');
  out.efsmClaim=await clickIn('efsm-running','签收连线'); await sleep(1100);
  out.efsmRunningAfter=await textOf('efsm-running');
  await focus('状态机监视器');
  out.fsmMonitorAfterEfsm=await textOf('fsm-monitor');
  // reactive onchange
  await focus('textarea + onChange');
  out.reactiveBefore=await textOf('eg-reactive-onchange');
  const ta=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); const e=n?.querySelector('textarea'); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value};})()`);
  out.reactiveTextarea=ta;
  if(ta){ await p.clickAt(ta.x,ta.y); await p.key('a','KeyA',2); await p.typeText('E2E live memo'); await sleep(1000); }
  out.reactiveAfterType=await textOf('eg-reactive-onchange');
  // sliders
  const sl=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]'); return [...n.querySelectorAll('input[type=range]')].map(e=>{const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,value:e.value};});})()`);
  out.reactiveSliders=sl;
  if(sl[0]){ await p.clickAt(sl[0].x,sl[0].y); await p.key('End','End'); await sleep(900); }
  out.reactiveAfterSlider=await textOf('eg-reactive-onchange');
  // fetch card /fn
  await focus('Fetch 执行卡');
  out.fetchBefore=await textOf('eg-fetch-card');
  fnReqs.length=0; out.fetchClick=await clickIn('eg-fetch-card','执行 /fn'); await sleep(1500);
  out.fetchAfter=await textOf('eg-fetch-card'); out.fetchReqs=JSON.parse(JSON.stringify(fnReqs));
  out.fetchStatus=(await p.evalv('document.body.innerText')).split('\n').filter(l=>l.startsWith('返回：')).slice(-1);
  // pi agent mode toggle + quick input
  await focus('Pi Agent 运行卡');
  out.piBefore=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-pi-agent"]'); return {text:n?.innerText, hasQuick:[...(n?.querySelectorAll('input')||[])].some(e=>(e.placeholder||'').includes('快速下发任务'))};})()`);
  out.piAdminClick=await clickIn('eg-pi-agent','管理员'); await sleep(600);
  out.piAfterAdmin=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-pi-agent"]'); return {text:n?.innerText, hasQuick:[...(n?.querySelectorAll('input')||[])].some(e=>(e.placeholder||'').includes('快速下发任务'))};})()`);
  out.piGuestClick=await clickIn('eg-pi-agent','访客'); await sleep(600);
  out.piAfterGuest=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-pi-agent"]'); return {text:n?.innerText, hasQuick:[...(n?.querySelectorAll('input')||[])].some(e=>(e.placeholder||'').includes('快速下发任务'))};})()`);
  // all-card render matrix
  const ids=await p.evalv(`[...document.querySelectorAll('.react-flow__node')].map(n=>n.getAttribute('data-id')).filter(Boolean)`);
  out.cardMatrix=[];
  for(const id of ids){
    const info=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return null; return {id:${JSON.stringify(id)},title:(n.innerText||'').split('\\n').slice(0,4).join(' | ').slice(0,90),len:(n.innerText||'').length,buttons:[...n.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&!b.title;}).length,inputs:[...n.querySelectorAll('input,textarea,select')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0;}).length};})()`);
    out.cardMatrix.push(info);
  }
  out.errors=p.errors; out.bad=p.bad.slice(0,6);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,6)},null,2)); }
finally{await p.close();}
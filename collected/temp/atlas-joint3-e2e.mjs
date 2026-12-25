import { openPage } from './cdp9222-lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-joint3-20261225', { wait: 6500, isolated: true });
const out={};
const reqs=[];
const netFails=[];
p.ws.addEventListener('message', (ev)=>{
  try {
    const m=JSON.parse(ev.data);
    if(m.method==='Network.requestWillBeSent'){
      const u=m.params.request?.url||'';
      if(u.includes('/fn/atlas-canvas/smoke')){
        let body=null; try{body=JSON.parse(m.params.request.postData||'null');}catch{}
        reqs.push({t:Date.now(), id:m.params.requestId, method:m.params.request.method, url:u, bodyLen:(m.params.request.postData||'').length, nodeId:body?.nodeId, tick:body?.vars?.tick, selfTick:body?.selfEntity?.vars?.tick, input:body?.vars?.input, body});
      }
    }
    if(m.method==='Network.loadingFailed'){ netFails.push({id:m.params.requestId, err:m.params.errorText}); }
  } catch {}
});
const closeAnyModal=async()=>{ await p.evalv(`(()=>{const roots=[...document.querySelectorAll('div.fixed.inset-0')]; for(const root of roots.reverse()){ const b=[...root.querySelectorAll('button')].find(b=>{const t=(b.innerText||'').trim(); return t==='关闭'||t==='取消'||b.getAttribute('aria-label')==='关闭';}); if(b){b.click();return;} } })()`); await sleep(150); };
const focusNode=async(query)=>{ for(let a=0;a<4;a++){ await closeAnyModal(); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(450); const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(query)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); if(!set) continue; await sleep(600); const clicked=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold') && !(b.innerText||'').startsWith('Edge ')); const row=rows.find(b=>b.innerText.includes(${JSON.stringify(query)})); if(!row)return false; row.click(); return true;})()`); if(!clicked) continue; await sleep(2600); await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='关闭编辑面板'||b.title==='关闭编辑面板'); if(b)b.click();})()`); await sleep(300); return true;} return false; };
const text=async(id)=>await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
const clickIn=async(id,label,index=0)=>{ const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return {missing:true}; const bs=[...n.querySelectorAll('button')].filter(b=>{const t=(b.innerText||'').trim(); return t===${JSON.stringify(label)}||t.includes(${JSON.stringify(label)});}); const b=bs[${index}]; if(!b)return {missing:true,labels:[...n.querySelectorAll('button')].map(x=>(x.innerText||'').trim()).filter(Boolean)}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const top=document.elementFromPoint(x,y); return {x,y,topOk:!!top&&(top===b||b.contains(top)),text:b.innerText.trim()};})()`); if(!r||r.missing) return r; if(!r.topOk) return {...r,notClickable:true}; await p.clickAt(r.x,r.y); await sleep(300); return r; };
const summarizeReqs=(from=0)=>reqs.slice(from).map(r=>({t:r.t,nodeId:r.nodeId,tick:r.tick,selfTick:r.selfTick,input:r.input,bodyLen:r.bodyLen}));
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=5`)) break; await sleep(1000); }
  out.global=await p.evalv(`(()=>{const t=document.body.innerText; return {href:location.href,hasMock:/静态演示模式|未配置后端地址|检测不到后端/.test(t),nodes:document.querySelectorAll('.react-flow__node').length,assets:[...document.scripts].map(s=>s.src).filter(Boolean).map(s=>s.split('/').pop()).slice(-3)};})()`);

  // --- Timer cascade ---
  out.timerFocused=await focusNode('探针：Timer 级联下游 /fn');
  out.timerInitial=await text('probe-cascade-timer');
  let mark=reqs.length;
  out.set15=await clickIn('probe-cascade-timer','15s');
  await sleep(500);
  out.afterSet15={reqCount:reqs.length-mark, reqs:summarizeReqs(mark), timerText:await text('probe-cascade-timer'), intervalValue:await p.evalv(`document.querySelector('.react-flow__node[data-id="probe-cascade-timer"] input[aria-label="定时间隔秒数"]')?.value`)};
  mark=reqs.length;
  const set1=await p.evalv(`(()=>{const e=document.querySelector('.react-flow__node[data-id="probe-cascade-timer"] input[aria-label="定时间隔秒数"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,'1'); e.dispatchEvent(new Event('input',{bubbles:true})); return e.value;})()`);
  await sleep(400);
  out.afterSet1={set1, reqCount:reqs.length-mark, reqs:summarizeReqs(mark), intervalValue:await p.evalv(`document.querySelector('.react-flow__node[data-id="probe-cascade-timer"] input[aria-label="定时间隔秒数"]')?.value`)};
  mark=reqs.length;
  out.startClick=await clickIn('probe-cascade-timer','开始定时');
  await sleep(300);
  out.afterStart300={reqCount:reqs.length-mark, reqs:summarizeReqs(mark)};
  await sleep(1000);
  out.afterStartTick1={reqCount:reqs.length-mark, reqs:summarizeReqs(mark), timerText:await text('probe-cascade-timer')};
  await sleep(1150);
  out.afterStartTick2={reqCount:reqs.length-mark, reqs:summarizeReqs(mark), timerText:await text('probe-cascade-timer')};
  const beforePauseCount=reqs.length;
  out.pauseClick=await clickIn('probe-cascade-timer','暂停定时');
  await sleep(1200);
  out.afterPause={newReqs:reqs.length-beforePauseCount, reqs:summarizeReqs(beforePauseCount), timerText:await text('probe-cascade-timer')};
  mark=reqs.length;
  out.fireOnce=await clickIn('probe-cascade-timer','触发一次');
  await sleep(500);
  out.afterFireOnce={reqCount:reqs.length-mark, reqs:summarizeReqs(mark), timerText:await text('probe-cascade-timer')};
  mark=reqs.length;
  out.set15Paused=await clickIn('probe-cascade-timer','15s');
  await sleep(500);
  out.afterSet15Paused={reqCount:reqs.length-mark, reqs:summarizeReqs(mark), timerText:await text('probe-cascade-timer')};

  // --- input Enter ---
  out.inputFocused=await focusNode('探针：输入回车 autoRun /fn');
  out.inputInitial=await text('probe-input-fn');
  mark=reqs.length;
  const inpRect=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="probe-input-fn"]'); const e=n?.querySelector('input[type="text"]'); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if(inpRect){ await p.clickAt(inpRect.x,inpRect.y); await p.typeText('alpha'); await p.key('Enter'); await sleep(900); }
  out.inputAlphaEnter={reqCount:reqs.length-mark, reqs:summarizeReqs(mark), text:await text('probe-input-fn')};
  mark=reqs.length;
  // second scenario: wait after type before Enter
  const inpRect2=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="probe-input-fn"]'); const e=n?.querySelector('input[type="text"]'); if(!e)return null; e.focus(); e.select?.(); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if(inpRect2){ await p.clickAt(inpRect2.x,inpRect2.y); await p.key('a', 'KeyA', 2); await p.typeText('beta'); await sleep(700); const mid={reqCount:reqs.length-mark, reqs:summarizeReqs(mark)}; await p.key('Enter'); await sleep(700); out.inputBetaWaitEnter={mid, reqCount:reqs.length-mark, reqs:summarizeReqs(mark), text:await text('probe-input-fn')}; }

  // --- fetch -> pi 3 clicks ---
  out.fetchFocused=await focusNode('e.g. Fetch 执行卡 · /fn 或 HTTP（/api/health）');
  out.fetchInitial=await text('eg-fetch-card');
  mark=reqs.length;
  const clickLog=[];
  for(let i=0;i<3;i++){
    const r=await clickIn('eg-fetch-card','执行 /fn');
    clickLog.push({i, ok:r&&!r.missing&&!r.notClickable, r});
    await sleep(450);
  }
  await sleep(800);
  out.fetchThreeClicks={clicks:clickLog, reqCount:reqs.length-mark, reqs:summarizeReqs(mark), text:await text('eg-fetch-card'), status:await p.evalv(`document.body.innerText.split('\\n').filter(l=>/Payload too large|返回：|运行失败|错误/.test(l)).slice(-10)`)};

  out.errors=p.errors; out.bad=p.bad.slice(0,10); out.netFails=netFails.slice(0,10);
  console.log(JSON.stringify(out,null,2));
} catch(e){ console.error('ERR', e.stack||e); console.log(JSON.stringify({partial:out,errors:p.errors,bad:p.bad.slice(0,5)},null,2)); }
finally { await p.close(); }
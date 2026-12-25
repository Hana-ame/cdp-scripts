import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const results={};
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 8000, isolated: true });
const h = attach(p);
const focus=async(q,{keep=false}={})=>{ const ok=await h.focus(q); await sleep(500); if(!keep){ await h.closeInspector(); await sleep(250);} return ok; };
const nodeText=async(id)=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
const clickNodeButton=async(id, label)=>{
  const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return null; const els=[...n.querySelectorAll('button,[role=button]')].filter(e=>{const r=e.getBoundingClientRect();const t=(e.innerText||e.getAttribute('aria-label')||'').trim(); return r.width>0&&r.height>0&&t.includes(${JSON.stringify(label)});}); if(!els.length) return {missing:true, labels:[...n.querySelectorAll('button')].map(b=>(b.innerText||b.getAttribute('aria-label')||'').trim()).slice(0,12)}; const b=els[0]; b.scrollIntoView({block:'center',inline:'center'}); return {missing:false};})()`);
  if(!r||r.missing) return {missing:true, detail:r};
  await sleep(400);
  const r2=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); const els=[...n.querySelectorAll('button,[role=button]')].filter(e=>{const r=e.getBoundingClientRect();const t=(e.innerText||e.getAttribute('aria-label')||'').trim(); return r.width>0&&r.height>0&&t.includes(${JSON.stringify(label)});}); const b=els[0]; if(!b)return null; const r=b.getBoundingClientRect(); const cx=r.x+r.width/2, cy=r.y+r.height/2; const top=document.elementFromPoint(cx,cy); return {x:cx,y:cy,topOk:!!top&&(top===b||b.contains(top)),txt:(b.innerText||'').trim().slice(0,60)};})()`);
  if(!r2) return {missing:'after-scroll'};
  await p.clickAt(r2.x,r2.y); await sleep(300); return r2;
};
try {
  // 1 slider + downstream monitor
  await focus('拖动条');
  results.sliderBefore = (await nodeText('demo-slider-node'))?.match(/输出：\d+/)?.[0];
  const sr=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-slider-node"]'); const e=n?.querySelector('input[type=range]'); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x+r.width*0.66,y:r.y+r.height/2};})()`);
  await p.clickAt(sr.x,sr.y); await p.key('End','End'); await sleep(1800);
  results.sliderAfter = (await nodeText('demo-slider-node'))?.match(/输出：\d+/)?.[0];
  await focus('交互控件下游实时监视器');
  results.monitorAfterSlider = await nodeText('demo-controls-monitor');

  // 2 image button click + script click callback
  await focus('四态图片按钮示例');
  const ibBtn=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-button-node"]'); const b=n?.querySelector('button[aria-label]'); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,label:b.getAttribute('aria-label'),pressed:b.getAttribute('aria-pressed')};})()`);
  results.imageBtnBefore = ibBtn;
  if(ibBtn) await p.clickAt(ibBtn.x,ibBtn.y);
  await sleep(1800);
  results.imageBtnAfterText = await nodeText('demo-image-button-node');
  await focus('交互控件下游实时监视器');
  results.monitorAfterImage = await nodeText('demo-controls-monitor');

  // 3 FSM transition + monitor delivery
  await focus('状态 A：IDLE');
  results.fsmIdleBefore = await nodeText('fsm-idle');
  results.fsmClick = await clickNodeButton('fsm-idle','▶ 启动');
  await sleep(2600);
  results.fsmIdleAfter = await nodeText('fsm-idle');
  await focus('状态 B：RUNNING');
  results.fsmRunningAfter = await nodeText('fsm-running');
  await focus('状态机监视器');
  results.fsmMonitorAfter = await nodeText('fsm-monitor');

  // 4 onSubmit input
  await focus('vars 驱动形态演示');
  const ir=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]'); const e=[...n.querySelectorAll('input')].find(x=> (x.placeholder||'').includes('输入新标题')); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if(ir){ await p.clickAt(ir.x,ir.y); await p.key('a','KeyA',2); await p.typeText('E2E提交标题'); await sleep(400); await p.key('Enter','Enter'); await sleep(2200); }
  results.varMorphAfter = await nodeText('demo-var-morph');

  // 5 legacy markdown buttons
  await focus('纯正文 Markdown');
  results.mdButtons = await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]'); return n?[...n.querySelectorAll('button')].map(b=>(b.innerText||'').trim()).filter(Boolean):[];})()`);
  results.mdScriptClick = await clickNodeButton('eg-markdown-buttons','script 按钮');
  await sleep(1800);
  results.bodyAfterMdScript = (await p.evalv('document.body.innerText')).match(/[^\n]*(Markdown\+Buttons|输出：)[^\n]*/g)?.slice(-5) || [];
  results.mdHttpClick = await clickNodeButton('eg-markdown-buttons','proxy_http GET');
  await sleep(5000);
  results.bodyAfterMdHttp = (await p.evalv('document.body.innerText')).match(/[^\n]*(HTTP|请求|输出：)[^\n]*/g)?.slice(-8) || [];

  // 6 manual refresh button in inspector
  await focus('拖动条控件示例',{keep:true});
  results.inspectorRefreshBtn = await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='刷新控件脚本'||(b.title||'').includes('重新执行控件脚本')); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,visible:r.width>0&&r.height>0};})()`);
  if(results.inspectorRefreshBtn){ await p.clickAt(results.inspectorRefreshBtn.x,results.inspectorRefreshBtn.y); await sleep(1500); results.bodyAfterRefresh=(await p.evalv('document.body.innerText')).match(/[^\n]*刷新控件[^\n]*/g)?.slice(-3)||[]; }
  await h.closeInspector(); await sleep(300);

  // 7 rooms directory
  const rb=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='房间目录'); if(!b)return null; b.click(); return true;})()`);
  await sleep(900);
  results.roomsUrl = await p.evalv('location.href');
  results.roomsModalHasList = await p.evalv(`(()=>{const t=document.body.innerText; return {hasRoomList:t.includes('房间列表'), hasAtlasMain:t.includes('atlas-main'), sample:t.slice(t.indexOf('房间列表')>=0?Math.max(0,t.indexOf('房间列表')-50):0, (t.indexOf('房间列表')>=0?t.indexOf('房间列表'):0)+260)};})()`);
  await h.closeModal(); await sleep(300);

  results.errors=p.errors; results.bad=p.bad.slice(0,10);
  console.log(JSON.stringify(results,null,2));
} catch(e) {
  console.error('E2E ERROR', e.stack||e);
  console.log(JSON.stringify({partial:results, errors:p.errors, bad:p.bad.slice(0,5)},null,2));
} finally { await p.close(); }


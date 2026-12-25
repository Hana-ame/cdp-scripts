import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6000,isolated:true});
const h=attach(p);
async function focusNode(q,{exact=true}={}){
  for(let a=0;a<3;a++){
    await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`); await sleep(500);
    const needle=JSON.stringify(q);
    await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${needle}); e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await sleep(800);
    const cmp=exact?`t===${needle}`:`t.includes(${needle})`;
    const ok=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); const hit=rows.find(b=>{const t=(b.querySelector('.truncate.text-xs.font-semibold').innerText||'').trim(); return ${cmp};}); if(!hit)return false; hit.click(); return true;})()`);
    if(ok){ await sleep(2400); return true; }
  }
  throw new Error('focus failed '+q);
}
const nt=async(id)=>p.evalv(`document.querySelector('.react-flow__node[data-id="${id}"]')?.innerText||null`);
const out={};
try{
  for(let i=0;i<30;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=10`)) break; await sleep(1000); }
  // A) all-in-one actual interactions
  await focusNode('e.g. 全能控件用法百科（点页签切换）'); await h.closeInspector(); await sleep(500);
  const ai0=await nt('eg-all-in-one');
  await h.clickNode('eg-all-in-one','测试 +1',{exact:false}); await sleep(500); const ai1=await nt('eg-all-in-one');
  await h.clickNode('eg-all-in-one','测试 +1',{exact:false}); await sleep(500); const ai2=await nt('eg-all-in-one');
  // slider drag via keyboard End
  const slider=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const s=n.querySelector('input[type=range]'); if(!s)return null; s.scrollIntoView({block:'center'}); const r=s.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,val:s.value};})()`);
  let aiAfterSlider=null;
  if(slider){ await p.clickAt(slider.x,slider.y); await sleep(200); await p.key('End','End'); await sleep(700); aiAfterSlider=await nt('eg-all-in-one'); }
  out.allInOne={initialHasCount0:ai0.includes('测试 +1 (0)'),after1:(ai1.match(/测试 \+1 \(\d+\)/g)||[]),after2:(ai2.match(/测试 \+1 \(\d+\)/g)||[]),slider,afterSliderText:aiAfterSlider?aiAfterSlider.slice(-300):null};

  // B) FSM direct lifecycle
  await focusNode('状态 A：IDLE 待机'); await h.closeInspector(); await sleep(400);
  const mon0=await nt('fsm-monitor');
  const idle0=await nt('fsm-idle');
  await h.clickNode('fsm-idle','▶ 启动',{exact:false}); await sleep(900);
  const mon1=await nt('fsm-monitor');
  await focusNode('状态 B：RUNNING 运行中'); await h.closeInspector(); await sleep(400);
  const run1=await nt('fsm-running');
  await h.clickNode('fsm-running','⏸ 暂停',{exact:false}); await sleep(900);
  const mon2=await nt('fsm-monitor');
  await focusNode('状态 C：PAUSED 已暂停'); await h.closeInspector(); await sleep(400);
  const pause1=await nt('fsm-paused');
  await h.clickNode('fsm-paused','▶ 恢复',{exact:false}); await sleep(900);
  const mon3=await nt('fsm-monitor');
  await focusNode('状态 B：RUNNING 运行中'); await h.closeInspector(); await sleep(400);
  await h.clickNode('fsm-running','✓ 完成',{exact:false}); await sleep(900);
  const mon4=await nt('fsm-monitor');
  await focusNode('状态 D：DONE 已完成'); await h.closeInspector(); await sleep(400);
  const done1=await nt('fsm-done');
  await h.clickNode('fsm-done','↻ 重新开始',{exact:false}); await sleep(900);
  const mon5=await nt('fsm-monitor');
  await focusNode('状态 A：IDLE 待机'); await h.closeInspector(); await sleep(400);
  const idleFinal=await nt('fsm-idle');
  // clear log
  await focusNode('状态机监视器 · 转移日志'); await h.closeInspector(); await sleep(400);
  await h.clickNode('fsm-monitor','清空日志',{exact:false}); await sleep(600);
  const monAfterClear=await nt('fsm-monitor');
  out.fsm={mon0,idle0:idle0?.slice(0,220),mon1,run1:run1?.slice(0,220),mon2,pause1:pause1?.slice(0,220),mon3,mon4,done1:done1?.slice(0,220),mon5,idleFinal:idleFinal?.slice(0,220),monAfterClear};

  // C) EFSM edge channel single transition
  await focusNode('Edge 状态 A：IDLE 待机'); await h.closeInspector(); await sleep(400);
  const ei0=await nt('efsm-idle');
  await h.clickNode('efsm-idle','▶ 写入 start 连线',{exact:false}); await sleep(800);
  const ei1=await nt('efsm-idle');
  await focusNode('Edge 状态 B：RUNNING 运行中'); await h.closeInspector(); await sleep(400);
  const er0=await nt('efsm-running');
  await h.clickNode('efsm-running','✓ 签收连线',{exact:false}); await sleep(900);
  const er1=await nt('efsm-running');
  out.efsm={idleBefore:ei0?.slice(0,260),idleAfterSend:ei1?.slice(0,260),runningBefore:er0?.slice(0,300),runningAfterAccept:er1?.slice(0,300)};

  // D) media / pi agent render surface
  const media={};
  await focusNode('⑦ 视频节点示例'); await h.closeInspector(); await sleep(400);
  media.video=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-video-node"]'); return {text:n.innerText, inputs:[...n.querySelectorAll('input')].map(i=>i.placeholder), buttons:[...n.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean)};})()`);
  await focusNode('⑤ PDF 图片查看器（逐页解包 · 一次性加载）'); await h.closeInspector(); await sleep(400);
  media.pdf=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pdf-reader"]'); return {text:n.innerText.slice(0,300), inputs:[...n.querySelectorAll('input')].map(i=>i.placeholder), buttons:[...n.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean)};})()`);
  await focusNode('e.g. Pi Agent 运行卡（pi_agent）'); await h.closeInspector(); await sleep(600);
  media.pi=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-pi-agent"]'); return {text:n.innerText.slice(0,500), inputs:[...n.querySelectorAll('input,textarea,select')].map(i=>({ph:i.placeholder||'',val:i.value||''})).slice(0,12)};})()`);
  out.media=media;

  // E) inspector open/close
  await focusNode('⑥ 图片节点示例'); await sleep(300);
  const inspectOpen=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.title==='关闭编辑面板'); return {open:!!b, panelText:b?b.closest('div')?.innerText?.slice(0,80):null};})()`);
  await h.closeInspector(); await sleep(400);
  const inspectClosed=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.title==='关闭编辑面板'); return !b;})()`);
  out.inspector={focusOpened:inspectOpen.open,closedAfterClick:inspectClosed};

  // F) node drag + canvas zoom/pan
  await focusNode('④ vars 驱动形态演示'); await h.closeInspector(); await sleep(400);
  const beforeDrag=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]'); const r=n.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height};})()`);
  await p.drag(beforeDrag.x+beforeDrag.w/2, beforeDrag.y+10, beforeDrag.x+beforeDrag.w/2+90, beforeDrag.y+50, 16); await sleep(700);
  const afterDrag=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]'); const r=n.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height};})()`);
  const tf=async()=>p.evalv(`document.querySelector('.react-flow__viewport')?.style.transform||''`);
  const tf0=await tf();
  // wheel zoom at blank canvas bottom right
  const vp=await p.evalv(`(()=>{const r=document.querySelector('.react-flow').getBoundingClientRect(); return {x:r.x+r.width-120,y:r.y+r.height-120};})()`);
  await p.mouse('mouseMoved',vp.x,vp.y,{button:'none'}); await p.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:vp.x,y:vp.y,deltaX:0,deltaY:-240}); await sleep(600);
  const tf1=await tf();
  // pan drag blank canvas
  await p.drag(vp.x,vp.y,vp.x-120,vp.y-60,14); await sleep(500);
  const tf2=await tf();
  out.canvas={beforeDrag,afterDrag,delta:{x:+(afterDrag.x-beforeDrag.x).toFixed(1),y:+(afterDrag.y-beforeDrag.y).toFixed(1)},tf0,tf1,tf2};

  out.errors=p.errors; out.bad=p.bad;
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error('ERR',e.stack||String(e)); out.errors=p.errors; out.bad=p.bad; console.log(JSON.stringify(out,null,2)); }
finally{ await p.close(); }

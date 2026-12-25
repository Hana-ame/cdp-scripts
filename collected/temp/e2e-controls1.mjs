import {openPage} from './cdp9222-lib.mjs';
import {attach} from './e2e-helpers.mjs';
import fs from 'node:fs';
const URL='http://localhost:8787/atlas-e2e-20261225';
const p=await openPage(URL,{wait:9500});
const h=attach(p);
const results=[];
const rec=(name,pass,detail)=>{results.push({name,pass,detail}); console.log((pass?'PASS':'FAIL')+' | '+name+' | '+JSON.stringify(detail));};
const keyCode=async(key,code,vk)=>{await p.send('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:vk});await p.send('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:vk});};
const focusRangeAndKey=async(id,ariaExpr,key,vk)=>{await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');const e=[...n.querySelectorAll('input[type=range]')][${ariaExpr}];if(e)e.focus();return !!e;})()`); await keyCode(key,key,vk); await p.sleep(700);};
const test=async(name,fn)=>{try{const r=await fn(); rec(name,!!r.pass,r.detail||r);}catch(e){rec(name,false,{error:String(e&&e.stack||e)});} };
// 1 sem chain
await test('语义源/分发/汇聚：按钮 +1 / -1 与上下游传播',async()=>{
  await h.focus('sem-source'); const t0=await h.nodeText('sem-source');
  await h.clickNode('sem-source','出口1 +1'); await p.sleep(900); const t1=await h.nodeText('sem-source');
  await h.focus('sem-fanout'); const tf=await h.nodeText('sem-fanout');
  await h.focus('sem-fanin'); const tn=await h.nodeText('sem-fanin');
  await h.focus('sem-source'); await h.clickNode('sem-source','-1'); await p.sleep(900); const t2=await h.nodeText('sem-source');
  return {pass:t0.includes('= 1')&&t1.includes('= 2')&&tf.includes('入口1 = 2')&&tn.includes('[2, 4, 20]')&&t2.includes('= 1'),detail:{sourceBefore:t0.replace(/\n+/g,' | ').slice(0,140),sourceAfterPlus:t1.replace(/\n+/g,' | ').slice(0,140),fanout:tf.replace(/\n+/g,' | ').slice(0,180),fanin:tn.replace(/\n+/g,' | ').slice(0,180),sourceAfterMinus:t2.replace(/\n+/g,' | ').slice(0,140)}};
});
await test('N→1 汇聚器：求和/均值/拼接 + 多行输入',async()=>{
  await h.focus('sem-fanin'); const t0=await h.nodeText('sem-fanin');
  await h.clickNode('sem-fanin','求和'); await p.sleep(700); const t1=await h.nodeText('sem-fanin');
  await h.clickNode('sem-fanin','均值'); await p.sleep(700); const t2=await h.nodeText('sem-fanin');
  await h.clickNode('sem-fanin','拼接'); await p.sleep(700); const t3=await h.nodeText('sem-fanin');
  let ta=null; try{ta=await h.setField('sem-fanin','请输入多行内容','3'); await p.sleep(700);}catch(e){}
  const t4=await h.nodeText('sem-fanin');
  return {pass:t1.includes('汇总=13')&&t2.includes('汇总=4.33')&&t3.includes('汇总=1,2,10'),detail:{initial:t0.replace(/\n+/g,' | ').slice(0,160),sum:t1.match(/有效[^\n]+/)?.[0],avg:t2.match(/有效[^\n]+/)?.[0],join:t3.match(/有效[^\n]+/)?.[0],afterInput:t4.match(/有效[^\n]+/)?.[0]||t4.slice(0,120)}};
});
// 2 slider
await test('拖动条：键盘调整、松手派生输出与监视器联动',async()=>{
  await h.focus('demo-slider-node'); const t0=await h.nodeText('demo-slider-node');
  await focusRangeAndKey('demo-slider-node','0','End',35); await p.sleep(700); const t1=await h.nodeText('demo-slider-node');
  await fitWait(0);
  // second slider scale via Home? set to max End
  await h.focus('demo-slider-node'); await focusRangeAndKey('demo-slider-node','1','End',35); await p.sleep(700); const t2=await h.nodeText('demo-slider-node');
  // drag first slider back toward middle
  const rect=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-slider-node"]');const e=n.querySelectorAll('input[type=range]')[0];const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()`);
  await p.drag(rect.x+rect.w-2, rect.y+rect.h/2, rect.x+rect.w*0.5, rect.y+rect.h/2, 10); await p.sleep(900); const t3=await h.nodeText('demo-slider-node');
  await h.focus('demo-controls-monitor'); const tm=await h.nodeText('demo-controls-monitor');
  return {pass:t0.includes('60%')&&t1.includes('100%')&&t1.includes('输出：150')&&t2.includes('3.0×')&&tm.includes('拖动条：'),detail:{initial:t0.replace(/\n+/g,' | ').slice(0,180),afterEnd:t1.replace(/\n+/g,' | ').slice(0,180),afterScale:t2.replace(/\n+/g,' | ').slice(0,180),afterDrag:t3.replace(/\n+/g,' | ').slice(0,180),monitor:tm.replace(/\n+/g,' | ').slice(0,260)}};
});
async function fitWait(ms){ if(ms){await p.sleep(ms);} }
// 3 pad2d
await test('2D Pad：拖动改变向量、下游监视器联动、复位归中',async()=>{
  await h.focus('demo-pad2d-node'); const t0=await h.nodeText('demo-pad2d-node');
  const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pad2d-node"]');const e=n.querySelector('[role=slider]');if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()`);
  if(!r) return {pass:false,detail:{error:'no pad role=slider',text:t0.slice(0,300)}};
  await p.drag(r.x+r.w*0.5, r.y+r.h*0.5, r.x+r.w*0.75, r.y+r.h*0.25, 12); await p.sleep(900); const t1=await h.nodeText('demo-pad2d-node');
  await h.focus('demo-controls-monitor'); const tm=await h.nodeText('demo-controls-monitor');
  await h.focus('demo-pad2d-node'); await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pad2d-node"]');const b=n.querySelector('button[title="复位到中心"]');if(b)b.click();})()`); await p.sleep(700); const t2=await h.nodeText('demo-pad2d-node');
  return {pass:/向量：\(60, -22\)|向量：\(0, 0\)/.test(t0)&&!t1.includes('向量：(60, -22)')&&tm.includes('2D Pad：')&&t2.includes('向量：(0, 0)'),detail:{initial:t0.replace(/\n+/g,' | ').slice(0,220),afterDrag:t1.replace(/\n+/g,' | ').slice(0,220),monitor:tm.replace(/\n+/g,' | ').slice(0,260),afterReset:t2.replace(/\n+/g,' | ').slice(0,220)}};
});
// 4 image button
await test('四态图片按钮：点击切换 ON/OFF、计数与监视器一致',async()=>{
  await h.focus('demo-image-button-node'); const t0=await h.nodeText('demo-image-button-node');
  await h.clickNode('demo-image-button-node','ON',{exact:false}); await p.sleep(900); const t1=await h.nodeText('demo-image-button-node');
  await h.focus('demo-controls-monitor'); const tm=await h.nodeText('demo-controls-monitor');
  await h.focus('demo-image-button-node'); await h.clickNode('demo-image-button-node','OFF',{exact:false}); await p.sleep(900); const t2=await h.nodeText('demo-image-button-node');
  return {pass:/状态：ON/.test(t0)&&/状态：OFF|待机/.test(t1)&&tm.includes('图片按钮：OFF')&&/状态：ON/.test(t2),detail:{initial:t0.replace(/\n+/g,' | ').slice(0,200),afterClick:t1.replace(/\n+/g,' | ').slice(0,220),monitor:tm.replace(/\n+/g,' | ').slice(0,240),afterSecond:t2.replace(/\n+/g,' | ').slice(0,200)}};
});
// 5 checklist
await test('任务清单：点击勾选待办并同步下游汇总卡',async()=>{
  await h.focus('demo-flow-checklist'); const t0=await h.nodeText('demo-flow-checklist');
  const btns=await p.evalv(`[...document.querySelectorAll('.react-flow__node[data-id="demo-flow-checklist"] button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&!b.title;}).map(b=>(b.innerText||'').trim()).filter(Boolean)`);
  let clicked=null; try{ clicked=await h.clickNode('demo-flow-checklist','双击可新增',{exact:false}); }catch(e){}
  await p.sleep(900); const t1=await h.nodeText('demo-flow-checklist');
  await h.focus('demo-flow-aggregator'); const ta=await h.nodeText('demo-flow-aggregator');
  return {pass:t0.includes('[ ] 双击可新增')&&t1.includes('[x] 双击可新增')&&ta.includes('in-1 清单入口'),detail:{buttons:btns,initial:t0.replace(/\n+/g,' | ').slice(0,220),afterClick:t1.replace(/\n+/g,' | ').slice(0,220),aggregator:ta.replace(/\n+/g,' | ').slice(0,280)}};
});
// 6 flow source & aggregator
await test('数据流：+10/-10 数值发生器、emitDownstream、聚合器刷新与清零',async()=>{
  await h.focus('demo-flow-source'); const t0=await h.nodeText('demo-flow-source');
  await h.clickNode('demo-flow-source','+10'); await p.sleep(900); const t1=await h.nodeText('demo-flow-source');
  await h.clickNode('demo-flow-source','沿连线推送事件',{exact:false}); await p.sleep(1200); const t2=await h.nodeText('demo-flow-source');
  await h.focus('demo-flow-aggregator'); const ta=await h.nodeText('demo-flow-aggregator');
  await h.clickNode('demo-flow-aggregator','手动刷新上游',{exact:false}); await p.sleep(900); const ta2=await h.nodeText('demo-flow-aggregator');
  await h.clickNode('demo-flow-aggregator','清零推送加成',{exact:false}); await p.sleep(700); const ta3=await h.nodeText('demo-flow-aggregator');
  return {pass:t0.includes('当前输出数值：50')&&t1.includes('当前输出数值：60')&&ta.includes('in-2 数值汇总')&&ta3.includes('最近推送：已清零推送加成'),detail:{before:t0.replace(/\n+/g,' | ').slice(0,220),afterPlus:t1.replace(/\n+/g,' | ').slice(0,220),afterEmit:t2.replace(/\n+/g,' | ').slice(0,240),aggregator:ta.replace(/\n+/g,' | ').slice(0,320),afterRefresh:ta2.replace(/\n+/g,' | ').slice(0,260),afterClear:ta3.replace(/\n+/g,' | ').slice(0,260)}};
});
// 7 var morph
await test('vars 驱动形态：改标题、切色、放大、位移、重置',async()=>{
  await h.focus('demo-var-morph'); const t0=await h.nodeText('demo-var-morph');
  const r0=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]');const r=n.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),style:n.firstElementChild?.getAttribute('style')?.slice(0,160)};})()`);
  await h.clickNode('demo-var-morph','放大宽高'); await p.sleep(700); const r1=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]');const r=n.getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height)};})()`); const t1=await h.nodeText('demo-var-morph');
  await h.clickNode('demo-var-morph','切 type/色'); await p.sleep(700); const r2=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]');const r=n.getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height)};})()`); const t2=await h.nodeText('demo-var-morph');
  await h.clickNode('demo-var-morph','重置'); await p.sleep(700); const t3=await h.nodeText('demo-var-morph');
  const rt=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-var-morph"]');const r=n.getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height)};})()`);
  return {pass:t0.includes('当前：380×205')&&r1.w>r0.w&&t3.includes('当前：380×205')&&rt.w===r0.w,detail:{initial:t0.replace(/\n+/g,' | ').slice(0,220),rect0:r0,afterResize:t1.replace(/\n+/g,' | ').slice(0,220),rect1:r1,afterType:t2.replace(/\n+/g,' | ').slice(0,220),rect2:r2,afterReset:t3.replace(/\n+/g,' | ').slice(0,220),rectReset:rt}};
});
fs.writeFileSync(process.env.TEMP+'/e2e-controls1-results.json',JSON.stringify({results,errors:p.errors,bad:p.bad},null,2));
console.log('SUMMARY',results.filter(r=>r.pass).length+'/'+results.length,'ERR',p.errors,'BAD',p.bad.slice(0,5));
await p.close(); process.exit(0);
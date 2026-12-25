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
  // 1) all-in-one slider real click + keyboard
  await focusNode('e.g. 全能控件用法百科（点页签切换）'); await h.closeInspector(); await sleep(400);
  const sl=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const s=n.querySelector('input[type=range]'); if(!s)return null; s.scrollIntoView({block:'center'}); return true;})()`); await sleep(700);
  const slr=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const s=n.querySelector('input[type=range]'); const r=s.getBoundingClientRect(); const cx=r.x+r.width*0.85, cy=r.y+r.height/2; const top=document.elementFromPoint(cx,cy); return {x:cx,y:cy,w:r.width,val:s.value,topOk:top===s||s.contains(top),top:top?top.tagName+'.'+String(top.className).slice(0,30):null};})()`);
  await p.clickAt(slr.x,slr.y); await sleep(700);
  const slAfterClick=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const s=n.querySelector('input[type=range]'); return {val:s.value,text:n.innerText.slice(-260)};})()`);
  await p.key('ArrowLeft','ArrowLeft'); await sleep(600);
  const slAfterLeft=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); const s=n.querySelector('input[type=range]'); return {val:s.value,text:n.innerText.slice(-260)};})()`);
  out.allInOneSlider={slr,afterClick:slAfterClick,afterLeft:slAfterLeft};

  // 2) Inspector open/close via toolbar edit button
  await focusNode('⑥ 图片节点示例'); await h.closeInspector(); await sleep(400);
  const hov=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const r=n.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+14};})()`);
  await p.mouse('mouseMoved',hov.x,hov.y,{button:'none'}); await sleep(300);
  const editBtn=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const b=[...n.querySelectorAll('button')].find(b=>b.title==='编辑属性 / 组件 / 端口 / 按钮'); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height,topOk:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b};})()`);
  if(editBtn){ await p.clickAt(editBtn.x,editBtn.y); await sleep(900); }
  const inspOpen=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.title==='关闭编辑面板'); return {open:!!b, bodyHasInspector:document.body.innerText.includes('运行日志'), panelSample:b?(b.closest('[class*="fixed"],aside,div')?.innerText||'').slice(0,300):null};})()`);
  await h.closeInspector(); await sleep(500);
  const inspClosed=await p.evalv(`!!([...document.querySelectorAll('button')].find(b=>b.title==='关闭编辑面板'))`);
  out.inspector={editBtn,opened:inspOpen.open,panelHasRunLogs:inspOpen.bodyHasInspector,panelSample:inspOpen.panelSample,closed:!inspClosed};

  // 3) fetch auto run real result and status/log
  await focusNode('e.g. Fetch 执行卡 · /fn 或 HTTP（/api/health）'); await h.closeInspector(); await sleep(500);
  await p.evalv(`(()=>{const orig=window.fetch.bind(window); window.__cap=[]; window.fetch=async(...args)=>{const resp=await orig(...args); if(String(args[0]).includes('/fn/atlas-canvas/smoke')) window.__cap.push({status:resp.status}); return resp;};})()`);
  // set input via focus + insertText
  const fpos=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const ta=n.querySelector('textarea'); if(!ta)return null; ta.scrollIntoView({block:'center'}); return true;})()`); await sleep(600);
  const tar=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const ta=n.querySelector('textarea'); const r=ta.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await p.clickAt(tar.x,tar.y); await p.key('a','KeyA',2); await p.typeText('真值测试'); await sleep(1800);
  const bodyLines=await p.evalv(`document.body.innerText.split('\\n').filter(l=>l.includes('返回：')||l.includes('变更：')||l.includes('真值测试')).slice(-12)`);
  const fetchNodeText=await nt('eg-fetch-card');
  const cap=await p.evalv('window.__cap');
  // open inspector and read运行日志
  await p.mouse('mouseMoved',hov.x,hov.y,{button:'none'});
  const fedit=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-fetch-card"]'); const b=[...n.querySelectorAll('button')].find(b=>b.title==='编辑属性 / 组件 / 端口 / 按钮'); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if(fedit){ await p.clickAt(fedit.x,fedit.y); await sleep(1000); }
  const panel=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.title==='关闭编辑面板'); if(!b)return null; const root=b.closest('div.fixed')||b.parentElement?.parentElement||document.body; const t=root.innerText; const i=t.indexOf('运行日志'); return {hasRunLog:t.includes('运行日志'),around:i>=0?t.slice(i,i+900):t.slice(-900)};})()`);
  out.fetch={focused:!!fpos,cap,bodyLines,fetchNodeText:fetchNodeText?.slice(0,500),panel};

  // 4) markdown script button + annotation bg
  await focusNode('e.g. 纯正文 Markdown + buttons[] 静态按钮卡'); await h.closeInspector(); await sleep(500);
  const bgBefore=await p.evalv(`(()=>{const n=[...document.querySelectorAll('.react-flow__node-annotation,[data-id^="ann-node:"]')]; const all=[...document.querySelectorAll('*')].filter(e=>(e.innerText||'').includes('ZONE E')&&e.children.length<6); return all.slice(0,2).map(e=>getComputedStyle(e).backgroundColor);})()`);
  await h.clickNode('eg-markdown-buttons','script 按钮',{exact:false}); await sleep(900);
  const bodyLines2=await p.evalv(`document.body.innerText.split('\\n').filter(l=>l.includes('Markdown+Buttons')||l.includes('egClicks')).slice(-8)`);
  out.markdown={bgBefore,bodyLines:bodyLines2,nodeText:(await nt('eg-markdown-buttons'))?.slice(0,300)};

  out.errors=p.errors; out.bad=p.bad;
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error('ERR',e.stack||String(e)); out.errors=p.errors; out.bad=p.bad; console.log(JSON.stringify(out,null,2)); }
finally{ await p.close(); }

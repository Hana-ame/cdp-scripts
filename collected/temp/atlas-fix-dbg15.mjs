import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225', { wait: 6000, isolated: true });
const h = attach(p);
try {
  for(let i=0;i<30;i++){ if(await p.evalv(`!!document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]')`)) break; await sleep(1000); }
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`);
  await sleep(500);
  await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,'纯正文 Markdown'); e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await sleep(700);
  await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const row=[...root.querySelectorAll('button')].find(b=>b.querySelector('.truncate.text-xs.font-semibold') && !(b.innerText||'').startsWith('Edge ')); row.click();})()`);
  await sleep(3000);
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.title==='关闭编辑面板'); if(b)b.click();})()`); await sleep(500);
  const info=JSON.parse(await p.evalv(`JSON.stringify((()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('proxy_http')); const r=b.getBoundingClientRect(); const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return {x:r.x+r.width/2,y:r.y+r.height/2,topOk:!!t&&(t===b||b.contains(t)),text:b.innerText,rect:r.toJSON()};})())`));
  console.log('btn', JSON.stringify(info));
  const reqBefore = p.requests ? p.requests.length : null;
  await p.clickAt(info.x, info.y); await sleep(2200);
  const lines=(await p.evalv('document.body.innerText')).split('\n').filter(l=>/请求|HTTP|health|输出：/.test(l));
  console.log('statusLines', JSON.stringify(lines));
  console.log('reqCount', reqBefore, p.requests ? p.requests.length : null, JSON.stringify(p.requests ? p.requests.filter(r=>String(r.url||r).includes('health')).slice(-3) : []));
  console.log('errors', JSON.stringify(p.errors));
} finally { await p.close(); }

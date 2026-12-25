import {openPage} from './cdp9222-lib.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9500});
const clickTitle=async(prefix)=>{const r=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&((b.title||'').startsWith(${JSON.stringify(prefix)})||(b.getAttribute('aria-label')||'')===${JSON.stringify(prefix)});});if(!b)return null;const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);await p.clickAt(r.x,r.y);await p.sleep(500);return r;};
await clickTitle('定位'); await p.sleep(300); await p.typeText('世界观设定'); await p.sleep(700);
console.log('MATCHES',await p.evalv(`[...document.querySelectorAll('button')].filter(b=>(b.innerText||'').includes('世界观设定')).map(b=>b.innerText.replace(/\\n+/g,' | ').slice(0,120))`));
await p.key('Enter','Enter'); await p.sleep(1500);
console.log('SELECTED',await p.evalv(`[...document.querySelectorAll('.react-flow__node')].filter(n=>/selected/.test(n.className)).map(n=>n.getAttribute('data-id'))`));
// collab modal
await clickTitle('多人协同'); await p.sleep(1000);
console.log('COLLAB',JSON.stringify(await p.evalv(`(()=>{const roots=[...document.querySelectorAll('div.fixed.inset-0')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0;}); return {fixedCount:roots.length,texts:roots.map(e=>(e.innerText||'').slice(0,700))};})()`)));
await p.key('Escape','Escape'); await p.sleep(400);
// room directory click
const before=await p.evalv(`location.href`);
await clickTitle('房间目录'); await p.sleep(2500);
console.log('ROOMDIR',JSON.stringify(await p.evalv(`({before:${JSON.stringify('x')},url:location.href,text:document.body.innerText.slice(0,300),nodes:document.querySelectorAll('.react-flow__node').length,hasDialog:!![...document.querySelectorAll('div.fixed.inset-0')].find(e=>{const r=e.getBoundingClientRect();return r.width>0&&(e.innerText||'').includes('已有房间');})})`)));
console.log('BEFORE',before,'ERR',p.errors,'BAD',p.bad);
await p.close(); process.exit(0);

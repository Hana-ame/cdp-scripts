import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
await h.focus('eg-all-in-one'); await p.sleep(300); await h.closeInspector(); await p.sleep(400);
const txt=async()=>(await h.nodeText('eg-all-in-one'))?.replace(/\n+/g,' | ')||'';
console.log('before tail', (await txt()).slice(-180));
const r=await h.clickNode('eg-all-in-one','脚本 API'); console.log('click',JSON.stringify(r).slice(0,150));
for(let i=1;i<=15;i++){await p.sleep(1000); const t=await txt(); const m=t.match(/已切换速查页签：[^|]+/); const active=t.match(/UI 块|脚本 API|联动\/边|正文\/MCP/g)?.slice(0,4); console.log('t+'+i+'s', m?.[0], 'len',t.length, 'logs',p.errors.length); if(m?.[0]?.includes('脚本 API'))break;}
const eq=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]'); return {tabs:[...n.querySelectorAll('button')].filter(b=>['UI 块','脚本 API','联动/边','正文/MCP'].includes((b.innerText||'').trim())).map(b=>({t:b.innerText.trim(),cls:b.className.slice(0,80)})), tail:n.innerText.slice(-160)};})()`);
console.log('dom',JSON.stringify(eq).slice(0,500)); console.log('errors',p.errors,'bad',p.bad.slice(0,3)); await p.close(); process.exit(0);

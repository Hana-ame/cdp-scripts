import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
const rev=async()=>{const j=await (await fetch('http://127.0.0.1:8787/api/rooms/atlas-e2e-20261225/blueprint')).json(); return j.serverRevision??j.revision??null;};
console.log('rev0',await rev());
await h.clickTitle('保存到服务端'); await p.sleep(600);
const modal=await p.evalv(`(()=>{const t=document.body.innerText; return {hasTitle:t.includes('保存到后端'),hasConfirm:t.includes('校验 Key 并保存')};})()`);
console.log('modal',modal);
const r=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='校验 Key 并保存'); if(!b)return null; const q=b.getBoundingClientRect(); return {x:q.x+q.width/2,y:q.y+q.height/2,disabled:b.disabled};})()`);
if(r){await p.clickAt(r.x,r.y); await p.sleep(3000);}
const rev1=await rev();
const after=await p.evalv(`(()=>{const t=document.body.innerText; const m=t.match(/[^\\n]*(保存成功|已保存|已发布|服务端)[^\\n]*/g)||[]; return {modalStill:t.includes('校验 Key 并保存'),msgs:m.slice(-4)};})()`);
console.log('after rev',rev1,JSON.stringify(after),'errors',p.errors,'bad',p.bad.slice(0,3));
await p.close(); process.exit(0);

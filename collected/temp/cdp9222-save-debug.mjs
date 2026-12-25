import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
const rev=async()=>{const j=await (await fetch('http://127.0.0.1:8787/api/rooms/atlas-e2e-20261225/blueprint')).json(); return j.serverRevision??j.revision??null;};
console.log('rev0',await rev());
await h.focus('demo-image-node'); await p.sleep(300); await h.closeInspector(); await p.sleep(400);
const r0=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]');const q=n.getBoundingClientRect();return {x:q.x,y:q.y};})()`);
await p.drag(r0.x+40,r0.y+12,r0.x+100,r0.y+62); await p.sleep(700);
const r1=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]');const q=n.getBoundingClientRect();return {x:q.x,y:q.y};})()`);
console.log('drag',r0,r1);
const btn=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('保存到服务端')); if(!b)return null; const q=b.getBoundingClientRect(); return {disabled:b.disabled,x:q.x+q.width/2,y:q.y+q.height/2,text:b.innerText,title:b.title};})()`);
console.log('save btn',btn);
if(btn&&!btn.disabled){await p.clickAt(btn.x,btn.y); await p.sleep(3000);}
console.log('rev1',await rev());
console.log('errors',p.errors,'bad',p.bad.slice(0,5));
console.log('requests', (p.requests||[]).slice(-12).map(x=>typeof x==='string'?x:JSON.stringify(x).slice(0,200)));
const foot=await p.evalv(`(()=>[...document.querySelectorAll('[role=status],[role=alert]')].map(e=>e.innerText).slice(-10).join(' || '))()`); console.log('roles',foot);
console.log('tailbody', (await p.evalv('document.body.innerText')).replace(/\n+/g,' | ').slice(-260));
await p.close(); process.exit(0);

import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
const txt=async(id)=>(await h.nodeText(id))?.replace(/\n+/g,' | ')||'';
// input submit
await h.focus('eg-all-in-one'); await p.sleep(300); await h.closeInspector(); await p.sleep(400);
const f=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]');const e=[...n.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('试一下 onSubmit')); if(!e)return null; e.scrollIntoView({block:'center'}); e.focus(); const q=e.getBoundingClientRect(); const top=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2); return {focused:document.activeElement===e,topOk:top===e||e.contains(top),top:top?top.tagName+'.'+String(top.className).slice(0,40):null,q:[Math.round(q.x),Math.round(q.y),Math.round(q.width),Math.round(q.height)]};})()`);
console.log('focus input',f); await p.typeText('hello-atlas'); await p.sleep(600);
console.log('value',await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]');const e=[...n.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('试一下 onSubmit'));return e?.value;})()`));
await p.key('Enter','Enter',13); await p.sleep(3000);
console.log('after enter tail', (await txt('eg-all-in-one')).slice(-160));
// reactive toggle: JS click
await h.focus('eg-reactive-onchange'); await p.sleep(300); await h.closeInspector(); await p.sleep(400);
console.log('reactive before tail', (await txt('eg-reactive-onchange')).slice(-140));
const btn=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-reactive-onchange"]');const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='切为拒接连线'); if(!b)return null; b.scrollIntoView({block:'center'}); const r=b.getBoundingClientRect(); const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return {topOk:top===b||b.contains(top),top:top?top.tagName+'.'+String(top.className).slice(0,30):null,x:r.x+r.width/2,y:r.y+r.height/2};})()`);
console.log('toggle btn',btn); if(btn){await p.clickAt(btn.x,btn.y); await p.sleep(4000); console.log('after toggle tail',(await txt('eg-reactive-onchange')).slice(-190));}
console.log('errors',p.errors); await p.close(); process.exit(0);

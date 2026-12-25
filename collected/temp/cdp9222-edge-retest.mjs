import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
const edges=async()=>p.evalv(`document.querySelectorAll('.react-flow__edge').length`);
const e0=await edges();
const pt=await p.evalv(`(()=>{const es=[...document.querySelectorAll('.react-flow__edge')]; for(const e of es){const path=e.querySelector('path.react-flow__edge-path, path'); if(!path)continue; const len=path.getTotalLength(); for(const f of [0.5,0.4,0.6,0.3,0.7]){const pos=path.getPointAtLength(len*f); const m=path.getScreenCTM(); const x=m.a*pos.x+m.c*pos.y+m.e, y=m.b*pos.x+m.d*pos.y+m.f; if(x>420&&x<1200&&y>120&&y<700){const top=document.elementFromPoint(x,y); if(top&&(top===path||e.contains(top))) return {id:e.getAttribute('data-id')||e.getAttribute('data-testid'),x,y};}}} return null;})()`);
await p.clickAt(pt.x,pt.y); await p.sleep(400);
await p.key('Delete','Delete',0); await p.sleep(900);
const e1=await edges();
let e2=null; if(e1<e0){await h.clickTitle('撤销 (Ctrl+Z)'); await p.sleep(700); e2=await edges();}
console.log('edge delete',{e0,pt,selectedBefore:1,e1,e2});
// Enter submit via JS dispatch KeyboardEvent on focused input after native value set
await h.focus('eg-all-in-one'); await p.sleep(300); await h.closeInspector(); await p.sleep(400);
const val=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]');const e=[...n.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('试一下 onSubmit')); if(!e)return null; e.scrollIntoView({block:'center'}); e.focus(); return e.value;})()`);
await p.typeText('hello-atlas'); await p.sleep(500);
const val2=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-all-in-one"]');const e=[...n.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('试一下 onSubmit')); return {v:e.value,active:document.activeElement===e};})()`);
await p.key('Enter','Enter',0); await p.sleep(2500);
const tail=(await h.nodeText('eg-all-in-one'))?.replace(/\n+/g,' | ').slice(-200);
console.log('submit',{val,val2,tail});
console.log('errors',p.errors); await p.close(); process.exit(0);

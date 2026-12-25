import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
const edges=async()=>p.evalv(`document.querySelectorAll('.react-flow__edge').length`);
const e0=await edges(); console.log('edges before',e0);
const pt=await p.evalv(`(()=>{const es=[...document.querySelectorAll('.react-flow__edge')]; for(const e of es){const path=e.querySelector('path.react-flow__edge-path, path'); if(!path)continue; const len=path.getTotalLength(); for(const f of [0.5,0.4,0.6,0.3,0.7]){const pos=path.getPointAtLength(len*f); const m=path.getScreenCTM(); const x=m.a*pos.x+m.c*pos.y+m.e, y=m.b*pos.x+m.d*pos.y+m.f; if(x>420&&x<1200&&y>120&&y<700){const top=document.elementFromPoint(x,y); if(top&&(top===path||e.contains(top))) return {id:e.getAttribute('data-id')||e.getAttribute('data-testid'),x,y};}}} return null;})()`);
console.log('edge point',pt);
if(pt){await p.clickAt(pt.x,pt.y); await p.sleep(400); const sel=await p.evalv(`document.querySelectorAll('.react-flow__edge.selected').length`); console.log('selected edges',sel);
 await p.key('Delete','Delete',46); await p.sleep(800); const e1=await edges(); console.log('after delete',e1);
 await h.clickTitle('撤销 (Ctrl+Z)'); await p.sleep(700); const e2=await edges(); console.log('after undo',e2);
 console.log('errors',p.errors,'bad',p.bad.slice(0,3));}
await p.close(); process.exit(0);

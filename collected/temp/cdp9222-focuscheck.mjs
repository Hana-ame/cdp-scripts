import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
for(const id of ['fsm-idle','fsm-monitor','efsm-idle']){const ok=await h.focus(id); await p.sleep(1800); const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return null; const b=n.getBoundingClientRect(); return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)];})()`); console.log(id,ok,r,'tf',await p.evalv(`document.querySelector('.react-flow__viewport').style.transform`));}
await p.close(); process.exit(0);

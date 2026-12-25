import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
await h.focus('efsm-running'); await p.sleep(300); await h.closeInspector(); await p.sleep(500);
const info=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="efsm-running"]'); if(!n)return {noNode:true}; const bs=[...n.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&!b.title;}).map(b=>{const r=b.getBoundingClientRect();const cx=r.x+r.width/2,cy=r.y+r.height/2; const top=document.elementFromPoint(cx,cy); return {t:(b.innerText||'').trim().slice(0,30),disabled:b.disabled,cx:Math.round(cx),cy:Math.round(cy),topOk:top===b||b.contains(top),top:top?top.tagName+'.'+String(top.className).slice(0,40):null};}); return {text:n.innerText.replace(/\\n+/g,' | ').slice(0,220),bs};})()`);
console.log(JSON.stringify(info,null,1));
const target=info.bs?.find(x=>x.t.includes('签收'));
if(target){const t0=Date.now(); await p.clickAt(target.cx,target.cy); console.log('click took',Date.now()-t0,'ms'); await p.sleep(4000);
console.log('after', (await h.nodeText('efsm-running'))?.replace(/\n+/g,' | ').slice(0,220));
console.log('err',p.errors,'bad',p.bad.slice(0,3));}
await p.close(); process.exit(0);

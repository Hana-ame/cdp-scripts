import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
for(const id of ['eg-all-in-one','eg-reactive-onchange','eg-markdown-buttons','eg-fetch-card','eg-pi-agent','demo-pdf-reader','demo-video-node']){
 await h.focus(id); await p.sleep(300); await h.closeInspector(); await p.sleep(500);
 const info=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return null; const r=n.getBoundingClientRect(); const btns=[...n.querySelectorAll('button')].filter(b=>{const q=b.getBoundingClientRect();return q.width>0&&!b.title;}).map(b=>{const q=b.getBoundingClientRect(); const cx=q.x+q.width/2,cy=q.y+q.height/2; const top=document.elementFromPoint(cx,cy); return {t:(b.innerText||'').trim().replace(/\\s+/g,' ').slice(0,30),x:Math.round(cx),y:Math.round(cy),w:Math.round(q.width),disabled:b.disabled,topOk:!!top&&(top===b||b.contains(top)),top:top?top.tagName+'.'+String(top.className).slice(0,25):null, vis: cy>0&&cy<innerHeight};}); return {rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],btns,text:n.innerText.replace(/\\n+/g,' | ').slice(0,220)};})()`);
 console.log('====',id,JSON.stringify(info,null,1).slice(0,3000));
}
console.log('errors',p.errors); await p.close(); process.exit(0);


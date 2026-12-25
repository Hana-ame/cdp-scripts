import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
for(const id of ['eg-fetch-card','eg-git-gateway','eg-pi-agent','demo-image-node','demo-pdf-reader','demo-video-node']){
 await h.focus(id); await p.sleep(300); await h.closeInspector(); await p.sleep(500);
 const info=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return {missing:true}; const r=n.getBoundingClientRect(); const ins=[...n.querySelectorAll('input,textarea,select')].map(e=>({tag:e.tagName,type:e.type||'',ph:(e.placeholder||'').slice(0,30),val:(e.value||'').slice(0,30)})); const cbtn=[...n.querySelectorAll('button')].filter(b=>!b.title&&b.getBoundingClientRect().width>0).map(b=>{const q=b.getBoundingClientRect();return {t:(b.innerText||'').trim().slice(0,30),x:Math.round(q.x+q.width/2),y:Math.round(q.y+q.height/2)};}); const imgs=[...n.querySelectorAll('img')].map(i=>({src:(i.getAttribute('src')||'').slice(0,80),w:i.naturalWidth,h:i.naturalHeight})); const vids=[...n.querySelectorAll('video')].length; return {rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],text:n.innerText.replace(/\\n+/g,' | ').slice(0,260),ins,cbtn,imgs,vids};})()`);
 console.log('====',id,JSON.stringify(info).slice(0,1800));
}
console.log('errors',p.errors); await p.close(); process.exit(0);

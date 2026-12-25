import {openPage} from './cdp9222-lib.mjs';
import fs from 'node:fs';
const p=await openPage('http://localhost:8787/',{wait:9000});
async function focusNode(id){
  await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.title&&b.title.startsWith('定位')); if(b) b.click();})()`);
  await p.sleep(250); await p.typeText(id); await p.sleep(600); await p.key('Enter','Enter'); await p.sleep(1800);
}
const ids=['eg-all-in-one','demo-slider-node','demo-pad2d-node','demo-image-button-node','demo-pdf-reader','demo-image-node','demo-video-node','eg-fetch-card','eg-git-gateway','eg-pi-agent','sem-fanin','eg-markdown-buttons','fsm-idle','demo-flow-checklist','eg-reactive-onchange'];
const out={};
for(const id of ids){
  await focusNode(id);
  out[id]=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return null; const r=n.getBoundingClientRect(); const vis=[...n.querySelectorAll('button,input,textarea,select,[role=button]')].map(e=>{const q=e.getBoundingClientRect();const s=getComputedStyle(e);return {tag:e.tagName,type:e.getAttribute('type')||'',text:(e.innerText||e.value||e.getAttribute('placeholder')||e.title||'').trim().slice(0,50),title:e.title||'',x:Math.round(q.x+q.width/2),y:Math.round(q.y+q.height/2),w:Math.round(q.width),h:Math.round(q.height),shown:q.width>0&&q.height>0&&s.visibility!=='hidden'};}).filter(x=>x.shown); return {rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)},text:(n.innerText||'').slice(0,1000),controls:vis};})()`);
}
fs.writeFileSync(process.env.TEMP+'/cdp-node-dumps.json',JSON.stringify(out,null,2));
for(const [id,v] of Object.entries(out)){
  console.log('=====',id, v?JSON.stringify(v.rect):'NULL');
  if(v){console.log((v.text||'').replace(/\n+/g,' | ').slice(0,500)); console.log('ctrls:',v.controls.map(c=>`${c.tag}${c.type?'/'+c.type:''}:${c.text}`).join(' ; ').slice(0,900));}
}
console.log('ERR',p.errors,'BAD',p.bad);
await p.close(); process.exit(0);
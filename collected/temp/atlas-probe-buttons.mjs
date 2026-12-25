import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={};
try{
  out.titles=await p.evalv(`JSON.stringify([...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>({t:b.getAttribute('title'),txt:(b.innerText||'').trim().slice(0,20)})).filter(x=>x.t||x.txt).slice(0,80))`);
  out.inputs=await p.evalv(`JSON.stringify([...document.querySelectorAll('input')].map(e=>({ph:e.placeholder,vis:e.getBoundingClientRect().width>0})))`);
}catch(e){out.err=e.stack||String(e);}
console.log(JSON.stringify(out,null,2));
await p.close();

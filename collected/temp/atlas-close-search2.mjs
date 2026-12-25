import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas();
const out=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="Chunk"]'); if(!inp)return 'noinput'; let el=inp; for(let i=0;i<6;i++){el=el.parentElement; if(!el)break; const btns=[...el.querySelectorAll('button')]; const bx=btns.find(b=>b.querySelector('svg.lucide-x')||b.querySelector('.lucide-x')); if(bx){bx.click(); return 'clickedX:'+(b1=>b1)(btns.length);} } return 'nox';})()`);
console.log('close',out); await p.sleep(700);
console.log(await p.evalv(`(()=>{const se=document.querySelector('input[placeholder*="Chunk"]'); return JSON.stringify({exists:!!se,vis:se?se.getBoundingClientRect().width>0:false});})()`));
await p.close();
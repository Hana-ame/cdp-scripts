import { openPage } from './cdp9222-lib.mjs';
const p=await openPage('http://127.0.0.1:8787/',{wait:5000,isolated:true});
try{
  for(let i=0;i<15;i++){ const n=await p.evalv(`document.querySelectorAll('.react-flow__node').length`); if(n>0) break; await new Promise(r=>setTimeout(r,500)); }
  console.log(JSON.stringify(await p.evalv(`(()=>{const b=document.querySelector('button[aria-label="房间目录"]'); const t=document.body.innerText; return {title:b?.getAttribute('title')||null,hasMockBanner:t.includes('检测不到后端')||t.includes('静态演示模式'),hasRoomsText:t.includes('房间目录'),bodyHead:t.slice(0,260),nodes:document.querySelectorAll('.react-flow__node').length,asset:[...document.scripts].map(s=>s.src).find(s=>s.includes('/assets/index-'))?.split('/').pop()};})()`),null,2));
  console.log('errors',JSON.stringify(p.errors),'bad',JSON.stringify(p.bad.slice(0,5)));
} finally { await p.close(); }

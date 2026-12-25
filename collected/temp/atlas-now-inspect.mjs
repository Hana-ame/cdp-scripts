import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas();
import fs from 'node:fs';
const out=await p.evalv(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}; const inputs=[...document.querySelectorAll('input')].filter(vis).slice(-10).map(e=>({ph:e.placeholder,val:e.value})); const modal=[...document.querySelectorAll('input')].filter(vis).find(e=>(e.placeholder||'').includes('Chunk 坐标')); const tf=document.querySelector('.react-flow__viewport')?.style.transform; const zoomText=[...document.querySelectorAll('*')].filter(vis&&(()=>false)).slice(0,1); const sel=[...document.querySelectorAll('.react-flow__node.selected')].map(n=>n.getAttribute('data-id')); const toast=document.body.innerText.match(/已整体复制[^\\n]*|已删除[^\\n]*|已跳转[^\\n]*/g); return JSON.stringify({inputs,searchModal:!!modal,tf,sel,toast,lastBody:document.body.innerText.slice(-400)});})()`);
console.log(out);
await p.close();
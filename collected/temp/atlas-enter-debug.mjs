import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={};
try{
  const inp=JSON.parse(await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="Chunk"]'); const r=e.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2,val:e.value});})()`));
  out.inp=inp;
  await p.clickAt(inp.x,inp.y); await sleep(300);
  out.active=await p.evalv(`document.activeElement?.tagName+' '+(document.activeElement?.getAttribute?.('placeholder')||'').slice(0,30)`);
  await p.key('Enter','Enter'); await sleep(1500);
  out.afterEnter=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="Chunk"]'); const n=document.querySelector('.react-flow__node[data-id="demo-image-node"]'); const r=n?.getBoundingClientRect(); const close=[...document.querySelectorAll('button')].find(b=>b.getAttribute('title')==='关闭编辑面板'&&b.getBoundingClientRect().width>0); return JSON.stringify({inpExists:!!e,inpVis:e?e.getBoundingClientRect().width>0:false,tf:document.querySelector('.react-flow__viewport')?.style.transform,nodeRect:r?{x:r.x,y:r.y,w:r.width,h:r.height}:null,inspector:!!close});})()`);
  console.log(JSON.stringify(out,null,2));
}catch(e){console.log('ERR',e.stack||e);}
await p.close();
import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={};
try{
  // close search modal if present
  await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="Chunk"]'); if(!inp)return; let el=inp; for(let i=0;i<6&&el;i++){el=el.parentElement; const bx=[...el.querySelectorAll('button')].find(b=>b.querySelector('svg.lucide-x')||b.querySelector('.lucide-x')); if(bx){bx.click();return;}}})()`); await sleep(400);
  const getState=async()=>JSON.parse(await p.evalv(`fetch('/api/rooms/atlas-e2e-fix-20261225/agent/state?full=1').then(r=>r.text())`));
  const before=await getState(); const beforeIds=new Set(Object.keys(before.blueprint.nodes)); out.before={nodes:beforeIds.size,edges:Object.keys(before.blueprint.edges).length,rev:before.revision};
  out.drawerOpen=await p.evalv(`document.body.innerText.includes('控件模板（直接拖入画布）')`);
  out.cards=await p.evalv(`JSON.stringify([...document.querySelectorAll('[draggable="true"]')].filter(e=>e.getBoundingClientRect().width>0).map(e=>(e.innerText||'').trim().slice(0,30)).slice(0,20))`);
  const drag=await p.evalv(`(()=>{
    const card=[...document.querySelectorAll('[draggable="true"]')].find(e=>e.getBoundingClientRect().width>0 && (e.innerText||'').includes('文字')) || [...document.querySelectorAll('[draggable="true"]')].find(e=>e.getBoundingClientRect().width>0);
    if(!card) return JSON.stringify({err:'no card'});
    const dt=new DataTransfer();
    const cr=card.getBoundingClientRect();
    const ds=new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:cr.x+20,clientY:cr.y+20});
    card.dispatchEvent(ds);
    const mime=dt.getData('application/x-atlas-template-id'); const plain=dt.getData('text/plain');
    const root=[...document.querySelectorAll('div.relative.h-full.w-full.overflow-hidden')].find(e=>e.querySelector('.react-flow')) || document.querySelector('.react-flow')?.parentElement;
    if(!root) return JSON.stringify({err:'no root',mime,plain});
    const ov=new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:1000,clientY:450});
    root.dispatchEvent(ov);
    const dp=new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:1000,clientY:450});
    root.dispatchEvent(dp);
    return JSON.stringify({card:(card.innerText||'').trim().slice(0,40),mime,plain,rootCls:root.className});
  })()`);
  out.drag=JSON.parse(drag); await sleep(1100);
  const after=await getState(); const newIds=Object.keys(after.blueprint.nodes).filter(id=>!beforeIds.has(id));
  out.after={nodes:Object.keys(after.blueprint.nodes).length,edges:Object.keys(after.blueprint.edges).length,rev:after.revision};
  out.newNodes=newIds.map(id=>{const n=after.blueprint.nodes[id]; return {id,title:n.title,x:n.x,y:n.y,width:n.width,height:n.height,category:n.category};});
  out.status=await p.evalv(`document.body.innerText.match(/已放入「[^」]*」[^\\n]*/)?.[0]||null`);
  // undo via synthetic ctrl+z
  await p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'z',code:'KeyZ',ctrlKey:true,bubbles:true,cancelable:true}))`); await sleep(1100);
  const undone=await getState(); out.afterUndo={nodes:Object.keys(undone.blueprint.nodes).length,edges:Object.keys(undone.blueprint.edges).length,rev:undone.revision};
  out.errors=p.errors; out.bad=p.bad.slice(0,5);
}catch(e){out.err=e.stack||String(e);}
console.log(JSON.stringify(out,null,2));
await p.close();
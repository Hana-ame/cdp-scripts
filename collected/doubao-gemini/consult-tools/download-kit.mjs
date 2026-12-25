import fs from 'node:fs';
const dl = process.argv[2];
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/<TARGET_ID>');
let seq=1; const pending=new Map();
function send(method,params={}){return new Promise(res=>{const i=seq++;pending.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});}
ws.onmessage=(ev)=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
ws.onopen=async()=>{
 try{
  await send('Page.bringToFront');
  for (const method of ['Browser.setDownloadBehavior','Page.setDownloadBehavior']) {
    const r=await send(method,{behavior:'allow',downloadPath:dl});
    console.log(method, JSON.stringify(r).slice(0,200));
    if(!r.error) break;
  }
  const r=await send('Runtime.evaluate',{expression:`(() => { const b=[...document.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||'').includes('Download kb-arch-migration-kit')); if(!b) return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,label:b.getAttribute('aria-label')}; })()`, returnByValue:true});
  console.log('btn', JSON.stringify(r.result.result.value));
  const b=r.result.result.value;
  if(!b) process.exit(1);
  // ensure in view then click via JS (trusted? fallback mouse)
  await send('Runtime.evaluate',{expression:`(() => { const b=[...document.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||'').includes('Download kb-arch-migration-kit')); b.click(); })()`});
  await new Promise(r=>setTimeout(r,6000));
  console.log('files', fs.readdirSync(dl));
  ws.close(); process.exit(0);
 }catch(e){console.error(e);process.exit(1);}
};
setTimeout(()=>process.exit(2),30000);

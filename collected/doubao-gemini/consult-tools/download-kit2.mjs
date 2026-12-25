import fs from 'node:fs';
const dl = process.argv[2];
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/<TARGET_ID>');
let seq=1; const pending=new Map();
function send(method,params={}){return new Promise(res=>{const i=seq++;pending.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});}
ws.onmessage=(ev)=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
ws.onopen=async()=>{
 try{
  await send('Page.bringToFront');
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dl,eventsEnabled:true});
  const r=await send('Runtime.evaluate',{expression:`(() => { const b=[...document.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||'').includes('Download kb-arch-migration-kit')); b.scrollIntoView({block:'center'}); const rr=b.getBoundingClientRect(); return {x:rr.x+rr.width/2,y:rr.y+rr.height/2,label:b.getAttribute('aria-label'),y0:rr.y}; })()`, returnByValue:true});
  console.log('btn', JSON.stringify(r.result.result.value));
  const b=r.result.result.value;
  await new Promise(r=>setTimeout(r,800));
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:b.x,y:b.y,button:'none'});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:b.x,y:b.y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:b.x,y:b.y,button:'left',clickCount:1});
  await new Promise(r=>setTimeout(r,7000));
  console.log('files', fs.readdirSync(dl).map(f=>f+':'+fs.statSync(dl+'/'+f).size));
  console.log('tail', (await send('Runtime.evaluate',{expression:`document.body.innerText.slice(-400)`,returnByValue:true})).result.result.value);
  ws.close(); process.exit(0);
 }catch(e){console.error(e);process.exit(1);}
};
setTimeout(()=>process.exit(2),30000);

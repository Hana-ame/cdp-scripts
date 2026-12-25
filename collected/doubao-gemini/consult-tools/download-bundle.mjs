import fs from 'node:fs';
const [target, dl, match] = process.argv.slice(2);
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/'+target);
let seq=1; const pending=new Map();
function send(method,params={}){return new Promise(res=>{const i=seq++;pending.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});}
ws.onmessage=(ev)=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
ws.onopen=async()=>{
 try{
  await send('Page.bringToFront');
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dl,eventsEnabled:true});
  const q=`(() => { const bs=[...document.querySelectorAll('button')].filter(x=>(x.getAttribute('aria-label')||'').includes(${JSON.stringify(match)})); const b=bs[bs.length-1]; if(!b) return JSON.stringify({found:false, all:[...document.querySelectorAll('button')].map(x=>x.getAttribute('aria-label')).filter(Boolean).filter(x=>/download/i.test(x))}); b.scrollIntoView({block:'center'}); const r=b.getBoundingClientRect(); return JSON.stringify({found:true,x:r.x+r.width/2,y:r.y+r.height/2,label:b.getAttribute('aria-label')}); })()`;
  const r=await send('Runtime.evaluate',{expression:q,returnByValue:true});
  console.log('btn', r.result.result.value);
  const b=JSON.parse(r.result.result.value);
  if(!b.found){ ws.close(); process.exit(1); }
  await new Promise(r=>setTimeout(r,800));
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:b.x,y:b.y,button:'none'});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:b.x,y:b.y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:b.x,y:b.y,button:'left',clickCount:1});
  await new Promise(r=>setTimeout(r,6000));
  console.log('files', fs.readdirSync(dl).map(f=>f+':'+fs.statSync(dl+'/'+f).size));
  ws.close(); process.exit(0);
 }catch(e){console.error(e);process.exit(1);}
};
setTimeout(()=>process.exit(2),30000);

const uuid='<UUID>';
const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/browser/${uuid}`);
let id=0; const pend=new Map();
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m); pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++id; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
const {result:{targetInfos}}=await send('Target.getTargets');
const t=targetInfos.find(x=>x.targetId===targetId);
if(!t){console.error('target gone');process.exit(1);}
console.log('TARGET',t.url,t.title);
const pws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let pid=0; const pp=new Map();
pws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pp.has(m.id)){pp.get(m.id)(m);pp.delete(m.id);} else if(m.method==='Network.requestWillBeSent'){const r=m.params.request; if(!/google-analytics|play\.google|signaler|gstatic|googleusercontent|clients6|google\.com\/images/.test(r.url) || r.method!=='GET') console.log('REQ',r.method,r.url.slice(0,200), (r.postData||'').slice(0,200));} else if(m.method==='Network.responseReceived'){const r=m.params.response; if(r.status>=400||/github|import|repo|code/i.test(r.url)) console.log('RES',r.status,r.url.slice(0,200));} else if(m.method==='Runtime.consoleAPICalled'){console.log('CONSOLE',m.params.type,m.params.args?.map(a=>a.value||a.description||'').join(' ').slice(0,300));} else if(m.method==='Runtime.exceptionThrown'){console.log('EXC',m.params.exceptionDetails?.text,m.params.exceptionDetails?.exception?.description?.slice(0,300));} };
await new Promise((r,j)=>{pws.onopen=r;pws.onerror=j;});
const psend=(method,params={})=>new Promise(res=>{const i=++pid; pp.set(i,res); pws.send(JSON.stringify({id:i,method,params}));});
const evalv=async(expr)=>{const r=await psend('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result?.result?.value;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await psend('Runtime.enable'); await psend('Network.enable'); await psend('Page.bringToFront'); await sleep(700);
// open import dialog via toolbar button
let opened=await evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='导入 GitHub'); if(!b)return 'no toolbar btn'; b.click(); return 'clicked';})()`);
console.log('OPEN',opened); await sleep(600);
let r=await evalv(`(()=>{const i=document.querySelector('input[data-test-id=repo-url-input]'); if(!i)return null; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(i,'https://github.com/Hana-ame/atlas-hybrid-canvas'); i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); return {val:i.value};})()`);
console.log('SET',JSON.stringify(r)); await sleep(600);
r=await evalv(`(()=>{const d=document.querySelector('[role=dialog]'); const b=[...d.querySelectorAll('button')].find(x=>x.innerText.trim()==='导入'); if(!b)return null; const q=b.getBoundingClientRect(); return {text:d.innerText,x:q.x+q.width/2,y:q.y+q.height/2};})()`);
console.log('BTN',JSON.stringify(r));
if(r){
  await psend('Input.dispatchMouseEvent',{type:'mouseMoved',x:r.x,y:r.y});
  await psend('Input.dispatchMouseEvent',{type:'mousePressed',x:r.x,y:r.y,button:'left',clickCount:1});
  await psend('Input.dispatchMouseEvent',{type:'mouseReleased',x:r.x,y:r.y,button:'left',clickCount:1});
}
for(let i=1;i<=12;i++){
  await sleep(1000);
  const st=await evalv(`(()=>{const d=document.querySelector('[role=dialog]'); const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='导入 GitHub'||(b.innerText||'').includes('导入中')); const comp=document.querySelector('rich-textarea')?.closest('form')||document.querySelector('rich-textarea')?.parentElement?.parentElement; return JSON.stringify({t:${i},dialog:d?.innerText?.slice(0,200)||null,btn:b?.innerText?.trim(),btnDis:b?.disabled,composer:comp?.innerText?.slice(-200),htmlHasRepo:/github-card|repo-card|hana-ame\\/atlas-hybrid-canvas/i.test(comp?.innerHTML||'')});})()`);
  console.log('STATE',st);
}
pws.close(); ws.close();

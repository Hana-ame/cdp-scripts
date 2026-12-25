const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); const logs=[];
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);} else if(m.method==='Runtime.consoleAPICalled'){const s=(m.params.args||[]).map(a=>a.value||a.description||'').join(' '); if(/TM-Opt|GitHub Import|导入/i.test(s)) logs.push(`${new Date().toISOString().slice(11,19)} ${m.params.type} ${s.slice(0,400)}`);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result?.result?.value;};
await send('Runtime.enable'); await send('Page.bringToFront'); await sleep(300);
const pt=JSON.parse(await ev(`(()=>{const dlg=document.querySelector('[role=dialog] code-import-dialog')||document.querySelector('[role=dialog]'); if(!dlg)return 'null'; const b=[...dlg.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='导入'); if(!b)return 'null'; const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2,dis:b.disabled});})()`));
console.log('BTN',JSON.stringify(pt));
if(pt&&pt.x){
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:pt.x,y:pt.y,button:'none'});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:pt.x,y:pt.y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:pt.x,y:pt.y,button:'left',clickCount:1});
  console.log('CLICKED NATIVE IMPORT');
}
for(let i=1;i<=70;i++){
  await sleep(2000);
  const st=await ev(`(()=>{const vis=e=>{const r=e.getBoundingClientRect(); return r.width>0&&r.height>0}; const txt=e=>e?(e.innerText||e.textContent||'').trim():null; const el=document.querySelector('.ql-editor[contenteditable="true"]'); const dlg=document.querySelector('[role=dialog]'); const btn=[...document.querySelectorAll('button')].find(b=>/导入 GitHub|导入中/.test((b.innerText||'').trim())); const dbtns=dlg?[...dlg.querySelectorAll('button')].filter(vis).map(b=>({t:txt(b).slice(0,20),dis:b.disabled})):null; const chips=[...document.querySelectorAll('gem-attachment-content, .gem-attachment-content, [class*=attachment], new-file-preview-file')].filter(vis).map(e=>txt(e).slice(0,80)).slice(0,8); return JSON.stringify({t:${i}*2,dialog:dlg?txt(dlg).slice(0,240):null,dbtns,editor:el?txt(el).slice(0,160):null,editorHtml:el?el.innerHTML.slice(0,400):null,btn:btn?txt(btn):null,btnDis:btn?.disabled,chips,tail:document.body.innerText.slice(-240)});})()`);
  if(i<=8 || i%3===0) console.log('STATE',st);
  const p=JSON.parse(st);
  if(!p.dialog && /已导入|导入完成|GitHub 仓库/.test(p.tail)) { console.log('STATE',st); break; }
  if(!p.dialog && i>4 && p.editor && /github/i.test(p.editor)) { console.log('STATE',st); break; }
  if(p.chips.some(c=>/hana-ame|atlas-hybrid/i.test(c)) && !p.dialog) { console.log('STATE',st); break; }
}
console.log('LOGS',JSON.stringify(logs.slice(-20),null,2));
ws.close();
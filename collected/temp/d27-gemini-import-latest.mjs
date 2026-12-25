const targetId='<TARGET_ID>';
const repo='https://github.com/Hana-ame/atlas-hybrid-canvas';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map();
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);} else if(m.method==='Runtime.consoleAPICalled'){const s=(m.params.args||[]).map(a=>a.value||a.description||'').join(' '); if(/TM-Opt|GitHub Import|导入/i.test(s)) console.log('CONSOLE',m.params.type,s.slice(0,500));} else if(m.method==='Runtime.exceptionThrown'){const s=m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text||''; if(/Import|GitHub/i.test(s)) console.log('EXC',s.slice(0,400));}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
const evalv=async(expr)=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result?.result?.value;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await send('Runtime.enable'); await send('Network.enable'); await send('Page.bringToFront'); await sleep(800);
// fill composer with repo URL
await evalv(`(()=>{const el=document.querySelector('.ql-editor[contenteditable="true"]'); el.focus(); const r=document.createRange(); r.selectNodeContents(el); const s=getSelection(); s.removeAllRanges(); s.addRange(r); return 'selected';})()`);
await send('Input.insertText',{text:repo}); await sleep(1000);
console.log('COMPOSER',JSON.stringify(await evalv(`(()=>{const el=document.querySelector('.ql-editor[contenteditable="true"]'); return {text:el.innerText.trim(),html:el.innerHTML.slice(0,600)};})()`)));
// real left click toolbar button
const btn=await evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='导入 GitHub'); if(!b)return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
console.log('BTN',JSON.stringify(btn));
if(!btn) process.exit(2);
await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:btn.x,y:btn.y});
await send('Input.dispatchMouseEvent',{type:'mousePressed',x:btn.x,y:btn.y,button:'left',clickCount:1});
await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:btn.x,y:btn.y,button:'left',clickCount:1});
for(let i=1;i<=45;i++){
  await sleep(2000);
  const st=await evalv(`(()=>{const dialog=document.querySelector('[role=dialog]'); const el=document.querySelector('.ql-editor[contenteditable="true"]'); const comp=el?.closest('form')||el?.parentElement?.parentElement; const body=document.body.innerText; const modal=[...document.querySelectorAll('div')].find(d=>(d.innerText||'').includes('一键导入 GitHub 链接')&&(d.getBoundingClientRect().width>0)); const importBtn=[...document.querySelectorAll('button')].find(b=>/导入 GitHub|导入中/.test((b.innerText||'').trim())); return JSON.stringify({t:${i}*2,dialog:dialog?.innerText?.slice(0,240)||null,editor:(el?.innerText||'').slice(0,260),editorHtmlLen:el?.innerHTML?.length,compText:comp?.innerText?.slice(-260),importBtn:importBtn?.innerText?.trim(),importBtnDis:importBtn?.disabled,modal:modal?.innerText?.slice(0,200)||null,thinking:/正在深入思考|正在思考/.test(body)});})()`);
  console.log('STATE',st);
  const parsed=JSON.parse(st);
  if(parsed.t>=8 && !parsed.dialog && parsed.editor.includes('atlas-hybrid-canvas') && !parsed.editor.startsWith('https://github.com')) break;
  if(parsed.importBtn && parsed.importBtn!=='导入 GitHub' && !parsed.importBtnDis && parsed.t>6) { /* idle after import */ break; }
}
ws.close();

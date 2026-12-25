const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map();
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);} else if(m.method==='Runtime.consoleAPICalled'){const s=(m.params.args||[]).map(a=>a.value||a.description||'').join(' '); if(/TM-Opt|GitHub Import|导入/i.test(s)) console.log('CONSOLE',new Date().toISOString().slice(11,19),m.params.type,s.slice(0,500));}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
const evalv=async(expr)=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result?.result?.value;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await send('Runtime.enable'); await send('Page.bringToFront'); await sleep(500);
console.log('CLICK',await evalv(`(()=>{const p=[...document.querySelectorAll('.tm-opt-panel-actions button')].find(b=>b.innerText.trim()==='立即导入')||[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='立即导入'); if(!p)return 'no button'; p.click(); return 'clicked';})()`));
for(let i=1;i<=45;i++){
  await sleep(2000);
  const st=await evalv(`(()=>{const dialog=document.querySelector('[role=dialog]'); const el=document.querySelector('.ql-editor[contenteditable="true"]'); const comp=el?.closest('form')||el?.parentElement?.parentElement; const modal=[...document.querySelectorAll('.tm-opt-panel-header')].map(x=>x.parentElement).find(d=>d.getBoundingClientRect().width>0); const btn=[...document.querySelectorAll('button')].find(b=>/导入 GitHub|导入中/.test((b.innerText||'').trim())); const chip=[...document.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&/hana-ame/i.test(e.innerText||'')&&(e.children.length===0);}).map(e=>({txt:e.innerText.slice(0,60),cls:(e.className||'').toString().slice(0,50)})); return JSON.stringify({t:${i}*2,dialog:dialog?.innerText?.slice(0,180)||null,editor:(el?.innerText||'').slice(0,180),editorHtml:el?.innerHTML?.slice(0,300),importBtn:btn?.innerText?.trim(),btnDis:btn?.disabled,modal:modal?.innerText?.slice(0,300)||null,chip:chip.slice(0,6),tail:document.body.innerText.slice(-220)});})()`);
  console.log('STATE',st);
  const p=JSON.parse(st);
  if(p.editorHtml && /github-card|repo-card|hana-ame/i.test(p.editorHtml) && !p.dialog) break;
  if(p.t>=20 && !p.modal && !p.dialog && p.importBtn==='导入 GitHub' && /导入完成|已导入/.test(p.tail)) break;
}
ws.close();

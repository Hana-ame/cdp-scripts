const targetId='<TARGET_ID>';
const repo='https://github.com/Hana-ame/atlas-hybrid-canvas';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); const logs=[];
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);} else if(m.method==='Runtime.consoleAPICalled'){const s=(m.params.args||[]).map(a=>a.value||a.description||'').join(' '); if(/TM-Opt|GitHub Import|导入/i.test(s)) logs.push(`${new Date().toISOString().slice(11,19)} ${m.params.type} ${s.slice(0,500)}`);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result?.result?.value;};
await send('Runtime.enable'); await send('Page.bringToFront'); await sleep(300);
// 1. open custom panel via real contextmenu if not already open
let panel=await ev(`document.querySelector('#tm-opt-github-panel')?document.querySelector('#tm-opt-github-panel').innerText.slice(0,200):null`);
console.log('PANEL0',JSON.stringify(panel));
if(!panel){
  const pt=JSON.parse(await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='导入 GitHub'); if(!b)return 'null'; const r=b.getBoundingClientRect(); b.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,view:window,button:2,clientX:r.x+r.width/2,clientY:r.y+r.height/2})); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2});})()`));
  console.log('RCLICK',pt);
  await sleep(600);
}
// 2. fill textarea
console.log('FILL',await ev(`(()=>{const ta=document.querySelector('#tm-opt-github-panel textarea'); if(!ta)return 'no-panel'; const set=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set; set.call(ta,${JSON.stringify(repo)}); ta.dispatchEvent(new Event('input',{bubbles:true})); return 'filled';})()`));
await sleep(900);
console.log('PANEL1', await ev(`(()=>{const p=document.querySelector('#tm-opt-github-panel'); if(!p)return 'none'; return JSON.stringify({text:p.innerText.slice(0,500), preview:p.querySelector('.tm-opt-gh-preview')?.innerText||null, disabled:p.querySelector('.tm-opt-primary')?.disabled, btntext:p.querySelector('.tm-opt-primary')?.innerText||null, ta:p.querySelector('textarea')?.value||null});})()`));
// 3. click immediate import
console.log('CLICK', await ev(`(()=>{const p=document.querySelector('#tm-opt-github-panel'); const b=p?.querySelector('.tm-opt-primary')||[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='立即导入'); if(!b)return 'no-btn'; if(b.disabled)return 'disabled'; b.click(); return 'clicked';})()`));
// 4. watch
for(let i=1;i<=60;i++){
  await sleep(2000);
  const st=await ev(`(()=>{const vis=e=>{const r=e.getBoundingClientRect(); return r.width>0&&r.height>0}; const txt=e=>e?(e.innerText||e.textContent||'').trim():null; const el=document.querySelector('.ql-editor[contenteditable="true"]'); const dialog=[...document.querySelectorAll('[role=dialog],dialog')].filter(vis).map(e=>txt(e).slice(0,300)); const p=document.querySelector('#tm-opt-github-panel'); const btn=[...document.querySelectorAll('button')].find(b=>/导入 GitHub|导入中/.test((b.innerText||'').trim())); const chips=[...document.querySelectorAll('gem-attachment-content, .gem-attachment-content, [class*=attachment]')].filter(vis).map(e=>txt(e).slice(0,120)).slice(0,6); return JSON.stringify({t:${i}*2,dialogs:dialog,panel:p?txt(p).slice(0,200):null,editor:el?txt(el).slice(0,220):null,editorHtml:el?el.innerHTML.slice(0,500):null,btn:btn?txt(btn):null,btnDis:btn?.disabled,chips,tail:document.body.innerText.slice(-220)});})()`);
  console.log('STATE',st);
  const p=JSON.parse(st);
  if(!p.panel && !p.dialogs.length && /已导入|导入完成/.test(p.tail) && i>=2) break;
  if(p.editor && /github-card|repo-card|hana-ame/i.test(p.editorHtml||'') && !p.dialogs.length && i>=3) break;
}
console.log('LOGS',JSON.stringify(logs.slice(-15),null,2));
ws.close();
import fs from 'node:fs';
export async function openPage(url, {wait=4000, isolated=false, reuseUrl=null}={}) {
  let browserWs = null;
  try {
    const lines = fs.readFileSync('C:\\Users\\<user>\\AppData\\Local\\Microsoft\\Edge\\User Data\\DevToolsActivePort','utf8').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    if (lines[1]) browserWs = 'ws://127.0.0.1:9222' + lines[1];
  } catch {}
  if (!browserWs) {
    const log = fs.readFileSync('C:\\Users\\<user>\\DoubaoWork\\chats\\2026-12-17\\new-chat-1\\edge-cdp-daemon-cpp-v2-9222.log','utf8');
    const all = [...log.matchAll(/connecting (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[0-9a-f-]+)/g)];
    browserWs = all[all.length-1][1].replace(/^ws:\/\/127\.0\.0\.1:\d+/, 'ws://127.0.0.1:9222');
  }
  const bws = new WebSocket(browserWs);
  await new Promise((res, rej) => { bws.onopen = res; bws.onerror = rej; });
  let seq=0; const pend=new Map();
  bws.onmessage=(ev)=>{const m=JSON.parse(ev.data); if(!m.id)return; const p=pend.get(m.id); if(p){pend.delete(m.id);p(m);}};
  const bsend=(method,params={})=>new Promise(res=>{const id=++seq;pend.set(id,res);bws.send(JSON.stringify({id,method,params}));});
  let browserContextId=null;
  if(isolated){
    const ctx=await bsend('Target.createBrowserContext',{disposeOnDetach:true});
    browserContextId=ctx.result?.browserContextId;
    if(!browserContextId) throw new Error('createBrowserContext failed '+JSON.stringify(ctx));
  }
  let targetId=null;
  if(reuseUrl){const list=await bsend('Target.getTargets'); const hit=(list.result?.targetInfos||[]).find(t=>t.type==='page'&&(t.url||'').includes(reuseUrl)); if(hit)targetId=hit.targetId;}
  if(!targetId){const t=await bsend('Target.createTarget',browserContextId?{url,browserContextId}:{url}); targetId=t.result?.targetId;}
  const wasReused=!!reuseUrl && targetId;
  await new Promise(r=>setTimeout(r,400));
  const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
  await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
  let pseq=0; const ppend=new Map(); const errors=[]; const bad=[]; const requests=[];
  ws.onmessage=(ev)=>{const m=JSON.parse(ev.data);
    if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text||'exception');
    if(m.method==='Runtime.consoleAPICalled' && m.params.type==='error') errors.push(m.params.args?.map(a=>a.value||a.description).join(' '));
    if(m.method==='Network.responseReceived'){ if(m.params.response.status>=400) bad.push({status:m.params.response.status,url:m.params.response.url}); requests.push({status:m.params.response.status,url:m.params.response.url}); }
    if(!m.id)return; const p=ppend.get(m.id); if(p){ppend.delete(m.id);p(m);} };
  const send=(method,params={})=>new Promise(res=>{const id=++pseq;ppend.set(id,res);ws.send(JSON.stringify({id,method,params}));});
  const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
  const evalv=async(expr)=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text); return r.result?.result?.value;};
  await send('Runtime.enable'); await send('Network.enable'); await send('Page.enable'); await send('DOM.enable');
  if(wasReused){await send('Page.reload',{ignoreCache:true});}
  await sleep(wait);
  const mouse = async(type,x,y,extra={})=>send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1,...extra});
  const clickAt=async(x,y)=>{await mouse('mouseMoved',x,y,{button:'none'});await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);};
  const clickSelector=async(sel,{text=null,index=0}={})=>{
    const rect=await evalv(`(()=>{const els=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>{const r=e.getBoundingClientRect();const s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none' && (${text===null?'true':'('+JSON.stringify(text)+'===\"\" || (e.innerText||e.textContent||\"\").includes('+JSON.stringify(text)+'))'})});const e=els[${index}];if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height,txt:(e.innerText||e.getAttribute('aria-label')||e.title||'').slice(0,80)};})()`);
    if(!rect) throw new Error('clickSelector not found '+sel+' '+text);
    await clickAt(rect.x,rect.y); return rect;
  };
  const key=async(k,code=k,mods=0)=>{const vm={Enter:13,Escape:27,Delete:46,Backspace:8,Tab:9,End:35,Home:36,ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40};const vk=vm[k]??(k.length===1?k.toUpperCase().charCodeAt(0):undefined);await send('Input.dispatchKeyEvent',{type:'keyDown',key:k,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk,modifiers:mods});await send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk,modifiers:mods});};
  const typeText=async(txt)=>{await send('Input.insertText',{text:txt});};
  const drag=async(x1,y1,x2,y2,steps=12)=>{await mouse('mouseMoved',x1,y1,{button:'none'});await mouse('mousePressed',x1,y1);for(let i=1;i<=steps;i++){await mouse('mouseMoved',x1+(x2-x1)*i/steps,y1+(y2-y1)*i/steps,{buttons:1});await sleep(15);}await mouse('mouseReleased',x2,y2);};
  const close=async()=>{ if(!wasReused){ if(browserContextId) await bsend('Target.disposeBrowserContext',{browserContextId}).catch(()=>{}); else await bsend('Target.closeTarget',{targetId}).catch(()=>{}); } try{bws.close();}catch{}; try{ws.close();}catch{};};
  return {bsend,browserContextId,targetId,send,sleep,evalv,mouse,clickAt,clickSelector,key,typeText,drag,errors,bad,requests,close,ws};
}


const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res; ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
const r=await send('Runtime.evaluate',{expression:`(()=>{const out=[]; const all=[...document.querySelectorAll('*')].filter(e=>(e.innerText||'').trim().includes('atlas-hybrid-canvas-94a0df7-fixed.zip') && e.children.length<=6); for(const e of all.slice(-12)){const r=e.getBoundingClientRect(); out.push({tag:e.tagName,cls:String(e.className).slice(0,100),text:(e.innerText||'').trim().slice(0,160),href:e.getAttribute('href'),download:e.getAttribute('download'),role:e.getAttribute('role'),rect:{x:r.x,y:r.y,w:r.width,h:r.height},html:e.outerHTML.slice(0,500)});} return JSON.stringify(out);})()`,returnByValue:true});
console.log(r.result?.result?.value); ws.close();

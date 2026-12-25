const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res; ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
const r=await send('Runtime.evaluate',{expression:`(()=>{const all=[...document.querySelectorAll('button,a,[role=button],download-card,file-card,attachment-card,response-element')].filter(e=>{const t=(e.innerText||e.getAttribute('aria-label')||e.title||'')+' '+e.outerHTML.slice(0,200); return t.includes('94a0df7-fixed') || t.includes('atlas-hybrid-canvas-94a0df7');}); return JSON.stringify(all.slice(-20).map(e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,cls:String(e.className).slice(0,80),text:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,200),html:e.outerHTML.slice(0,800),rect:{x:r.x,y:r.y,w:r.width,h:r.height}};}));})()`,returnByValue:true});
console.log(r.result?.result?.value); ws.close();

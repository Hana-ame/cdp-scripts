import fs from 'node:fs';
const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((res,rej)=>{ws.onopen=res; ws.onerror=rej;});
const send=(method,params={})=>new Promise(res=>{const i=++seq; pend.set(i,res); ws.send(JSON.stringify({id:i,method,params}));});
await send('DOM.enable'); await send('Runtime.enable');
let r=await send('Runtime.evaluate',{expression:`(()=>{let i=document.getElementById('__zipinp'); if(!i){i=document.createElement('input'); i.type='file'; i.id='__zipinp'; document.body.appendChild(i);} return i;})()`});
const objectId=r.result?.result?.objectId; console.log('OBJ',!!objectId);
const files=await send('DOM.setFileInputFiles',{files:['C:\\Users\\<user>\\Downloads\\atlas-hybrid-canvas-94a0df7-fixed.zip'],objectId});
console.log('SETFILES',JSON.stringify(files));
r=await send('Runtime.evaluate',{expression:`(async()=>{const f=document.getElementById('__zipinp').files[0]; if(!f) return 'NOFILE'; const buf=await f.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const chunk=0x8000; for(let i=0;i<bytes.length;i+=chunk){bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+chunk));} window.__zipb64=btoa(bin); return JSON.stringify({name:f.name,size:f.size,b64:window.__zipb64.length});})()`,awaitPromise:true,returnByValue:true});
console.log('READ',r.result?.result?.value,'exc',JSON.stringify(r.result?.exceptionDetails||null));
const info=JSON.parse(r.result?.result?.value||'{}');
const out=process.env.TEMP+'\\atlas-hybrid-canvas-94a0df7-fixed.zip';
const chunks=[]; for(let i=0;i<info.b64;i+=400000){ const e=await send('Runtime.evaluate',{expression:`window.__zipb64.slice(${i},${i+400000})`,returnByValue:true}); chunks.push(e.result?.result?.value||''); }
const buf=Buffer.from(chunks.join(''),'base64'); fs.writeFileSync(out,buf); console.log('WROTE',out,buf.length,'magic',buf.slice(0,4).toString('hex'));
await send('Runtime.evaluate',{expression:`(()=>{const i=document.getElementById('__zipinp'); if(i)i.remove(); try{delete window.__zipb64;}catch(e){} return 'cleaned';})()`,returnByValue:true});
ws.close();

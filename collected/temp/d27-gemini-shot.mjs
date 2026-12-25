import fs from 'node:fs';
const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); return r.result?.result?.value;};
console.log('TEXT',JSON.stringify(await ev('document.body.innerText')));
console.log('HTMLSNIP',await ev('document.body.innerHTML.slice(0,600)'));
const shot=await send('Page.captureScreenshot',{format:'png'});
if(shot.result?.data){fs.writeFileSync('C:\\Users\\<user>\\AppData\\Local\\Temp\\d27-gemini-now.png',Buffer.from(shot.result.data,'base64')); console.log('SHOT saved',shot.result.data.length);}
await sleep(5000);
console.log('AFTER5', JSON.stringify(await ev('({len:document.body.innerText.length, tail:document.body.innerText.slice(-500), href:location.href})')));
ws.close();
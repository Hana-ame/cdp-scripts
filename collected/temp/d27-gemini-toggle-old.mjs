const targetId='<TARGET_ID>';
const ws=new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
const send=(method,params={})=>new Promise(res=>{const i=++seq;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); return r.result?.result?.value;};
console.log('TOGGLE',await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='收起旧对话'); if(!b)return 'no-button'; b.click(); return 'clicked';})()`));
await sleep(1500);
console.log('AFTER',JSON.stringify(await ev('({len:document.body.innerText.length, txt:document.body.innerText.slice(-800), msgs:document.querySelectorAll("user-query, model-response, message-content").length})'),null,2));
const shot=await send('Page.captureScreenshot',{format:'png'});
if(shot.result?.data){fs.writeFileSync('C:\\Users\\<user>\\AppData\\Local\\Temp\\d27-gemini-now2.png',Buffer.from(shot.result.data,'base64')); console.log('SHOT2 saved');}
ws.close();
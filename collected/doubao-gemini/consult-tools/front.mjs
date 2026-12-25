const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/<TARGET_ID>');
ws.onopen=()=>ws.send(JSON.stringify({id:1,method:'Page.bringToFront'}));
ws.onmessage=(ev)=>{const m=JSON.parse(ev.data); if(m.id===1){console.log('front ok'); ws.close(); process.exit(0);}};
setTimeout(()=>process.exit(2),10000);

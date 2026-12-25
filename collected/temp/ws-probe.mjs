const wsUrl=process.argv[2];
const ws=new WebSocket(wsUrl);
const timer=setTimeout(()=>{console.log('TIMEOUT');process.exit(1)},5000);
ws.onopen=()=>{ws.send(JSON.stringify({id:1,method:'Target.getTargets'}));};
ws.onmessage=(ev)=>{const m=JSON.parse(ev.data); if(m.id===1){clearTimeout(timer); console.log('OK targets',m.result?.targetInfos?.length, m.result?.targetInfos?.map(t=>t.type+':'+t.url.slice(0,70)).slice(0,12)); process.exit(0);}};
ws.onerror=(e)=>{console.log('WSERR',e.message||String(e));};

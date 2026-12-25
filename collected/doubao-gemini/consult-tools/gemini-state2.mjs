const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/<TARGET_ID>');
const expr = `JSON.stringify({tail: document.body.innerText.slice(-600), hasZip: document.body.innerText.includes('kb-index-consult'), vis: document.visibilityState, editor:(document.querySelector('.ql-editor[contenteditable="true"]')||{}).innerText})`;
ws.onopen = () => ws.send(JSON.stringify({id:1, method:'Runtime.evaluate', params:{expression:expr, returnByValue:true}}));
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id===1) { console.log(m.result.result.value); ws.close(); process.exit(0); } };
ws.onerror = () => process.exit(1);
setTimeout(()=>process.exit(2),15000);

const zipPath = process.argv[2];
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/<TARGET_ID>');
let seq = 1; const pending = new Map();
function send(method, params={}) { return new Promise((res) => { const i = seq++; pending.set(i, res); ws.send(JSON.stringify({id:i, method, params})); }); }
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
ws.onopen = async () => {
  try {
    await send('Page.bringToFront');
    await send('DOM.enable');
    const doc = await send('DOM.getDocument', {depth: 1});
    const q = await send('DOM.querySelector', {nodeId: doc.result.root.nodeId, selector: 'input[type=file][accept*=".zip"]'});
    const set = await send('DOM.setFileInputFiles', {files: [zipPath], nodeId: q.result.nodeId});
    console.log('nodeId:', q.result.nodeId, 'setErr:', JSON.stringify(set.error||null));
    await new Promise(r=>setTimeout(r,6000));
    const st = await send('Runtime.evaluate', {expression:`JSON.stringify({tail: document.body.innerText.slice(-450), hasZip: document.body.innerText.includes('kb-index-consult'), editor:(document.querySelector('.ql-editor[contenteditable="true"]')||{}).innerText})`, returnByValue:true});
    console.log(st.result.result.value);
    ws.close(); process.exit(0);
  } catch(e) { console.error(e); process.exit(1); }
};
setTimeout(()=>process.exit(2),30000);

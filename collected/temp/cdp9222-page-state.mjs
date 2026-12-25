const targetId = '<TARGET_ID>';
const ws = new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
const timer = setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 10000);
let seq = 0; const pend = new Map();
ws.onopen = () => {
  ws.send(JSON.stringify({ id: ++seq, method: 'Runtime.evaluate', params: { expression: `({url:location.href,bundle:[...document.scripts].map(s=>s.src).find(s=>s.includes('/assets/index-')), vis:document.visibilityState, hasPanel:document.body.innerText.includes('运行日志'), snippet:(()=>{const i=document.body.innerText.indexOf('运行日志'); return i>=0?document.body.innerText.slice(i,i+300):null;})(), status:[...document.querySelectorAll('[role=status]')].map(e=>e.innerText).filter(Boolean)})`, returnByValue: true } }));
};
ws.onerror = (e) => { console.log('ERR', e?.message || e); clearTimeout(timer); process.exit(1); };
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id === 1) { console.log(JSON.stringify(m.result?.result?.value, null, 2)); clearTimeout(timer); ws.close(); process.exit(0); }
};

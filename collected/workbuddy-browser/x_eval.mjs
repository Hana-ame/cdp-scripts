// usage: node x_eval.mjs <targetId> <expr | @nav:url>
const B = 'http://127.0.0.1:9222/cdp';
const post = (o, extra = {}) => fetch(B, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({}, o, extra)) }).then(r => r.json());
const id = process.argv[2];
const arg = process.argv[3];
const a = await post({ method: 'Target.attachToTarget', params: { targetId: id, flatten: true } });
const s = a.result && a.result.sessionId;
if (arg.startsWith('@nav:')) {
  const r = await post({ method: 'Page.navigate', params: { url: arg.slice(5) } }, { sessionId: s });
  console.log('NAV', JSON.stringify(r).slice(0, 200));
} else {
  const e = await post({ method: 'Runtime.evaluate', params: { expression: arg, returnByValue: true, awaitPromise: true } }, { sessionId: s });
  const v = e.result && e.result.result && e.result.result.value;
  console.log(typeof v === 'string' ? v : JSON.stringify(v !== undefined ? v : e).slice(0, 4000));
}
await post({ method: 'Target.detachFromTarget', params: { sessionId: s } });

import { connect } from './kb-cdp.mjs';

// Evaluate an expression in an existing page target.
// Usage: S1_TARGET=<target-id> node eval-target.mjs "<js-expression>"
const targetId = process.env.S1_TARGET;
const expr = process.argv[2];
if (!targetId || !expr) { console.log('usage: S1_TARGET=<target-id> node eval-target.mjs "<expression>"'); process.exit(1); }

const b = await connect();
const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
const res = await b.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
if (res?.exceptionDetails) console.error('EXC', JSON.stringify(res.exceptionDetails));
console.log(typeof res?.result?.value === 'string' ? res.result.value : JSON.stringify(res?.result?.value ?? res));
b.ws.close();
import { connect, sleep } from './kb-cdp.mjs';

// Fix Chromium background throttling for CDP input.
// When the target page's document.visibilityState is "hidden" — e.g. the CDP daemon
// was started from a non-interactive session (SSH / session 0), the window is minimized,
// or the daemon is remote and the page was never brought to the foreground — every
// Input.dispatchMouseEvent is throttled to ~5000ms. Page.bringToFront,
// Target.activateTarget and Browser.setWindowBounds may all fail to change that
// (document.hasFocus() can still be true while visibilityState stays "hidden").
// Enabling focus emulation on the attached raw session flips the page to "visible"
// and brings input dispatch down to ~15ms; no Runtime/Page domains need enabling.
//
// Usage:
//   CDP_BROWSER_WS=ws://127.0.0.1:9222/devtools/browser/<endpoint-id> \
//     node cdp-focus-emulation.mjs <targetId> [--probe]
//
// Re-run after every fresh Target.attachToTarget: the override is per session.
const TARGET = process.argv[2];
const PROBE = process.argv.includes('--probe');
if (!TARGET) { console.log('usage: node cdp-focus-emulation.mjs <targetId> [--probe]'); process.exit(1); }

const b = await connect();
const sid = (await b.send('Target.attachToTarget', { targetId: TARGET, flatten: true })).sessionId;
const state = async () => {
  const r = await b.send('Runtime.evaluate', {
    expression: 'JSON.stringify({visibilityState:document.visibilityState,hidden:document.hidden,hasFocus:document.hasFocus(),title:document.title})',
    returnByValue: true,
  }, sid);
  return r?.result?.value;
};
const probeMove = () => b.send('Input.dispatchMouseEvent', {
  type: 'mouseMoved', x: 2, y: 2, button: 'none', buttons: 0, clickCount: 0, pointerType: 'mouse',
}, sid);

console.log('before:', await state());
if (PROBE) {
  const t0 = Date.now();
  await probeMove();
  console.log('probe before focus emulation:', Date.now() - t0, 'ms');
}
await b.send('Page.bringToFront', {}, sid).catch(() => {});
await b.send('Emulation.setFocusEmulationEnabled', { enabled: true }, sid);
await sleep(300);
console.log('after focusEmulation:', await state());
if (PROBE) {
  const t1 = Date.now();
  await probeMove();
  console.log('probe after focus emulation:', Date.now() - t1, 'ms');
}
b.ws.close();
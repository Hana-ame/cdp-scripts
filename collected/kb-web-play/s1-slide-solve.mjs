import { openPage, sleep } from './kb-cdp.mjs';
const page = await openPage(process.argv[2] || 'https://stage1st.com/2b/forum-4-1.html');
await sleep(9000);
const info = await page.evalJs(`(() => {
  const pick = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return {sel, x:r.x, y:r.y, w:r.width, h:r.height, text:(e.innerText||'').slice(0,100)}; };
  return JSON.stringify({
    title: document.title,
    slider: pick('#aliyunCaptcha-sliding-slider'),
    body: pick('#aliyunCaptcha-sliding-body'),
    textbox: pick('#aliyunCaptcha-sliding-text-box'),
    pc: pick('#PC'),
    visible: !!document.querySelector('#aliyunCaptcha-sliding-slider') && document.querySelector('#aliyunCaptcha-sliding-slider').getBoundingClientRect().width > 0
  });
})()`);
console.log('INFO', info);
const d = JSON.parse(info || '{}');
if (d.visible && d.slider && d.body) {
  const sx = d.slider.x + d.slider.w / 2;
  const sy = d.slider.y + d.slider.h / 2;
  const ex = d.body.x + d.body.w - d.slider.w / 2 - 2;
  console.log('DRAG', sx, sy, '->', ex, sy);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sx, y: sy }, page.sessionId);
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: sx, y: sy, button: 'left', clickCount: 1 }, page.sessionId);
  for (let i = 1; i <= 30; i++) {
    const x = sx + (ex - sx) * (i / 30) + (i === 30 ? 0 : Math.sin(i) * 1.5);
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: sy + Math.sin(i * 1.7) * 0.6, button: 'left', buttons: 1 }, page.sessionId);
    await sleep(35 + Math.random() * 30);
  }
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: ex, y: sy, button: 'left', clickCount: 1 }, page.sessionId);
  await sleep(5000);
  console.log('AFTER', await page.evalJs('document.title'), '|', (await page.evalJs('document.body.innerText'))?.slice(0, 500));
  console.log('URL', await page.evalJs('location.href'));
}
await page.close();
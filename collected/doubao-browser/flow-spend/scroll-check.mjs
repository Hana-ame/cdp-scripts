import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
const collect = async () => c.evaluate(`(()=>{ const tiles=[...document.querySelectorAll('flow-grid-tile-container')].map(t=>({label:t.getAttribute('aria-label'), hasVideo:!!t.querySelector('video'), htmlLen:t.innerHTML.length, hasDownload:!!t.querySelector('[aria-label="下载"]'), hasProgress:/%/.test(t.innerText)})); return JSON.stringify(tiles); })()`);
for (let i=0;i<6;i++) {
  await c.send('Input.dispatchMouseEvent', { type:'mouseWheel', x:1000, y:600, deltaX:0, deltaY:800 });
  await sleep(800);
  const s = JSON.parse(await collect());
  console.log('step', i, 'tiles', s.length, 'videos', s.filter(t=>t.hasVideo).length, 'labels', [...new Set(s.map(t=>t.label.slice(0,8)))].join(','));
}
console.log('final detail:', await collect());
c.close();

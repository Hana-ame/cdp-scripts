// Upload reply-post images (回帖图片) to upload.moonchan.xyz (sda1.dev) via the browser tab.
// Same mechanism as img_upload.mjs: fetch bytes inside an image-host tab, feed via DataTransfer.
const BASE = 'http://127.0.0.1:9222/cdp';
const THREAD_TAB = '32CCB7AAF0F<ID>F3BAC';
const UPLOAD_TAB = '<TARGET_ID>';

async function post(body, ms = 90000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(BASE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal });
    return await r.json();
  } finally { clearTimeout(t); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function evaluate(targetId, expression, awaitPromise = true) {
  const a = await post({ method: 'Target.attachToTarget', params: { targetId, flatten: true } });
  const sid = a.result && a.result.sessionId;
  if (!sid) throw new Error('attach failed ' + JSON.stringify(a).slice(0, 200));
  try {
    const e = await post(Object.assign({ method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise } }, { sessionId: sid }), 120000);
    const res = e.result || {};
    if (res.exceptionDetails) throw new Error('eval exc: ' + JSON.stringify(res.exceptionDetails.exception || res.exceptionDetails).slice(0, 300));
    return res.result ? res.result.value : undefined;
  } finally {
    await post({ method: 'Target.detachFromTarget', params: { sessionId: sid }, sessionId: undefined });
  }
}

// 1) list images in non-OP posts (回帖)
const listRaw = await evaluate(THREAD_TAB, `JSON.stringify([].slice.call(document.querySelectorAll('#postlist > div[id^=post_]')).slice(1).flatMap(function(p){return [].slice.call(p.querySelectorAll('img.zoom')).map(function(im){return im.getAttribute('zoomfile')||im.getAttribute('file')||im.src})}))`);
const urls = JSON.parse(listRaw);
console.log('reply images:', urls.length);
urls.forEach((u, i) => console.log(' ', i + 1, u.split('/').pop()));

// baseline item count so we only wait for NEW uploads
const baseCount = Number(await evaluate(UPLOAD_TAB, `document.querySelectorAll('.item').length`));
console.log('upload tab baseline items:', baseCount);

// 2) make sure the upload tab has the sda1 pill selected with webp
const sel = await evaluate(UPLOAD_TAB, `(function(){var f=document.querySelector('.preset-pill[data-dest="p.sda1.dev"] .fmt-option[data-fmt="webp"]');if(!f) return 'no fmt-option';f.click();var s=document.querySelector('.fmt-option.selected');return JSON.stringify({dest:s.closest('.preset-pill').dataset.dest,fmt:s.dataset.fmt})})()`);
console.log('dest selection ->', sel);

for (let i = 0; i < urls.length; i++) {
  const url = urls[i];
  const name = url.split('/').pop();
  const ct = await post({ method: 'Target.createTarget', params: { url: 'about:blank', background: true } });
  const tid = ct.result.targetId;
  try {
    // navigate this image tab onto the image URL (same-origin as image host)
    const a = await post({ method: 'Target.attachToTarget', params: { targetId: tid, flatten: true } });
    const sid = a.result && a.result.sessionId;
    if (sid) await post(Object.assign({ method: 'Page.navigate', params: { url } }, { sessionId: sid }));
    let loaded = false;
    for (let k = 0; k < 60; k++) {
      try {
        const st = await evaluate(tid, 'location.href');
        if (st && st === url) { loaded = true; break; }
      } catch (e) {}
      await sleep(250);
    }
    if (!loaded) console.log('  [warn] location check timed out, trying fetch anyway');
    const got = await evaluate(tid, `(async function(){const r=await fetch(location.href,{cache:'force-cache'});const b=await r.blob();const d=await new Promise(function(res,rej){const fr=new FileReader();fr.onload=function(){res(fr.result)};fr.onerror=function(){rej(fr.error)};fr.readAsDataURL(b)});return JSON.stringify({size:b.size,type:b.type,data:d})})()`);
    const obj = JSON.parse(got);
    console.log(`  fetched ${name}: ${obj.size} bytes ${obj.type} dataUrlLen=${obj.data.length}`);
    const expr = `(async function(){
      const dataUrl = ${JSON.stringify(obj.data)};
      const blob = await (await fetch(dataUrl)).blob();
      const f = new File([blob], ${JSON.stringify(name)}, {type: blob.type || 'image/jpeg'});
      const dt = new DataTransfer(); dt.items.add(f);
      const inp = document.getElementById('file-input');
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', {bubbles:true}));
      return JSON.stringify({queued:f.name,size:f.size});
    })()`;
    const q = await evaluate(UPLOAD_TAB, expr);
    console.log('  queued ->', q);
  } finally {
    await post({ method: 'Target.closeTarget', params: { targetId: tid } });
  }
  await sleep(500);
}

// 5) wait for results
console.log('--- waiting for upload results ---');
for (let k = 0; k < 60; k++) {
  await sleep(1500);
  const st = await evaluate(UPLOAD_TAB, `JSON.stringify([].map.call(document.querySelectorAll('.item'),function(it){var u=it.querySelector('.url-link'),d=it.querySelector('.del-link'),s=it.querySelector('.status-info');return {url:u.value,del:d.value,status:(s? s.textContent:'').trim()}}))`);
  const arr = JSON.parse(st);
  const news = arr.slice(0, arr.length - baseCount);
  console.log('t+' + ((k + 1) * 1.5).toFixed(0) + 's items=' + arr.length + ' newest=' + JSON.stringify(news).slice(0, 700));
  if (arr.length >= baseCount + urls.length && news.length >= urls.length && news.every(x => x.url && (x.url.startsWith('http') || x.url.indexOf('失败') >= 0))) break;
}

// Fetch OP images via browser (fresh background tab per image, same-origin fetch),
// then feed them into the already-open upload.moonchan.xyz tab's file input.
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

// 1) list OP content images from the thread tab
const listRaw = await evaluate(THREAD_TAB, `JSON.stringify([].slice.call(document.querySelectorAll('#postlist > div[id^=post_]')).slice(0,1).flatMap(function(p){return [].slice.call(p.querySelectorAll('img.zoom')).map(function(im){return im.getAttribute('zoomfile')||im.src})}))`);
const urls = JSON.parse(listRaw);
console.log('OP images:', urls.length);
urls.forEach((u, i) => console.log(' ', i + 1, u.split('/').pop()));

const START = process.argv[2] ? Number(process.argv[2]) : 0;
const LIMIT = process.argv[3] ? Number(process.argv[3]) : urls.length;

// 2) make sure the upload tab has the sda1 pill selected (default fmt of that pill = webp)
const sel = await evaluate(UPLOAD_TAB, `(function(){var f=document.querySelector('.preset-pill[data-dest="p.sda1.dev"] .fmt-option[data-fmt="webp"]');if(!f) return 'no fmt-option';f.click();var s=document.querySelector('.fmt-option.selected');return JSON.stringify({dest:s.closest('.preset-pill').dataset.dest,fmt:s.dataset.fmt})})()`);
console.log('dest selection ->', sel);

for (let i = START; i < Math.min(START + LIMIT, urls.length); i++) {
  const url = urls[i];
  const name = url.split('/').pop();
  // 3) open background tab directly on the image URL (same-origin as image host)
  const ct = await post({ method: 'Target.createTarget', params: { url: 'about:blank', background: true } });
  const tid = ct.result.targetId;
  try {
    let loaded = false;
    for (let k = 0; k < 40; k++) {
      try {
        const st = await evaluate(tid, 'location.href');
        if (st && st === url) { loaded = true; break; }
      } catch (e) {}
      if (k === 0) {
        const a = await post({ method: 'Target.attachToTarget', params: { targetId: tid, flatten: true } });
        const sid = a.result && a.result.sessionId;
        if (sid) { await post(Object.assign({ method: 'Page.navigate', params: { url } }, { sessionId: sid })); }
      }
      await sleep(250);
    }
    if (!loaded) console.log('  [warn] location check timed out, trying fetch anyway');
    const got = await evaluate(tid, `(async function(){const r=await fetch(location.href,{cache:'force-cache'});const b=await r.blob();const d=await new Promise(function(res,rej){const fr=new FileReader();fr.onload=function(){res(fr.result)};fr.onerror=function(){rej(fr.error)};fr.readAsDataURL(b)});return JSON.stringify({size:b.size,type:b.type,data:d})})()`);
    const obj = JSON.parse(got);
    console.log(`  fetched ${name}: ${obj.size} bytes ${obj.type} dataUrlLen=${obj.data.length}`);
    // 4) push it into the upload page's file input via DataTransfer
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

// 5) poll upload tab results
console.log('--- waiting for upload results ---');
for (let k = 0; k < 40; k++) {
  await sleep(1500);
  const st = await evaluate(UPLOAD_TAB, `JSON.stringify([].map.call(document.querySelectorAll('.item'),function(it){var u=it.querySelector('.url-link'),d=it.querySelector('.del-link'),s=it.querySelector('.status-info');return {url:u.value,del:d.value,status:(s? s.textContent:'').trim(),bg:it.style.backgroundColor}}))`);
  console.log('t+' + ((k + 1) * 1.5).toFixed(0) + 's ' + st.slice(0, 1200));
  const arr = JSON.parse(st);
  if (arr.length >= Math.min(START + LIMIT, urls.length) && arr.every(x => x.url && (x.url.startsWith('http') || x.url.indexOf('失败') >= 0))) break;
}

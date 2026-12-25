// Instrument + retry trusted drag through daemon /cdp
const BASE = 'http://127.0.0.1:9222';
const TARGET = '<TARGET_ID>';

async function cdpRaw(body) {
  const r = await fetch(BASE + '/cdp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}
async function cdp(method, params = {}, extra = {}) {
  const j = await cdpRaw({ method, params, ...extra });
  if (!j.ok) throw new Error(method + ' -> ' + JSON.stringify(j));
  return j.result;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

const { sessionId: sid } = await cdp('Target.attachToTarget', { targetId: TARGET, flatten: true });
const ev = async (expr) => {
  const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, { sessionId: sid });
  return r.result?.value;
};

const mode = process.argv[2] || 'drag';

if (mode === 'record') {
  await ev(`(function(){
    window.__rec = {pdown:0, mdown:0, pmove:0, mmove:0, pup:0, mup:0, trusted:[], maxLeft:0, minTop:0};
    if (!window.__recInstalled) {
      window.__recInstalled = true;
      var names = ['pointerdown','mousedown','pointermove','mousemove','pointerup','mouseup','click','touchstart'];
      names.forEach(function(n){
        document.addEventListener(n, function(e){
          try{
            if(!window.__rec) return;
            var k = e.isTrusted ? 'T' : 'F';
            var key = n+'|'+k;
            window.__rec.trustedMap = window.__rec.trustedMap||{};
            window.__rec.trustedMap[key] = (window.__rec.trustedMap[key]||0)+1;
            var s = document.getElementById('aliyunCaptcha-sliding-slider');
            if (s) { var l = parseFloat(s.style.left)||0; if (l > window.__rec.maxLeft) window.__rec.maxLeft = l; }
          }catch(_){}
        }, true);
      });
    }
    return 'installed';
  })()`);
  console.log('recorder installed');
}

if (mode === 'dump') {
  console.log(await ev(`JSON.stringify({rec: window.__rec && window.__rec.trustedMap, maxLeft: window.__rec && window.__rec.maxLeft,
    tip: (document.getElementById('aliyunCaptcha-sliding-text')||{}).textContent,
    fail: (document.getElementById('aliyunCaptcha-sliding-failTip')||{}).textContent,
    err: (document.getElementById('aliyunCaptcha-sliding-errorCode')||{}).textContent,
    slider: (document.getElementById('aliyunCaptcha-sliding-slider')||{style:{}}).style.cssText,
    title: document.title, href: location.href, chars: document.body.innerText.length})`));
}

if (mode === 'geom') {
  console.log(await ev(`(function(){var s=document.getElementById('aliyunCaptcha-sliding-slider'),b=document.getElementById('aliyunCaptcha-sliding-body');if(!s)return 'noslider';var r=s.getBoundingClientRect(),br=b.getBoundingClientRect();return JSON.stringify({cx:r.left+r.width/2,cy:r.top+r.height/2,w:r.width,h:r.height,bw:br.width})})()`));
}

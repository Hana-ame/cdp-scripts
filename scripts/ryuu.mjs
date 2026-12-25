#!/usr/bin/env node
// Ryuugames download flow driver — uses real Chrome on CDP 9222.
// Usage:
//   node ryuu.mjs launch [POST_URL]      start real chrome (no automation flags)
//   node ryuu.mjs flow   POST_URL KEY    walk: post -> processing -> download -> click
//   node ryuu.mjs token  POST_ID KEY     fetch a fresh /url token (consumes it!)
//   node ryuu.mjs host   POST_URL KEY    read the real host URL WITHOUT consuming
//                                       the token (stops at /processing/)
//   node ryuu.mjs nav    TOKEN_URL       navigate a tab to a redirect URL (consumes)
//   node ryuu.mjs wait   PATTERN         wait until a page matching PATTERN appears
//
// `host` is the primary path: it opens the post, clicks the safelink button, and on
// /processing/ decodes the hidden `host` input (base64 JSON) to get the publisher's
// own target URL (mediafire/mega/datanodes/...). Nothing is consumed and nothing is
// refreshed, so any key can be read repeatedly and in parallel.
import { attach, sleep, newTab, closeTab } from '../lib/cdp.mjs';

const CDP = process.env.CDP_BASE || 'http://127.0.0.1:9222';
const CHROME = process.env.CHROME_PATH || 'chromium';
const cmd = process.argv[2];
const arg = process.argv[3];
let lastUrl = '';

// ---- helpers ----
const jlist = async () => (await (await fetch(CDP + '/json/list')).json());
const pages = async () => (await jlist()).filter(t => t.type === 'page');
const findPage = async (re) => {
  for (const t of await pages()) if (re.test(t.url)) return t;
  return null;
};

async function attachTo(t) {
  const c = attach(t.webSocketDebuggerUrl);
  await c.opened;
  const ev = async (expr) => {
    const r = await c.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.exceptionDetails).slice(0, 200));
    return r.result ? r.result.value : undefined;
  };
  const click = async (x, y) => {
    await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await sleep(120);
    await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1, buttons: 1 });
    await sleep(70);
    await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1, buttons: 0 });
    await sleep(500);
  };
  const rect = async (sel) => ev(`(function(){var b=document.querySelector(${JSON.stringify(sel)}); if(!b)return null; b.scrollIntoView({block:'center'}); var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  const waitFor = async (fn, timeout = 30000, step = 800) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const v = await ev(fn);
      if (v) return v;
      await sleep(step);
    }
    throw new Error('timeout waiting: ' + fn.slice(0, 60));
  };
  return { c, ev, click, rect, waitFor };
}

async function launch(postUrl) {
  const { spawn } = await import('node:child_process');
  const fs = await import('node:fs');
  const p = '/tmp/cdp-run/profile';
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
  try {
    const r = await fetch(CDP + '/json/version');
    if (r.ok) { console.log('chrome already running'); return; }
  } catch {}
  const cdpPort = new URL(CDP).port || 9222;
  const args = [
    `--remote-debugging-port=${cdpPort}`, `--remote-debugging-address=127.0.0.1`,
    `--user-data-dir=${p}`, `--no-first-run`, `--no-default-browser-check`,
    `--disable-sync`, `--disable-translate`, `--disable-extensions`,
    `--disable-dev-shm-usage`, `--no-sandbox`, `--disable-gpu`,
    `--window-size=1400,950`, `--lang=zh-CN`,
  ];
  const child = spawn(CHROME, args.concat(postUrl ? [postUrl] : ['about:blank']), {
    detached: true, stdio: 'ignore', env: { ...process.env, DISPLAY: process.env.DISPLAY || ':0' },
  });
  child.unref();
  console.log('launched chrome pid', child.pid);
  for (let i = 0; i < 20; i++) { await sleep(500); try { if ((await fetch(CDP + '/json/version')).ok) { console.log('cdp up'); return; } } catch {} }
  throw new Error('chrome failed to start');
}

async function flowOnce(postUrl, key) {
  // Always open a FRESH tab to the post page — reuse of old tabs picks up stale
  // cookies/state (e.g. an ouo.io tab that still holds a dead shortlink).
  const pg = await newTab(postUrl);
  const { c, ev, click, rect, waitFor } = await attachTo(pg);
  // wait for the post page content to render
  await waitFor(`!!document.querySelector('.ryuu-sl-link-btn')`, 30000);
  console.log('[1] post page:', await ev('document.title'));
  // age gate?
  const ageYes = await rect('.age-gate__submit--yes');
  if (ageYes) { await click(ageYes.x, ageYes.y); console.log('[2] age gate dismissed'); await sleep(1000); }
  // find the download button for this key
  const btn = await waitFor(`(function(){var b=document.querySelector('.ryuu-sl-link-btn[data-link-key=${JSON.stringify(key)}]'); if(!b)return null; b.scrollIntoView({block:'center'}); var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,label:b.innerText.trim()};})()`);
  console.log('[3] button:', JSON.stringify(btn));
  await click(btn.x, btn.y);
  console.log('[4] clicked, navigating...');
  // wait to reach /processing/
  await waitFor(`/\\/processing\\//.test(location.href)`, 20000);
  console.log('[5] at /processing/', await ev('document.title'));
  // click continue
  const cont = await waitFor(`(function(){var b=document.getElementById('continueDownloadBtn'); if(!b)return null; b.scrollIntoView({block:'center'}); var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await click(cont.x, cont.y);
  console.log('[6] clicked continue');
  await waitFor(`/\\/processing\\/download\\//.test(location.href)`, 20000);
  console.log('[7] at download page');
  // wait for the download button to become ready, then click it
  await waitFor(`document.getElementById('ryuu-sl-download-btn')?.classList.contains('ryuu-sl-ready')`, 30000);
  const dl = await rect('#ryuu-sl-download-btn');
  await click(dl.x, dl.y);
  console.log('[8] clicked Download, waiting for redirect...');
  // wait until we either leave ryuugames.com (success) or hit Link Expired
  let dest = null;
  try {
    dest = await waitFor(`(function(){var u=location.href; var t=document.title; if(/Link Expired|Expired/i.test(t)) return 'EXPIRED'; return /ouo\\.io|mediafire|mega\\.nz|buzzheavier|pixeldrain|datanodes|vikingfile|dropbox|drive\\.google/.test(u) ? u : null;})()`, 30000, 1200);
  } catch (e) { /* timeout — not expired, just slow */ }
  console.log('[9] result:', dest);
  try { await closeTab(pg.id); } catch {}
  return dest;
}

async function flow(postUrl, key) {
  // Retry loop. NOTE: a consumed token does NOT regenerate after the ~240s TTL —
  // once a key's redirect token is spent, that key is dead for the session.
  // Do NOT wait 240s hoping for a fresh one; switch to a different key or re-read
  // the hidden `host` field via `hostPath` instead.
  for (let attempt = 1; attempt <= 3; attempt++) {
    console.log(`--- attempt ${attempt} for key ${key} ---`);
    const res = await flowOnce(postUrl, key);
    if (res && res !== 'EXPIRED') { console.log('DONE:', res); return res; }
    if (res === 'EXPIRED') {
      console.log('token expired for', key, '— this key is spent; use a different key or `host`');
    } else {
      console.log('no redirect observed — retrying in 10s');
      await sleep(10000);
    }
  }
  throw new Error('flow failed after 3 attempts for ' + key);
}

// Mediafire: the host URL points at /file/<id>/<name>/file, which returns an HTML
// page, not the file. The real direct link is an href in that page pointing at
// download<NNNN>.mediafire.com/<sig>/<id>/<name>. Extract it, then stream to disk.
// Usage: node ryuu.mjs mf <mediafire_file_url> [out_path]
async function mediafire(fileUrl, outPath) {
  const fs = await import('node:fs');
  const res = await fetch(fileUrl, { redirect: 'follow' });
  const html = await res.text();
  if (res.status !== 200) throw new Error('page http ' + res.status);
  const m = html.match(/href="(https:\/\/download[0-9]+\.mediafire\.com\/[^"]+)"/);
  if (!m) throw new Error('no download<NNNN> href found — page may be a challenge');
  const direct = m[1];
  console.log('[mf1] direct link:', direct);
  const out = outPath || '/tmp/dl/game.rar';
  fs.mkdirSync('/tmp/dl', { recursive: true });
  const dr = await fetch(direct, { redirect: 'follow' });
  if (!dr.ok) throw new Error('download http ' + dr.status);
  const len = parseInt(dr.headers.get('content-length') || '0', 10);
  console.log('[mf2] content-length', len, 'streaming to', out);
  const buf = Buffer.from(await dr.arrayBuffer());
  fs.writeFileSync(out, buf);
  console.log('[mf3] wrote', buf.length, 'bytes ->', out);
  return out;
}

// Collect the label+host URL for EVERY button on a post in a single pass.
// `host` fields never consume a token, so this is safe to repeat, and it is far
// cheaper than calling `host` once per key: one page load, then every key is
// clicked and read in turn. Output is the full candidate list to pick from.
async function hostAll(postUrl) {
  const pg = await newTab(postUrl);
  const { c, ev, click, waitFor } = await attachTo(pg);
  await waitFor(`!!document.querySelector('.ryuu-sl-link-btn')`, 30000);
  const ageYes = await ev(`(function(){var b=document.querySelector('.age-gate__submit--yes'); if(!b)return null; b.scrollIntoView({block:'center'}); var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if (ageYes) { await click(ageYes.x, ageYes.y); await sleep(1000); }
  const btns = await ev(`Array.from(document.querySelectorAll('.ryuu-sl-link-btn')).map(b=>({key:b.getAttribute('data-link-key'),label:b.innerText.trim()}))`);
  console.log('[ha0] buttons:', JSON.stringify(btns));
  const out = [];
  for (const { key, label } of btns) {
    const btn = await ev(`(function(){var b=document.querySelector('.ryuu-sl-link-btn[data-link-key=${JSON.stringify(key)}]'); if(!b)return null; b.scrollIntoView({block:'center'}); var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    if (!btn) { console.log('  ', key, 'not found, skip'); continue; }
    await click(btn.x, btn.y);
    try {
      await waitFor(`/\\/processing\\//.test(location.href)`, 20000);
      await sleep(1500);
      const d = await ev(`(function(){var h=document.querySelector('#continueForm input[name=host], form input[name=host]'); if(!h)return {err:'no host field'}; try{var j=JSON.parse(atob(h.value)); return {url:j.url};}catch(e){return {err:String(e)};}})()`);
      if (d && d.url) { console.log(`  ${key} [${label}] -> ${d.url}`); out.push({ key, label, url: d.url }); }
      else console.log('  ', key, label, 'no url', JSON.stringify(d));
    } catch (e) { console.log('  ', key, label, 'failed', e.message.slice(0, 80)); }
    // The click navigated the whole tab away from the post. Come back for the next
    // key — otherwise every remaining button is gone.
    await c.send('Page.navigate', { url: postUrl });
    try { await waitFor(`!!document.querySelector('.ryuu-sl-link-btn')`, 20000); } catch {}
    const ay2 = await ev(`(function(){var b=document.querySelector('.age-gate__submit--yes'); if(!b)return null; b.scrollIntoView({block:'center'}); var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    if (ay2) { await click(ay2.x, ay2.y); await sleep(800); }
  }
  try { await closeTab(pg.id); } catch {}
  console.log('\n=== candidates (' + out.length + ') ===');
  console.log(JSON.stringify(out, null, 2));
  return out;
}

// Primary path: get the real host URL without ever consuming a token.
// Opens a fresh tab to the post, clicks the safelink button for KEY, lands on
// /processing/ and decodes the hidden `host` input. Stops there — the countdown
// and #ryuu-sl-download-btn are never touched, so the token stays spendable.
async function hostPath(postUrl, key) {
  const pg = await newTab(postUrl);
  const { c, ev, click, waitFor } = await attachTo(pg);
  await waitFor(`!!document.querySelector('.ryuu-sl-link-btn')`, 30000);
  const ageYes = await ev(`(function(){var b=document.querySelector('.age-gate__submit--yes'); if(!b)return null; b.scrollIntoView({block:'center'}); var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if (ageYes) { await click(ageYes.x, ageYes.y); await sleep(1000); }
  const btn = await waitFor(`(function(){var b=document.querySelector('.ryuu-sl-link-btn[data-link-key=${JSON.stringify(key)}]'); if(!b)return null; b.scrollIntoView({block:'center'}); var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,label:b.innerText.trim()};})()`);
  console.log('[h1] clicked', key, JSON.stringify(btn));
  await click(btn.x, btn.y);
  await waitFor(`/\\/processing\\//.test(location.href)`, 20000);
  await sleep(2000);
  const out = await ev(`(function(){
    var h=document.querySelector('#continueForm input[name=host], form input[name=host]');
    if(!h) return {err:'no host field'};
    try{
      var d=JSON.parse(atob(h.value));
      var fid=(document.querySelector('#continueForm input[name=fileId], form input[name=fileId]')||{}).value;
      return {fileId:fid, decoded:d};
    }catch(e){ return {err:String(e), raw:h.value.slice(0,120)}; }
  })()`);
  console.log('[h2] /processing/ reached, hidden host decoded:');
  console.log(JSON.stringify(out, null, 2));
  try { await closeTab(pg.id); } catch {}
  return out;
}

async function clean() {
  const ps = await pages();
  for (const t of ps) {
    const url = t.url || '';
    if (/ouo\.io|wherewindsmeet|animeapp|aichattings|joyfun|dreemy|theporndude/.test(url)) {
      await closeTab(t.id);
      console.log('closed ad/shortlink tab:', url.slice(0, 60));
    }
  }
  console.log('remaining pages:', (await pages()).length);
}

// Handle an ouo.io shortlink: wait out the CF challenge, click "I'M A HUMAN",
// submit the captcha form, follow /go/ to the final host.
async function ouo(url) {
  const pg = await newTab(url);
  const { c, ev, click, rect, waitFor } = await attachTo(pg);
  console.log('[o1] ouo page:', url);
  // wait for the ouo page to actually load (title set, not about:blank)
  await waitFor(`document.title && document.title.length > 3 && /ouo|请稍候|Earn money|安全验证/.test(document.title)`, 30000, 1000);
  // wait for either the challenge to clear (btn-main appears) or auto-redirect
  let dest = null;
  for (let i = 0; i < 60; i++) {
    await sleep(2000);
    const st = await ev(`({u:location.href,t:document.title,human:!!document.getElementById('btn-main')})`);
    if (st && !/ouo\.io|about:blank/.test(st.u)) { dest = st.u; console.log('[o2] auto-redirected:', dest); break; }
    if (st && st.human) { console.log('[o2] challenge cleared, I AM A HUMAN available'); break; }
  }
  if (!dest) {
    // click I'M A HUMAN, then requestSubmit the captcha form
    const btn = await rect('#btn-main');
    if (btn) {
      await click(btn.x, btn.y);
      console.log('[o3] clicked I AM A HUMAN');
      await sleep(2500);
      // some pages need the form submitted programmatically
      const sub = await ev(`(function(){var f=document.getElementById('form-captcha'); if(!f)return 'noform'; try{f.requestSubmit(); return 'ok';}catch(e){return 'err:'+e;}})()`);
      console.log('[o4] submit:', sub);
    } else {
      console.log('[o3] no I AM A HUMAN button — waiting for redirect');
    }
    // wait for /go/ then final
    for (let i = 0; i < 30; i++) {
      await sleep(2000);
      const st = await ev(`({u:location.href,t:document.title})`);
      if (st && st.u !== lastUrl) { console.log(' ->', st.u.slice(0, 100), '|', st.t); lastUrl = st.u; }
      if (st && /\/go\//.test(st.u)) {
        // on /go/ — look for GET LINK / final destination
        const gl = await rect('#btn-main');
        if (gl) { await click(gl.x, gl.y); console.log('[o5] clicked GET LINK'); await sleep(3000); }
        break;
      }
      if (st && !/ouo\.io|about:blank/.test(st.u)) { dest = st.u; break; }
    }
  }
  console.log('[o6] final:', dest || (await ev('location.href')));
  return dest;
}

async function main() {
  if (cmd === 'launch') return launch(arg);
  if (cmd === 'hostall') return hostAll(arg);
  if (cmd === 'mf') return mediafire(process.argv[3], process.argv[4]);
  if (cmd === 'host') return hostPath(arg, process.argv[4] || '1a_1');
  if (cmd === 'flow') return flow(arg, process.argv[4] || '1a_1');
  if (cmd === 'ouo') return ouo(arg);
  if (cmd === 'clean') return clean();
  if (cmd === 'token') {
    const pg = await findPage(/ryuugames\.com/);
    const { ev } = await attachTo(pg);
    const api = `https://www.ryuugames.com/wp-json/ryuu-safelink/v1/url?post_id=${process.argv[3]}&shortcode_id=ryuu1&link_key=${process.argv[4] || '1a_1'}`;
    const tok = await ev(`(async function(){try{var r=await fetch('${api}',{credentials:'include'});var j=await r.json();return j;}catch(e){return {err:String(e)};}})()`);
    console.log(JSON.stringify(tok));
    return tok;
  }
  if (cmd === 'nav') {
    const pg = await findPage(/ryuugames\.com/);
    const { c } = await attachTo(pg);
    await c.send('Page.navigate', { url: arg });
    console.log('navigated to', arg);
    return;
  }
  console.log('usage: node ryuu.mjs <launch|hostall|host|mf|flow|ouo|token|nav|clean> [args]');
  console.log('  hostall POST_URL     -> ALL candidate host URLs in one pass (recommended)');
  console.log('  host POST_URL KEY    -> one key only, token untouched');
  console.log('  mf FILE_URL [OUT]    -> resolve mediafire direct link + stream to disk');
}

main().catch(e => { console.error('ERR', e.message); process.exit(1); });
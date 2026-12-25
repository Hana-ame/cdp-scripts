import fs from 'node:fs';
const [target, outfile] = process.argv.slice(2);
const ws = new WebSocket('ws://127.0.0.1:' + (process.env.CDP_PORT || 9222) + '/devtools/page/' + target);
let seq = 1; const pending = new Map();
function send(method, params = {}) { return new Promise((res) => { const i = seq++; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }); }
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
ws.onopen = async () => {
  try {
    await send('Runtime.enable');
    let baseline = null;
    let stableCount = 0;
    let lastLen = -1;
    const start = Date.now();
    while (Date.now() - start < 240000) {
      const r = await send('Runtime.evaluate', { expression: `(() => {
        const cs=[...document.querySelectorAll('.response-container')];
        const last=cs[cs.length-1];
        const mc=last ? (last.querySelector('.message-content')||last) : null;
        const out=[];
        const blocks=new Set(['P','DIV','LI','H1','H2','H3','H4','H5','H6','PRE','BR','TR','BLOCKQUOTE','SECTION','ARTICLE','UL','OL','TABLE']);
        function walk(n){
          if(n.nodeType===3){ out.push(n.nodeValue); return; }
          if(n.nodeType!==1) return;
          const tag=n.tagName;
          if(tag==='BR'){ out.push('\\n'); return; }
          if(tag==='LI') out.push('\\n- ');
          if(blocks.has(tag)&&tag!=='LI') out.push('\\n');
          for(const c of n.childNodes) walk(c);
          if(blocks.has(tag)&&tag!=='LI') out.push('\\n');
        }
        if(mc) walk(mc);
        const txt=out.join('').replace(/\\n{3,}/g,'\\n\\n').trim();
        const stop=[...document.querySelectorAll('button')].some(b=>/stop response|停止回答|停止生成/i.test((b.getAttribute('aria-label')||'')+' '+(b.innerText||'')));
        return JSON.stringify({n:cs.length,len:txt.length,stop,tail:txt.slice(-200)});
      })()`, returnByValue: true });
      const info = JSON.parse(r.result.result.value);
      if (baseline === null) baseline = info.n;
      const textR = await send('Runtime.evaluate', { expression: `(() => {
        const cs=[...document.querySelectorAll('.response-container')]; const last=cs[cs.length-1];
        if(!last) return '';
        const mc=last.querySelector('.message-content')||last;
        const out=[]; const blocks=new Set(['P','DIV','LI','H1','H2','H3','H4','H5','H6','PRE','BR','TR','BLOCKQUOTE','SECTION','ARTICLE','UL','OL','TABLE']);
        function walk(n){ if(n.nodeType===3){out.push(n.nodeValue);return;} if(n.nodeType!==1)return; const tag=n.tagName; if(tag==='BR'){out.push('\\n');return;} if(tag==='LI')out.push('\\n- '); if(blocks.has(tag)&&tag!=='LI')out.push('\\n'); for(const c of n.childNodes)walk(c); if(blocks.has(tag)&&tag!=='LI')out.push('\\n'); }
        walk(mc); return out.join('').replace(/\\n{3,}/g,'\\n\\n').trim();
      })()`, returnByValue: true });
      const text = textR.result?.result?.value || '';
      console.log(`[${Math.round((Date.now()-start)/1000)}s] n=${info.n} base=${baseline} len=${info.len} stop=${info.stop}`);
      if (!info.stop && text.length > 100 && text.length === lastLen) {
        stableCount++;
        if (stableCount >= 3) {
          fs.writeFileSync(outfile, text + '\n', 'utf8');
          console.log('saved', outfile, 'chars', text.length, 'containers', info.n);
          process.exit(0);
        }
      } else {
        stableCount = 0;
      }
      lastLen = text.length;
      await sleep(4000);
    }
    console.error('TIMEOUT waiting for response');
    process.exit(2);
  } catch (e) { console.error(e); process.exit(1); }
};
ws.onerror = (e) => { console.error('WS error', e.message || e); process.exit(1); };
setTimeout(() => process.exit(4), 260000);
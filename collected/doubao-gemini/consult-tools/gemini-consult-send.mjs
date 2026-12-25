const text = '这是整个本地知识库 E:\\knowledge-base 的索引方案全貌（顶层治理文档 + indexes/ 全部 + tools/ 校验脚本 + STATS.md，见 ZIP 附件）。请按 README-索引咨询说明.md 做一个迷你咨询：整体评价现有索引方案的优点与主要问题（不要客气），给出 5–8 条具体可执行的改造建议（指名涉及哪些现有文件），并说明如果只先做 3 件事的优先级与原因。不用遵守现有「不登记数量/默认落 unfiled」等约定，按你认为更好的方案提。';
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/<TARGET_ID>');
let seq = 1; const pending = new Map();
function send(method, params={}) { return new Promise((res) => { const i = seq++; pending.set(i, res); ws.send(JSON.stringify({id:i, method, params})); }); }
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
ws.onopen = async () => {
  try {
    await send('Page.bringToFront');
    await send('Runtime.evaluate', {expression:`(() => { const el = document.querySelector('.ql-editor[contenteditable="true"]'); el.focus(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`});
    await send('Input.insertText', {text});
    await new Promise(r=>setTimeout(r,1200));
    const st = await send('Runtime.evaluate', {expression:`JSON.stringify({editor:(document.querySelector('.ql-editor[contenteditable="true"]')||{}).innerText, send:[...document.querySelectorAll('button')].filter(b=>/send message/i.test(b.getAttribute('aria-label')||'')).map(b=>({dis:b.disabled, x:b.getBoundingClientRect().x+b.getBoundingClientRect().width/2, y:b.getBoundingClientRect().y+b.getBoundingClientRect().height/2}))})`, returnByValue:true});
    console.log(st.result.result.value.slice(0,400));
    const info = JSON.parse(st.result.result.value);
    if (info.send && info.send.length) {
      const {x,y} = info.send[0];
      await send('Input.dispatchMouseEvent', {type:'mouseMoved', x, y, button:'none'});
      await send('Input.dispatchMouseEvent', {type:'mousePressed', x, y, button:'left', clickCount:1});
      await send('Input.dispatchMouseEvent', {type:'mouseReleased', x, y, button:'left', clickCount:1});
      console.log('clicked send at', x, y);
    }
    await new Promise(r=>setTimeout(r,2500));
    const st2 = await send('Runtime.evaluate', {expression:`JSON.stringify({editorLen:(document.querySelector('.ql-editor[contenteditable="true"]')||{}).innerText.length, tail: document.body.innerText.slice(-400)})`, returnByValue:true});
    console.log(st2.result.result.value);
    ws.close(); process.exit(0);
  } catch(e) { console.error(e); process.exit(1); }
};
setTimeout(()=>process.exit(2),30000);

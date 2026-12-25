const zipPath = process.argv[2];
const text = '这是整个本地知识库 E:\\knowledge-base 的完整文件树（KB-FILE-TREE.txt，43,588 个文件路径）+ TREE-SUMMARY.md + STATS.md + 顶层治理文档 + indexes/ 全部 + tools/ 校验脚本 + 上一轮你的咨询回答（PREVIOUS-GEMINI-CONSULT.md）。请按压缩包里的 README-架构设计任务.md：基于 KB 整体设计新架构，并给出可直接在本地运行的自包含 Python 3 标准库迁移脚本（单个代码块；默认 --dry-run、--apply 才修改、先备份、幂等；若移动 notes 必须同步更新所有链接；脚本内嵌新治理文档/索引骨架；能直接生成 zip 附件也可以）。不用遵守现有「不登记数量/默认落 unfiled」等约定，按整库新架构给完整落地方案。';
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/<TARGET_ID>');
let seq = 1; const pending = new Map();
function send(method, params={}) { return new Promise((res) => { const i = seq++; pending.set(i, res); ws.send(JSON.stringify({id:i, method, params})); }); }
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
ws.onopen = async () => {
  try {
    await send('Page.bringToFront');
    await send('DOM.enable');
    const inp = await send('Runtime.evaluate', {expression:`document.querySelector('input[type=file][accept*=".zip"]')`});
    const objectId = inp.result && inp.result.result && inp.result.result.objectId;
    if (!objectId) { console.error('no file input', JSON.stringify(inp).slice(0,500)); process.exit(1); }
    const setRes = await send('DOM.setFileInputFiles', {files:[zipPath], objectId});
    console.log('setFileInputFiles ok', JSON.stringify(setRes).slice(0,200));
    await new Promise(r=>setTimeout(r,5000));
    const st0 = await send('Runtime.evaluate', {expression:`JSON.stringify({hasZip: document.body.innerText.includes('kb-arch-design-2026-12-25.zip'), tail: document.body.innerText.slice(-300)})`, returnByValue:true});
    console.log('after upload', st0.result.result.value.slice(0,500));
    await send('Runtime.evaluate', {expression:`(() => { const el = document.querySelector('.ql-editor[contenteditable="true"]'); el.focus(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`});
    await send('Input.insertText', {text});
    await new Promise(r=>setTimeout(r,1500));
    const st = await send('Runtime.evaluate', {expression:`JSON.stringify({editorLen:(document.querySelector('.ql-editor[contenteditable="true"]')||{}).innerText.length, send:[...document.querySelectorAll('button')].filter(b=>/send message/i.test(b.getAttribute('aria-label')||'')).map(b=>({dis:b.disabled, x:b.getBoundingClientRect().x+b.getBoundingClientRect().width/2, y:b.getBoundingClientRect().y+b.getBoundingClientRect().height/2}))})`, returnByValue:true});
    console.log(st.result.result.value.slice(0,500));
    const info = JSON.parse(st.result.result.value);
    if (info.send && info.send.length) {
      const {x,y} = info.send[0];
      await send('Input.dispatchMouseEvent', {type:'mouseMoved', x, y, button:'none'});
      await send('Input.dispatchMouseEvent', {type:'mousePressed', x, y, button:'left', clickCount:1});
      await send('Input.dispatchMouseEvent', {type:'mouseReleased', x, y, button:'left', clickCount:1});
      console.log('clicked send at', x, y);
    }
    await new Promise(r=>setTimeout(r,3000));
    const st2 = await send('Runtime.evaluate', {expression:`JSON.stringify({vis:document.visibilityState, editorLen:(document.querySelector('.ql-editor[contenteditable="true"]')||{}).innerText.length, tail: document.body.innerText.slice(-500)})`, returnByValue:true});
    console.log(st2.result.result.value);
    ws.close(); process.exit(0);
  } catch(e) { console.error(e); process.exit(1); }
};
setTimeout(()=>process.exit(2),45000);
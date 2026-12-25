const zipPath = process.argv[2];
const text = '这是整个本地知识库 E:\\knowledge-base 的完整文件树与索引/治理材料（KB-FILE-TREE.txt、TREE-SUMMARY.md、STATS.md、顶层文档、indexes/ 全部、tools/ 校验脚本、上一轮架构咨询）。请从两个角度系统回答：① 程序/工程角度：把本地 KB 当作一套软件系统，程序上该如何管理得更好（数据模型/目录与存储、索引构建、检索、校验门禁、CLI/脚本、备份回滚、同步、性能与可扩展性、Agent 接口等），请学习其他优秀 KB/知识管理系统的做法并结合本库给具体设计；② 内容管理角度：知识内容如何组织、分类、原子化、标签、链接、生命周期、审阅归档、质量与冲突治理，也请借鉴其他 KB 方法。请具体到文件/目录/命令/数据结构，给出优先级和可落地改造；如果能直接生成迁移脚本或 zip 附件也可以。不要客气，不要泛泛而谈。';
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
    await send('DOM.setFileInputFiles', {files:[zipPath], objectId});
    console.log('uploaded', zipPath);
    await new Promise(r=>setTimeout(r,6000));
    const st0 = await send('Runtime.evaluate', {expression:`JSON.stringify({hasZip: document.body.innerText.includes('kb-arch-design-2026-12-25.zip'), tail: document.body.innerText.slice(-300)})`, returnByValue:true});
    console.log('after upload', st0.result.result.value.slice(0,600));
    await send('Runtime.evaluate', {expression:`(() => { const el = document.querySelector('.ql-editor[contenteditable="true"]'); if(!el) return 'no-editor'; el.focus(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return 'ok'; })()`});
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
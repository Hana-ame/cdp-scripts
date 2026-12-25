import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={};
const getState=async()=>JSON.parse(await p.evalv(`fetch('/api/rooms/atlas-e2e-fix-20261225/agent/state?full=1').then(r=>r.text())`));
const synthKey=(key,code,opts={})=>p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(key)},code:${JSON.stringify(code)},bubbles:true,cancelable:true,...${JSON.stringify(opts)}}))`);
try{
  let title=await p.evalv(`JSON.stringify([...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>b.getAttribute('title')).filter(t=>t==='框选模式'||t==='退出框选'))`);
  out.modeInit=title;
  if(title.includes('框选模式')){
    const r=JSON.parse(await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('title')==='框选模式'); const q=b.getBoundingClientRect(); return JSON.stringify({x:q.x+q.width/2,y:q.y+q.height/2});})()`));
    await p.clickAt(r.x,r.y); await sleep(350);
  }
  // ensure cleared selection by clicking empty pane? click at 480,245 first (empty above?). We'll just drag; selection is additive if old selected remains; old selection should be cleared after undo? check.
  out.selBefore=await p.evalv(`JSON.stringify([...document.querySelectorAll('.react-flow__node.selected')].map(n=>n.getAttribute('data-id')))`);
  if(!out.selBefore || out.selBefore==='[]'){
    await p.drag(480,245,1340,420,20); await sleep(900);
  }
  out.selected=await p.evalv(`JSON.stringify([...document.querySelectorAll('.react-flow__node.selected')].map(n=>n.getAttribute('data-id')))`);
  out.barText=await p.evalv(`(()=>{const bar=[...document.querySelectorAll('div')].find(d=>d.className?.toString?.().includes('bottom-16')&&d.className?.toString?.().includes('translate-x-1/2')&&d.innerText.includes('已选')); return bar?bar.innerText.replace(/\\n/g,' | '):null;})()`);
  // save as group template
  const saveBtn=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='存为大模板'&&b.getBoundingClientRect().width>0); if(!b)return null; const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2,dis:b.disabled});})()`);
  out.saveBtn=saveBtn;
  if(saveBtn){
    await p.evalv(`window.__origPrompt=window.prompt; window.prompt=()=> 'E2E组合模板';`);
    const s=JSON.parse(saveBtn); await p.clickAt(s.x,s.y); await sleep(800);
    out.storedTemplates=await p.evalv(`localStorage.getItem('atlas-custom-group-templates-v1')`);
    out.saveStatus=await p.evalv(`document.body.innerText.match(/已保存大模板[^\\n]*/)?.[0]||null`);
    await p.evalv(`localStorage.removeItem('atlas-custom-group-templates-v1'); window.prompt=window.__origPrompt;`);
  }
  // group
  const grpBtn=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='编为卡组'&&b.getBoundingClientRect().width>0); if(!b)return null; const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2,dis:b.disabled});})()`);
  out.grpBtn=grpBtn;
  if(grpBtn){
    const b=JSON.parse(grpBtn); await p.clickAt(b.x,b.y); await sleep(900);
    const st=await getState();
    out.groupState={rev:st.revision, groups:Object.fromEntries(Object.entries(st.blueprint.nodes).filter(([,n])=>n.groupId).map(([id,n])=>[id,n.groupId]))};
    out.groupStatus=await p.evalv(`document.body.innerText.match(/已将 \\d+ 张卡片编为卡组[^\\n]*/)?.[0]||null`);
    // ungroup
    const unBtn=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText||'').trim()==='解除卡组'&&b.getBoundingClientRect().width>0); if(!b)return null; const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2,dis:b.disabled});})()`);
    out.unBtn=unBtn;
    if(unBtn){const u=JSON.parse(unBtn); await p.clickAt(u.x,u.y); await sleep(900);
      const st2=await getState(); out.afterUngroup={rev:st2.revision, groups:Object.fromEntries(Object.entries(st2.blueprint.nodes).filter(([,n])=>n.groupId).map(([id,n])=>[id,n.groupId]))};
      out.ungroupStatus=await p.evalv(`document.body.innerText.match(/已解除 \\d+ 张卡片的卡组关联/)?.[0]||null`);
    }
    // undo twice to restore original (ungroup grouped; group ungrouped)
    await synthKey('z','KeyZ',{ctrlKey:true}); await sleep(500); await synthKey('z','KeyZ',{ctrlKey:true}); await sleep(900);
    const stEnd=await getState(); out.afterUndo={nodes:Object.keys(stEnd.blueprint.nodes).length,rev:stEnd.revision,groups:Object.fromEntries(Object.entries(stEnd.blueprint.nodes).filter(([,n])=>n.groupId).map(([id,n])=>[id,n.groupId]))};
  }
  // exit multiSelect mode if active
  const exit=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('title')==='退出框选'||(b.innerText||'').trim()==='退出框选')&&b.getBoundingClientRect().width>0); if(b){b.click();return true;} return false;})()`);
  out.exitClicked=exit; await sleep(300);
  out.errors=p.errors.slice(-5); out.bad=p.bad.slice(0,5);
}catch(e){out.err=e.stack||String(e);}
console.log(JSON.stringify(out,null,2));
await p.close();
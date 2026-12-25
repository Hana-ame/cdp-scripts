export function attach(p){
  const clickAtEl=async (fnExpr)=>{const r=await p.evalv(fnExpr); if(!r) throw new Error('click target not found'); await p.clickAt(r.x,r.y); return r;};
  const clickTitle=async(prefix)=>{const r=await clickAtEl(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>{const r=b.getBoundingClientRect();const s=getComputedStyle(b);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&((b.title||'').startsWith(${JSON.stringify(prefix)})||(b.getAttribute('aria-label')||'')===${JSON.stringify(prefix)});});if(!b)return null;const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,title:b.title||''};})()`); await p.sleep(350); return r;};
  const clickText=async(text,{exact=true,root=null}={})=>{const r=await clickAtEl(`(()=>{const root=${root?`document.querySelector(${JSON.stringify(root)})`:'document'}; if(!root)return null; const els=[...root.querySelectorAll('button,[role=button],a')].filter(e=>{const r=e.getBoundingClientRect();const s=getComputedStyle(e);const t=(e.innerText||'').trim(); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&(${exact?`t===${JSON.stringify(text)}`:`t.includes(${JSON.stringify(text)})`});});const b=els[0];if(!b)return null;const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,text:(b.innerText||'').slice(0,60)};})()`); await p.sleep(350); return r;};
  const closeModal=async()=>{const did=await p.evalv(`(()=>{const roots=[...document.querySelectorAll('div.fixed.inset-0')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0;}); if(!roots.length)return false; for(const root of roots.reverse()){const btn=[...root.querySelectorAll('button')].find(b=>{const r=b.getBoundingClientRect();return r.width>0&&((b.innerText||'').trim()==='关闭'||(b.innerText||'').trim()==='取消'||b.getAttribute('aria-label')==='关闭');}); if(btn){btn.click(); return true;}} const root=roots[roots.length-1]; root.click(); return true;})()`); await p.sleep(400); return did;};
  const focus=async(q)=>{
    for(let attempt=0; attempt<3; attempt++){
      await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('定位')||b.getAttribute('aria-label')==='定位'); if(b)b.click();})()`);
      await p.sleep(500);
      const set=await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); if(!e)return false; const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(e,${JSON.stringify(q)}); e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`);
      if(!set) continue;
      await p.sleep(650);
      const clicked=await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="搜节点标题"]'); const root=inp?.closest('div.fixed')||document; const rows=[...root.querySelectorAll('button')].filter(b=>b.querySelector('.truncate.text-xs.font-semibold')); if(!rows.length)return false; rows[rows.length-1].click(); return true;})()`);
      if(!clicked) continue;
      await p.sleep(3000);
      return true;
    }
    return false;
  };
  const closeInspector=async()=>{const did=await p.evalv("(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.title==='关闭编辑面板'); if(b){b.click();return true;}return false;})()"); await p.sleep(350); return did;};
  const nodeText=async(id)=>p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');return n?n.innerText:null;})()`);
  const clickNode=async(id,label,{exact=true,index=0,title=null}={})=>{
    const selJs=title?`'button[title^="${title}"]'`:`'button,[role=button]'`;
    const matchJs=title?'true':`${exact?`t===${JSON.stringify(label)}`:`t.includes(${JSON.stringify(label)})`}`;
    const findExpr=`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');if(!n)return {missing:true,noNode:true};const els=[...n.querySelectorAll(${selJs})].filter(e=>{const r=e.getBoundingClientRect();const s=getComputedStyle(e);const t=(e.innerText||'').trim();const okTitle=${title?`true`:`!e.title`};return r.width>0&&r.height>0&&s.visibility!=='hidden'&&okTitle&&(${matchJs});});const b=els[${index}];if(!b)return {missing:true,all:els.length};const r=b.getBoundingClientRect();const cx=r.x+r.width/2,cy=r.y+r.height/2;const top=document.elementFromPoint(cx,cy);return {x:cx,y:cy,w:r.width,h:r.height,topOk:!!top&&(top===b||b.contains(top)),top:top?top.tagName+'.'+String(top.className).slice(0,30):null,text:(b.innerText||b.title||'').slice(0,60)};})()`;
    const scrollExpr=`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]');if(!n)return;const els=[...n.querySelectorAll(${selJs})].filter(e=>{const r=e.getBoundingClientRect();const s=getComputedStyle(e);const t=(e.innerText||'').trim();const okTitle=${title?`true`:`!e.title`};return r.width>0&&r.height>0&&s.visibility!=='hidden'&&okTitle&&(${matchJs});});const b=els[${index}];if(b)b.scrollIntoView({block:'center',inline:'center'});})()`;
    let r=await p.evalv(findExpr);
    if(!r||r.missing) throw new Error('node click not found '+id+' '+label+' '+JSON.stringify(r));
    if(!r.topOk){await p.evalv(scrollExpr); await p.sleep(700); r=await p.evalv(findExpr); if(!r||r.missing) throw new Error('node click vanished '+id+' '+label);}
    await p.clickAt(r.x,r.y); await p.sleep(350); return r;
  };  const setField=async(id,placeholderSubstr,value)=>{const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return null; const e=[...n.querySelectorAll('input,textarea')].find(e=>{const r=e.getBoundingClientRect();return r.width>0&&(e.placeholder||'').includes(${JSON.stringify(placeholderSubstr)});}); if(!e)return null; const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`); if(!r) throw new Error('field not found '+id+' '+placeholderSubstr); await p.clickAt(r.x,r.y); await p.key('a','KeyA',2); await p.typeText(value); await p.sleep(300); return r;};
  const state=async()=>p.evalv(`(()=>{const root=document.getElementById('root');const txt=root?root.innerText:'';const vp=document.querySelector('.react-flow__viewport');const scale=vp?parseFloat((vp.style.transform.match(/scale\\(([^)]+)\\)/)||[])[1]||'0'):0;return {url:location.href,scale:+scale.toFixed(3),dark:document.documentElement.classList.contains('dark'),nodes:document.querySelectorAll('.react-flow__node').length,bodyLen:txt.length};})()`);
  return {clickTitle,clickText,closeModal,focus,closeInspector,nodeText,clickNode,setField,state};
}





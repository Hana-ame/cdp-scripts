import {openPage} from './cdp9222-lib.mjs';
import fs from 'node:fs';
const URL='http://localhost:8787/atlas-e2e-20261225';
const p=await openPage(URL,{wait:9500});
const results=[];
const rec=(name,pass,detail)=>{results.push({name,pass,detail}); console.log((pass?'PASS':'FAIL')+' | '+name+' | '+JSON.stringify(detail));};
const state=async()=>p.evalv(`(()=>{
 const root=document.getElementById('root');
 const txt=root?root.innerText:'';
 const vp=document.querySelector('.react-flow__viewport');
 const scale=vp?parseFloat((vp.style.transform.match(/scale\\(([^)]+)\\)/)||[])[1]||'0'):0;
 const btn=(t)=>!![...document.querySelectorAll('button')].find(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&((b.title||'').includes(t)||(b.getAttribute('aria-label')||'').includes(t)||((b.innerText||'').trim()===t));});
 const titleOf=(t)=>[...document.querySelectorAll('button')].map(b=>b.title||'').find(x=>x.includes(t))||null;
 return {scale:+scale.toFixed(3),dark:document.documentElement.classList.contains('dark'),nodes:document.querySelectorAll('.react-flow__node').length,bodyLen:txt.length,head:txt.slice(0,120),hasTpl:txt.includes('控件模板（直接拖入画布）'),hasModalSearch:!!document.querySelector('input[placeholder*="搜节点标题"]'),hasMinimap:!!document.querySelector('.react-flow__minimap, [class*="minimap" i]')||txt.includes('小地图'),miniTitle:titleOf('小地图')||titleOf('切换小地图'),annTitle:titleOf('注释层'),titles:[...document.querySelectorAll('button')].map(b=>b.title).filter(Boolean).filter(t=>t.length>2).slice(0,60),body:txt.slice(0,2400)};
})()`);
const clickTitle=async(prefix)=>{const r=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&((b.title||'').startsWith(${JSON.stringify(prefix)})||(b.getAttribute('aria-label')||'')===${JSON.stringify(prefix)});});if(!b)return null;const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,title:b.title||b.getAttribute('aria-label')};})()`); if(!r) throw new Error('no button '+prefix); await p.clickAt(r.x,r.y); await p.sleep(500); return r; };
const clickText=async(text)=>{const r=await p.evalv(`(()=>{const els=[...document.querySelectorAll('button,[role=button],a,div')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&(e.innerText||'').trim()===${JSON.stringify(text)};});const b=els.find(e=>e.tagName==='BUTTON')||els[els.length-1];if(!b)return null;const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`); if(!r) throw new Error('no text '+text); await p.clickAt(r.x,r.y); await p.sleep(500); return r; };
try{
 // 0 initial
 let s=await state(); rec('初始加载/页面标题',s.nodes>=18 && s.bodyLen>1000,{url:URL,nodes:s.nodes,scale:s.scale,hasTpl:s.hasTpl});
 console.log('INITIAL_TITLES',JSON.stringify(s.titles));
 // 1 template drawer toggle
 await clickTitle('模板库'); await p.sleep(400); let s1=await state();
 await clickTitle('模板库'); await p.sleep(500); let s2=await state();
 rec('模板抽屉开/关',s1.hasTpl!==s.hasTpl && s2.hasTpl===s.hasTpl,{before:s.hasTpl,afterClose:s1.hasTpl,afterOpenAgain:s2.hasTpl});
 // 2 template search + tabs
 if(!s2.hasTpl){await clickTitle('模板库');await p.sleep(400);} 
 let inp=await p.evalv(`(()=>{const e=[...document.querySelectorAll('input')].find(i=>i.placeholder&&i.placeholder.includes('搜索模板'));if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
 if(inp){await p.clickAt(inp.x,inp.y);await p.key('a','KeyA',2).catch(()=>{});await p.typeText('函数');await p.sleep(500);}
 let st=await p.evalv(`document.body.innerText`); let foundFn=st.includes('函数执行卡');
 // clear via setter
 await p.evalv(`(()=>{const e=[...document.querySelectorAll('input')].find(i=>i.placeholder&&i.placeholder.includes('搜索模板')); if(!e)return; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(e,''); e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await p.sleep(300);
 let tabs={}; for(const tab of ['核心','其他','我的模板','全部']){ try{await clickText(tab); await p.sleep(300); const tx=await p.evalv(`document.body.innerText.includes('控件模板（直接拖入画布）')`); const cards=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button[title*="添加到画布"],button[title*="插入到当前"],button[title*="删除自定义模板"]')].map(x=>x.title); const t=document.body.innerText; return ['空白控件','函数执行卡','定时触发器','Pi Agent','Mailbox'].filter(n=>t.includes(n));})()`); tabs[tab]={drawerOpen:tx,cards}; }catch(e){tabs[tab]={error:String(e)};} }
 rec('模板搜索“函数”',foundFn,{foundFn,searchImported:true});
 rec('模板分类标签 核心/其他/我的模板/全部',Object.values(tabs).every(x=>x.drawerOpen),tabs);
 // 3 search modal empty + chunk jump
 await clickTitle('定位'); await p.sleep(300);
 await p.typeText('绝不存在的节点xyz'); await p.sleep(500);
 const emptyMsg=await p.evalv(`document.body.innerText.includes('未找到匹配的节点或注释')`);
 // clear query and enter chunk 0,0@0.8 via native setter
 await p.evalv(`(()=>{const e=document.querySelector('input[placeholder*="搜节点标题"]'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(e,'0,0@0.8'); e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await p.sleep(500);
 const chunkHint=await p.evalv(`document.body.innerText.match(/精确跃迁到 Chunk[^\\n]*/)?.[0]||''`);
 await p.key('Enter','Enter'); await p.sleep(1200); let sf=await state(); let modalGone=!sf.hasModalSearch;
 rec('搜索弹窗：无结果提示',emptyMsg,{emptyMsg});
 rec('搜索弹窗：Chunk 坐标精确跃迁 0,0@0.8',chunkHint.includes('Chunk (0, 0)')&&Math.abs(sf.scale-0.8)<0.03&&modalGone,{chunkHint,scaleAfter:sf.scale,modalGone});
 // 4 search node title jump
 await clickTitle('定位'); await p.sleep(300); await p.typeText('世界观设定'); await p.sleep(600);
 const matches=await p.evalv(`[...document.querySelectorAll('div.truncate.text-xs.font-semibold')].map(e=>e.innerText).slice(0,5)`);
 await p.key('Enter','Enter'); await p.sleep(1400);
 const selected=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="node-lore-north"]'); if(!n)return null; const r=n.getBoundingClientRect(); return {sel:n.classList.contains('selected')||n.getAttribute('aria-selected')==='true',cx:Math.round(r.x+r.width/2),cy:Math.round(r.y+r.height/2)};})()`);
 rec('搜索弹窗：按标题搜索并飞跃选中节点',matches.some(x=>x.includes('世界观设定')) && selected && selected.sel===true,{matches,selected});
 // 5 zoom in/out & fit & scale text
 await clickTitle('适配视图'); await p.sleep(900); let sz0=await state();
 await clickTitle('放大'); await p.sleep(400); let sz1=await state();
 await clickTitle('缩小'); await p.sleep(400); let sz2=await state();
 rec('放大/缩小/适配视图',sz1.scale>sz0.scale && sz2.scale<sz1.scale && Math.abs(sz2.scale-sz0.scale)<0.03,{fit:sz0.scale,afterZoomIn:sz1.scale,afterZoomOut:sz2.scale});
 // 6 minimap toggle
 let sm0=await state();
 // use robust eval click button title contains 小地图
 await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').includes('小地图'));if(b)b.click();})()`); await p.sleep(500);
 let sm1=await state();
 await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').includes('小地图'));if(b)b.click();})()`); await p.sleep(400);
 let sm2=await state();
 rec('切换小地图',sm1.hasMinimap!==sm0.hasMinimap && sm2.hasMinimap===sm0.hasMinimap,{before:{has:sm0.hasMinimap,title:sm0.miniTitle},after:{has:sm1.hasMinimap,title:sm1.miniTitle},afterAgain:sm2.hasMinimap});
 // 7 annotation layer toggle title cycle
 let sa0=await state();
 await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('注释层'));if(b)b.click();})()`); await p.sleep(400);
 let sa1=await state();
 await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('注释层'));if(b)b.click();})()`); await p.sleep(400);
 let sa2=await state();
 rec('注释层锁定/编辑切换',sa1.annTitle!==sa0.annTitle,{before:sa0.annTitle,after:sa1.annTitle,after2:sa2.annTitle});
 // 8 theme toggle
 let th0=await state();
 await clickTitle('切换深'); await p.sleep(600); let th1=await state();
 await clickTitle('切换深'); await p.sleep(500); let th2=await state();
 rec('深浅色主题切换',th1.dark!==th0.dark && th2.dark===th0.dark,{before:th0.dark,after:th1.dark,afterAgain:th2.dark});
 // 9 marquee mode toggle
 let mq0=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').includes('框选模式')||(b.title||'').includes('退出框选'));return b?{title:b.title,aria:b.getAttribute('aria-label'),cls:b.className}:null;})()`);
 await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').includes('框选模式'));if(b)b.click();})()`); await p.sleep(400);
 let mq1=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').includes('框选')||(b.title||'').includes('退出框选'));return b?{title:b.title,aria:b.getAttribute('aria-label'),cls:b.className}:null;})()`);
 await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').includes('退出框选'));if(b)b.click();})()`); await p.sleep(400);
 let mq2=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').includes('框选'));return b?{title:b.title}:null;})()`);
 rec('框选模式切换',!!mq0&&!!mq1&&mq1.title!==mq0.title && mq2?.title===mq0.title,{before:mq0,after:mq1,after2:mq2});
 // 10 history drawer
 await clickTitle('历史版本'); await p.sleep(1200);
 let hist=await p.evalv(`(()=>({open:document.body.innerText.includes('版本历史')||document.body.innerText.includes('历史版本'), text:document.body.innerText.slice(-600)}))()`);
 rec('历史版本抽屉打开',hist.open,{textTail:hist.text.slice(0,300)});
 // close via Escape
 await p.key('Escape','Escape'); await p.sleep(500);
 // 11 room directory
 await clickTitle('房间目录'); await p.sleep(1200);
 let rooms=await p.evalv(`(()=>{const t=document.body.innerText; return {hasRooms:t.includes('atlas-main')||t.includes('房间'), tail:t.slice(-800)};})()`);
 rec('房间目录打开',rooms.hasRooms,{tail:rooms.tail.slice(0,300)});
 await p.key('Escape','Escape'); await p.sleep(400);
 // 12 collaboration modal
 await clickTitle('实时协同'); await p.sleep(800);
 let collab=await p.evalv(`(()=>{const t=document.body.innerText; const idx=Math.max(t.indexOf('协同'),t.indexOf('多人')); return {snippet: idx>=0? t.slice(Math.max(0,idx-40), idx+500):t.slice(-500)};})()`);
 rec('多人协同弹窗打开',collab.snippet.includes('协同')||collab.snippet.includes('连接'),collab);
 await p.key('Escape','Escape'); await p.sleep(400);
 // 13 build info
 let final=await state();
 rec('运行期无网络4xx/5xx与未捕获异常',p.bad.length===0 && p.errors.filter(e=>!/message channel closed/i.test(e)).length===0,{bad:p.bad,errors:p.errors,requests:p.requests.length});
}catch(e){ rec('脚本异常终止',false,{error:e.stack||String(e)}); }
fs.writeFileSync(process.env.TEMP+'/e2e-chrome-results.json',JSON.stringify({results,errors:p.errors,bad:p.bad},null,2));
console.log('SUMMARY',results.filter(r=>r.pass).length+'/'+results.length);
await p.close(); process.exit(0);
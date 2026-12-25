import { openPage } from './cdp9222-lib.mjs';
import { attach } from './e2e-helpers.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const p=await openPage('http://127.0.0.1:8787/atlas-e2e-fix-20261225',{wait:6500,isolated:true});
const h=attach(p); const out={};
const uploadResps=[];
p.ws.addEventListener('message', ev=>{ let m; try{m=JSON.parse(ev.data);}catch{return;} if(m.method==='Network.responseReceived' && m.params?.response?.url?.includes('/api/storage/upload')) uploadResps.push({status:m.params.response.status,url:m.params.response.url}); });
const setFiles=async(expr,paths)=>{
  const ev=await p.send('Runtime.evaluate',{expression:expr,objectGroup:'media'});
  const objectId=ev.result?.result?.objectId; if(!objectId) return {ok:false,why:'no objectId',desc:ev.result?.result?.description,ev};
  try { const r=await p.send('DOM.setFileInputFiles',{files:paths,objectId}); return {ok:true,via:'objectId',err:r.error||null}; }
  catch(e){ try{ const rn=await p.send('DOM.requestNode',{objectId}); const nodeId=rn.result?.nodeId; const r=await p.send('DOM.setFileInputFiles',{files:paths,nodeId}); return {ok:true,via:'nodeId',nodeId,err:r.error||null}; }catch(e2){ return {ok:false,why:String(e2)}; } }
};
const clickIn=async(id,label)=>{ const r=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); if(!n)return {missing:true}; const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').trim()===${JSON.stringify(label)}||(b.innerText||'').trim().includes(${JSON.stringify(label)})); if(!b)return {missing:true,labels:[...n.querySelectorAll('button')].map(x=>(x.innerText||'').trim()).filter(Boolean)}; const r=b.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; const top=document.elementFromPoint(x,y); return {x,y,topOk:!!top&&(top===b||b.contains(top)),disabled:b.disabled};})()`); if(r.missing) return r; if(!r.topOk){ await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="${id}"]'); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes(${JSON.stringify(label)})); if(b)b.scrollIntoView({block:'center'});})()`); await sleep(500); } await p.clickAt(r.x,r.y); await sleep(300); return r; };
try{
  for(let i=0;i<25;i++){ if(await p.evalv(`document.querySelectorAll('.react-flow__node').length>=20`)) break; await sleep(800); }
  out.hasMockBanner=await p.evalv(`document.body.innerText.includes('静态演示模式')`);
  // --- PDF local file ---
  await h.focus('⑤ PDF 图片查看器'); await h.closeInspector(); await sleep(500);
  out.pdfInputBefore=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pdf-reader"]'); const inp=n?.querySelector('input[type=file][accept*="pdf"]'); return {exists:!!inp, text:(n?.innerText||'').slice(0,240)};})()`);
  out.pdfSet=await setFiles(`document.querySelector('.react-flow__node[data-id="demo-pdf-reader"] input[type=file][accept*="pdf"]')`,['C:\\Users\\<user>\\AppData\\Local\\Temp\\atlas-e2e-sample.pdf']);
  let pdfInfo=null;
  for(let i=0;i<30;i++){ await sleep(500); pdfInfo=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-pdf-reader"]'); if(!n)return null; const img=n.querySelector('img'); const txt=n.innerText; const err=[...n.querySelectorAll('div')].map(d=>d.innerText).find(t=>t.includes('失败')||t.includes('仅支持')); return {text:txt.slice(0,500), hasImg:!!img, alt:img?.alt||'', srcPrefix:(img?.src||'').slice(0,30), naturalW:img?.naturalWidth||0, err:err||null};})()`); if(pdfInfo && (pdfInfo.naturalW>0 || pdfInfo.err)) break; }
  out.pdfAfter=pdfInfo;
  // --- Video upload ---
  await h.focus('⑦ 视频节点示例'); await h.closeInspector(); await sleep(900);
  out.videoBefore=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-video-node"]'); return {text:(n?.innerText||'').slice(0,500), buttons:[...(n?.querySelectorAll('button')||[])].map(b=>(b.innerText||'').trim()).filter(Boolean)};})()`);
  out.videoUploadTab=await clickIn('demo-video-node','直接上传'); await sleep(500);
  out.videoInput=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-video-node"]'); const inp=n?.querySelector('input[type=file][accept*="video"]'); return {exists:!!inp, accept:inp?.accept||null};})()`);
  uploadResps.length=0;
  out.videoSet=await setFiles(`document.querySelector('.react-flow__node[data-id="demo-video-node"] input[type=file][accept*="video"]')`,['C:\\Users\\<user>\\AppData\\Local\\Temp\\atlas-e2e-sample.mp4']);
  let vidInfo=null;
  for(let i=0;i<40;i++){ await sleep(500); vidInfo=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="demo-video-node"]'); if(!n)return null; const v=n.querySelector('video'); const txt=n.innerText; return {text:txt.slice(0,400), hasVideo:!!v, src:v?.currentSrc||v?.src||'', readyState:v?.readyState??-1, videoWidth:v?.videoWidth??0, videoHeight:v?.videoHeight??0, duration:v?.duration??null, error:v?.error?.message||null, paused:v?.paused??null};})()`); if(vidInfo && (vidInfo.readyState>=1 || vidInfo.error || uploadResps.length>0)) { if(vidInfo.readyState>=1||vidInfo.error) break; } }
  out.videoAfterUpload=vidInfo; out.uploadResps=JSON.parse(JSON.stringify(uploadResps));
  // try play
  out.playResult=await p.evalv(`(async()=>{const n=document.querySelector('.react-flow__node[data-id="demo-video-node"]'); const v=n?.querySelector('video'); if(!v)return {noVideo:true}; try{await v.play(); await new Promise(r=>setTimeout(r,900)); return {ok:true,paused:v.paused,currentTime:v.currentTime,readyState:v.readyState,duration:v.duration};}catch(e){return {ok:false,err:String(e),paused:v.paused,readyState:v.readyState,currentTime:v.currentTime};}})()`);
  out.errors=p.errors; out.bad=p.bad.slice(0,8);
  console.log(JSON.stringify(out,null,2));
}catch(e){ console.error(e.stack||e); console.log(JSON.stringify({partial:out,uploadResps,errors:p.errors,bad:p.bad.slice(0,8)},null,2)); }
finally{await p.close();}
import { attachAtlas } from './atlas-attach.mjs';
const p=await attachAtlas(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={};
const poll=async(expr,ms=4000,step=150)=>{const t=Date.now(); while(Date.now()-t<ms){if(await p.evalv(expr)) return true; await sleep(step);} return false;};
try{
  // close search if present
  await p.evalv(`(()=>{const inp=document.querySelector('input[placeholder*="Chunk"]'); if(!inp)return; let el=inp; for(let i=0;i<6&&el;i++){el=el.parentElement; const bx=[...el.querySelectorAll('button')].find(b=>b.querySelector('svg.lucide-x')||b.querySelector('.lucide-x')); if(bx){bx.click();return;}}})()`); await sleep(400);
  await p.evalv(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',code:'KeyK',ctrlKey:true,bubbles:true,cancelable:true}))`);
  out.searchOpen=await poll(`(()=>{const e=[...document.querySelectorAll('input')].find(e=>(e.placeholder||'').includes('Chunk 坐标')&&e.getBoundingClientRect().width>0); if(e){e.focus(); return true;} return false;})()`,4000);
  await sleep(200);
  await p.typeText('eg-markdown-buttons'); await sleep(700);
  out.searchVal=await p.evalv(`document.querySelector('input[placeholder*="Chunk"]')?.value||null`);
  await p.key('Enter','Enter');
  out.searchClosed=await poll(`!document.querySelector('input[placeholder*="Chunk"]')`,3000);
  await sleep(1400);
  out.jump=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]'); const r=n?.getBoundingClientRect(); return JSON.stringify({found:!!n,rect:r?{x:r.x,y:r.y,w:r.width,h:r.height}:null,tf:document.querySelector('.react-flow__viewport')?.style.transform});})()`);
  // close inspector if open
  out.closedInspector=await p.evalv(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('title')==='关闭编辑面板'&&b.getBoundingClientRect().width>0); if(b){b.click();return true;} return false;})()`); await sleep(500);
  const btn=JSON.parse(await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]'); if(!n)return JSON.stringify({err:'node not found'}); const b=[...n.querySelectorAll('button')].find(b=>(b.innerText||'').includes('proxy_http GET 测试')); if(!b)return JSON.stringify({err:'btn not found',text:n.innerText.slice(0,300)}); const r=b.getBoundingClientRect(); return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2,label:b.innerText.trim()});})()`));
  out.btn=btn;
  if(btn.x){
    const reqBefore=p.requests.length;
    await p.clickAt(btn.x,btn.y);
    await sleep(5000);
    out.requestsNew=p.requests.slice(reqBefore).filter(r=>/httpbin|api\/proxy/.test(r.url)).slice(0,10);
    out.bad=p.bad.slice(0,10);
    out.statusMatches=await p.evalv(`JSON.stringify((document.body.innerText.match(/(直连请求|服务端代理请求)[^\\n]{0,220}/g)||[]).slice(-3))`);
    out.nodeText=await p.evalv(`(()=>{const n=document.querySelector('.react-flow__node[data-id="eg-markdown-buttons"]'); return n?n.innerText.slice(-600):'';})()`);
    out.errors=p.errors.slice(-5);
  }
}catch(e){out.err=e.stack||String(e);}
console.log(JSON.stringify(out,null,2));
await p.close();
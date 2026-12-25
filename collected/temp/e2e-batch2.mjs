import {openPage} from './cdp9222-lib.mjs'; import {attach} from './e2e-helpers.mjs'; import fs from 'node:fs';
const p=await openPage('http://localhost:8787/atlas-e2e-20261225',{wait:9000,reuseUrl:'atlas-e2e-20261225'}); await p.send('Page.bringToFront'); await p.sleep(300); const h=attach(p);
const results=[]; const rec=(n,pass,d)=>{results.push({n,pass,d});console.log((pass?'PASS':'FAIL')+' | '+n+' | '+JSON.stringify(d).slice(0,700));};
const focusNode=async(id)=>{const ok=await h.focus(id); await p.sleep(300); await h.closeInspector(); await p.sleep(400); return ok;};
const test=async(n,fn)=>{try{const r=await fn(); rec(n,!!r.pass,r.detail||r);}catch(e){rec(n,false,{error:String(e&&e.stack||e).slice(0,800)});}};
const nt=async(id)=>(await h.nodeText(id))?.replace(/\n+/g,' | ')||'';
await test('FSM 状态机：IDLE→RUNNING→PAUSED→RUNNING→DONE→IDLE 与日志',async()=>{
 await focusNode('fsm-idle'); const t0=await nt('fsm-idle');
 await h.clickNode('fsm-idle','▶ 启动 (start → RUNNING)'); await p.sleep(1200);
 await focusNode('fsm-monitor'); const m1=await nt('fsm-monitor');
 await focusNode('fsm-running'); const tr=await nt('fsm-running');
 await h.clickNode('fsm-running','⏸ 暂停'); await p.sleep(1000);
 await focusNode('fsm-monitor'); const m2=await nt('fsm-monitor');
 await focusNode('fsm-paused'); const tp=await nt('fsm-paused');
 await h.clickNode('fsm-paused','▶ 恢复 (→ RUNNING)'); await p.sleep(1000);
 await focusNode('fsm-running'); await h.clickNode('fsm-running','✓ 完成'); await p.sleep(1000);
 await focusNode('fsm-monitor'); const m3=await nt('fsm-monitor');
 await focusNode('fsm-done'); const td=await nt('fsm-done');
 await h.clickNode('fsm-done','↻ 重新开始 (restart → IDLE)'); await p.sleep(1000);
 await focusNode('fsm-monitor'); const m4=await nt('fsm-monitor');
 const pass=t0.includes('当前激活')&&m1.includes('当前状态：RUNNING')&&m1.includes('累计转移 1 次')&&tr.includes('RUNNING')&&m2.includes('当前状态：PAUSED')&&tp.includes('PAUSED')&&m3.includes('当前状态：DONE')&&td.includes('DONE')&&m4.includes('当前状态：IDLE')&&m4.includes('累计转移 4 次');
 return {pass,detail:{idle:t0.slice(0,180),monitor1:m1.slice(0,200),running:tr.slice(0,160),monitor2:m2.slice(0,200),paused:tp.slice(0,160),monitor3:m3.slice(0,200),done:td.slice(0,160),monitor4:m4.slice(0,240)}};
});
fs.writeFileSync(process.env.TEMP+'/e2e-batch2-results.json',JSON.stringify({results,errors:p.errors,bad:p.bad},null,2));
console.log('ERR',p.errors,'BAD',p.bad.slice(0,3)); await p.close(); process.exit(0);


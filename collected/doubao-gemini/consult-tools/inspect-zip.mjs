const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/<TARGET_ID>');
const expr = `(() => {
 const hits=[]; const all=[...document.querySelectorAll('*')];
 for (const el of all) { if(el.children.length===0 && /kb-arch-migration-kit/.test(el.textContent||'')) { let p=el; for(let k=0;k<4&&p;k++){ hits.push({tag:p.tagName, cls:p.className, text:(p.innerText||'').slice(0,150), html:p.outerHTML.slice(0,800)}); p=p.parentElement; } } }
 const links=[...document.querySelectorAll('a')].slice(-30).map(a=>({href:a.href,dl:a.download,text:(a.innerText||'').slice(0,60),aria:a.getAttribute('aria-label')}));
 const btns=[...document.querySelectorAll('button')].filter(b=>/download|zip|kit/i.test((b.innerText||'')+(b.getAttribute('aria-label')||'')+(b.outerHTML||'').slice(0,300))).slice(-20).map(b=>({text:(b.innerText||'').slice(0,80),aria:b.getAttribute('aria-label'),html:b.outerHTML.slice(0,500)}));
 return JSON.stringify({hits:hits.slice(0,20), links, btns});
})()`;
ws.onopen = () => ws.send(JSON.stringify({id:1, method:'Runtime.evaluate', params:{expression:expr, returnByValue:true}}));
ws.onmessage = (ev) => { const m=JSON.parse(ev.data); if(m.id===1){ console.log(m.result.result.value); ws.close(); process.exit(0);} };
ws.onerror=()=>process.exit(1); setTimeout(()=>process.exit(2),15000);

(() => {
  if(!window.__cap) return 'NO_CAP';
  window.__b64 = null;
  window.__fetchDone = null;
  fetch(window.__cap,{credentials:'include'}).then(r=>r.arrayBuffer()).then(buf=>{
    const b=new Uint8Array(buf); let s=''; const chunk=0x8000;
    for(let i=0;i<b.length;i+=chunk) s+=String.fromCharCode.apply(null,b.subarray(i,i+chunk));
    window.__b64=btoa(s); window.__fetchDone=true;
  }).catch(e=>{ window.__fetchDone='ERR '+e; });
  return 'STARTED';
})()
(()=>{
  const chip=[...document.querySelectorAll('input-area-v2 button')].map(b=>b.getAttribute('aria-label')||'').filter(x=>x.startsWith('close ')).join(',');
  const dlg=!!document.querySelector('.cdk-overlay-pane.mat-mdc-dialog-panel');
  return JSON.stringify({chip, dlg, body: document.body.innerText.replace(/\s+/g,' ').slice(0,150)});
})()

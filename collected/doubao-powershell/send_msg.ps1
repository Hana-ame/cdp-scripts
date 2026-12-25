param([Parameter(Mandatory=$true)][string]$TextFile)
$ErrorActionPreference = 'Stop'
$txt = Get-Content -LiteralPath $TextFile -Raw -Encoding UTF8
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($txt))
$expr = '(()=>{const ed=document.querySelector("div.ql-editor");if(!ed)return "noed";ed.focus();const r=document.createRange();r.selectNodeContents(ed);const s=getSelection();s.removeAllRanges();s.addRange(r);const bytes=Uint8Array.from(atob("' + $b64 + '"),c=>c.charCodeAt(0));const text=new TextDecoder().decode(bytes);const ok=document.execCommand("insertText",false,text);const btns=[...document.querySelectorAll("button")].map(b=>b.getAttribute("aria-label")||"").filter(x=>/send/i.test(x));return JSON.stringify({ok:ok,len:ed.innerText.length,pre:ed.innerText.slice(0,40),btns:btns});})()'
$url = "http://127.0.0.1:9222/js?expr=" + [uri]::EscapeDataString($expr) + "&timeout=30"
$r = Invoke-RestMethod -Uri $url -TimeoutSec 60
$r.value
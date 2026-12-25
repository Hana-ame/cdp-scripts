param([Parameter(Mandatory=$true)][string]$TextFile,[Parameter(Mandatory=$true)][string]$OutFile,[int]$MaxWaitSec = 300)
$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:9222'
$tid = '<TARGET_ID>'
function JsGet([string]$expr) {
  $u = "$base/js?target=$tid&timeout=25&expr=" + [uri]::EscapeDataString($expr)
  return (Invoke-RestMethod -Uri $u -TimeoutSec 60).value
}
$modeExpr = 'document.querySelector("button[aria-label*=\"mode picker\"]")?.getAttribute("aria-label")||"none"'
$m0 = JsGet $modeExpr
Write-Output "mode: $m0"
if ($m0 -notmatch 'Neon') { Write-Output 'ABORT: not in Neon mode'; exit 1 }
$txt = Get-Content -LiteralPath $TextFile -Raw -Encoding UTF8
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($txt))
$expr = '(()=>{const ed=document.querySelector("div.ql-editor");if(!ed)return "noed";ed.focus();const r=document.createRange();r.selectNodeContents(ed);const s=getSelection();s.removeAllRanges();s.addRange(r);const bytes=Uint8Array.from(atob("' + $b64 + '"),c=>c.charCodeAt(0));const text=new TextDecoder().decode(bytes);const ok=document.execCommand("insertText",false,text);return JSON.stringify({ok:ok,len:ed.innerText.length});})()'
$res = JsGet $expr
Write-Output "insert: $res"
$click = 'nobtn'
for ($k=0; $k -lt 25; $k++) {
  Start-Sleep -Milliseconds 800
  $click = JsGet '(()=>{const b=document.querySelector("button[aria-label=\"Send message\"]"); if(!b) return "nobtn"; b.click(); return "clicked"; })()'
  if ($click -eq 'clicked') { break }
}
Write-Output "click: $click (after $k checks)"
if ($click -ne 'clicked') { Write-Output 'ABORT no send button'; exit 1 }
Start-Sleep -Seconds 3
$stopExpr = 'JSON.stringify({stop:!!document.querySelector("button[aria-label=\"Stop response\"]")})'
$sw = [Diagnostics.Stopwatch]::StartNew()
$seen = $false
while ($sw.Elapsed.TotalSeconds -lt 45) {
  $st = JsGet $stopExpr
  if ($st -match '"stop":true') { $seen = $true; break }
  Start-Sleep -Milliseconds 800
}
Write-Output ("started: {0} after {1:N0}s" -f $seen, $sw.Elapsed.TotalSeconds)
if (-not $seen) { Write-Output "WARN: stop button never appeared"; }
$sw2 = [Diagnostics.Stopwatch]::StartNew()
$lastLen = -1; $stable = 0
while ($sw2.Elapsed.TotalSeconds -lt $MaxWaitSec) {
  $st = JsGet $stopExpr
  if ($st -match '"stop":false') {
    $lenNow = [int](JsGet '(()=>{const m=[...document.querySelectorAll("message-content")].slice(-1)[0]; return m?m.textContent.length:0;})()')
    if ($lenNow -gt 0 -and $lenNow -eq $lastLen) { $stable++ } else { $stable = 0 }
    $lastLen = $lenNow
    if ($stable -ge 2) { break }
  }
  Start-Sleep -Seconds 6
}
Write-Output ("poll: elapsed={0:N0}s lastLen={1}" -f $sw2.Elapsed.TotalSeconds, $lastLen)
$e3 = '(()=>{const ms=[...document.querySelectorAll("message-content")]; for(let i=ms.length-1;i>=0;i--){const t=ms[i].textContent.trim(); if(t) return t;} return "";})()'
$t = JsGet $e3
if ($null -eq $t) { $t = '' }
Set-Content -LiteralPath $OutFile -Value $t -Encoding UTF8
Write-Output ("saved: len={0} -> {1}" -f $t.Length, $OutFile)
Write-Output $t.Substring(0, [Math]::Min(300, $t.Length))
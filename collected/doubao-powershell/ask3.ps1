param([Parameter(Mandatory=$true)][string]$TextFile,[Parameter(Mandatory=$true)][string]$OutFile,[int]$MaxWaitSec = 240)
$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:9222'
function JsGet([string]$expr) {
  $u = "$base/js?expr=" + [uri]::EscapeDataString($expr) + '&timeout=20'
  return (Invoke-RestMethod -Uri $u -TimeoutSec 40).value
}
$modeExpr = 'document.querySelector("button[aria-label*=\"mode picker\"]")?.getAttribute("aria-label")||"none"'
function EnsureNeon {
  $m = JsGet $modeExpr
  if ($m -match 'Neon') { return $m }
  JsGet '(()=>{const b=Array.from(document.querySelectorAll("button")).find(x=>/mode picker/i.test(x.getAttribute("aria-label")||""));if(!b)return "nobtn";b.click();return "opened";})()' | Out-Null
  Start-Sleep -Seconds 2
  JsGet '(()=>{const items=Array.from(document.querySelectorAll("[role=menuitemradio]"));const it=items.find(e=>/Neon/i.test(e.innerText||""));if(!it)return "no neon item";it.click();return "clicked neon";})()' | Out-Null
  Start-Sleep -Seconds 2
  return (JsGet $modeExpr)
}
$m0 = JsGet $modeExpr
Write-Output "mode before: $m0"
$m1 = EnsureNeon
Write-Output "mode ensured: $m1"
if ($m1 -notmatch 'Neon') { Write-Output 'ABORT: cannot switch to Neon'; exit 1 }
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
Write-Output ("mode after click: " + (JsGet $modeExpr))
$stopExpr = 'JSON.stringify({stop:!!document.querySelector("button[aria-label=\"Stop response\"]")})'
$sw = [Diagnostics.Stopwatch]::StartNew()
$seen = $false
while ($sw.Elapsed.TotalSeconds -lt 40) {
  $st = JsGet $stopExpr
  if ($st -match '"stop":true') { $seen = $true; break }
  Start-Sleep -Milliseconds 800
}
Write-Output ("started: {0} after {1:N0}s" -f $seen, $sw.Elapsed.TotalSeconds)
$modesSeen = @()
$sw2 = [Diagnostics.Stopwatch]::StartNew()
while ($sw2.Elapsed.TotalSeconds -lt $MaxWaitSec) {
  $st = JsGet $stopExpr
  $mm = JsGet $modeExpr
  if ($modesSeen[-1] -ne $mm) { $modesSeen += $mm }
  if ($st -match '"stop":false') { break }
  Start-Sleep -Seconds 6
}
Write-Output ("poll: {0} elapsed={1:N0}s" -f $st, $sw2.Elapsed.TotalSeconds)
Write-Output ("modes seen during wait: " + ($modesSeen -join ' | '))
$e3 = '(()=>{const m=[...document.querySelectorAll("message-content")].slice(-1)[0]; return m?m.textContent:"";})()'
$t = JsGet $e3
if ($null -eq $t) { $t = '' }
Set-Content -LiteralPath $OutFile -Value $t -Encoding UTF8
Write-Output ("saved: len={0} -> {1}" -f $t.Length, $OutFile)
Write-Output $t.Substring(0, [Math]::Min(300, $t.Length))
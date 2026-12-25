$ErrorActionPreference = 'Stop'
$uuid = '<BROWSER_UUID>'
$wsUri = "ws://127.0.0.1:9222/devtools/browser/$uuid"
$dl = '<AGENT_WORKSPACE>\.sessions\<session>\agents\<agent>\drv'
$logFile = Join-Path $dl 'cdp_download3.log'
function Log($s){ $t = Get-Date -Format 'HH:mm:ss'; $line = "$t $s"; Add-Content -LiteralPath $logFile -Value $line -Encoding UTF8; Write-Output $line }
Set-Content -LiteralPath $logFile -Value '=== cdp download3 start ===' -Encoding UTF8

$ws = [System.Net.WebSockets.ClientWebSocket]::new()
$cts = [System.Threading.CancellationToken]::None
$ws.ConnectAsync([Uri]$wsUri, $cts).GetAwaiter().GetResult()
$buf = [byte[]]::new(1048576)
function Send-Cdp($obj) {
  $json = $obj | ConvertTo-Json -Compress -Depth 12
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  $ws.SendAsync([ArraySegment[byte]]::new($bytes), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $cts).GetAwaiter().GetResult() | Out-Null
}
function Recv-Msg($timeoutMs = 60000) {
  $tcs = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts)
  if (-not $tcs.Wait($timeoutMs)) { return $null }
  $res = $tcs.Result
  $ms = [IO.MemoryStream]::new(); $ms.Write($buf, 0, $res.Count)
  while (-not $res.EndOfMessage) { $t = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts); $t.Wait() | Out-Null; $res = $t.Result; $ms.Write($buf, 0, $res.Count) }
  return [Text.Encoding]::UTF8.GetString($ms.ToArray())
}
$script:nextId = 0
function Call($method, $params = $null, $sessionId = $null) {
  $script:nextId++; $id = $script:nextId
  $m = @{ id = $id; method = $method }
  if ($params) { $m.params = $params }
  if ($sessionId) { $m.sessionId = $sessionId }
  Send-Cdp $m
  while ($true) {
    $r = Recv-Msg 60000
    if ($null -eq $r) { Log "TIMEOUT id=$id $method"; return $null }
    $o = $r | ConvertFrom-Json -Depth 20
    if ($o.id -eq $id) { return $o }
  }
}
function Eval($expr, $sid, $await = $false) {
  $r = Call 'Runtime.evaluate' @{ expression = $expr; returnByValue = $true; awaitPromise = $await; userGesture = $true } $sid
  if ($r.result -and $r.result.result -and ($r.result.result.PSObject.Properties.Name -contains 'value')) { return [string]$r.result.result.value }
  if ($r.result -and $r.result.exceptionDetails) { return 'EXC ' + ($r.result.exceptionDetails | ConvertTo-Json -Compress -Depth 5) }
  return 'NO_VAL ' + ($r | ConvertTo-Json -Compress -Depth 5)
}

$r = Call 'Target.getTargets'
foreach ($t in $r.result.targetInfos) { if ($t.type -eq 'page') { Log ("tab: " + $t.targetId + " | " + $t.url + " | " + $t.title) } }
$r = Call 'Browser.setDownloadBehavior' @{ behavior = 'allow'; downloadPath = $dl; eventsEnabled = $true }

$r = Call 'Target.createTarget' @{ url = 'about:blank' }
$tid = $r.result.targetId
$r = Call 'Target.attachToTarget' @{ targetId = $tid; flatten = $true }
$sid = $r.result.sessionId
$r = Call 'Page.enable' $null $sid
$r = Call 'Runtime.enable' $null $sid
$r = Call 'Page.navigate' @{ url = 'https://oemdrivers.com/network-mediatek-mt7612u' } $sid
for ($i = 0; $i -lt 12; $i++) {
  Start-Sleep -Seconds 5
  $t = Eval 'document.title' $sid
  Log "title[$i]: $t"
  if ($t -match 'MediaTek') { break }
}
$fetchExpr = 'fetch("https://drv.oemdrivers.com/dl/get-dl.dln?soc=Mediatek&sploc=mediatek-craft/drivers/IS_Setup_ICS_011916_1.5.39.173.zip",{credentials:"include"}).then(r=>r.status+" | ct="+r.headers.get("content-type")+" | cl="+r.headers.get("content-length")+" | type="+r.type).catch(e=>"ERR "+e)'
Log ("fetch: " + (Eval $fetchExpr $sid $true))
$blobExpr = 'fetch("https://drv.oemdrivers.com/dl/get-dl.dln?soc=Mediatek&sploc=mediatek-craft/drivers/IS_Setup_ICS_011916_1.5.39.173.zip",{credentials:"include"}).then(r=>{if(!r.ok) return "status "+r.status; return r.blob().then(b=>{const u=URL.createObjectURL(b); const a=document.createElement("a"); a.href=u; a.download="IS_Setup_ICS_011916_1.5.39.173.zip"; document.body.appendChild(a); a.click(); return "blobclicked size="+b.size;})}).catch(e=>"ERR "+e)'
Log ("blob: " + (Eval $blobExpr $sid $true))

for ($i = 0; $i -lt 18; $i++) {
  Start-Sleep -Seconds 5
  $files = Get-ChildItem -LiteralPath $dl -File | Where-Object { $_.Name -notmatch 'cdp_download' }
  Log ("files[$i]: " + (($files | ForEach-Object { "$($_.Name)=$($_.Length)" }) -join '; '))
  $zip = $files | Where-Object { $_.Name -match '1\.5\.39\.173' -and $_.Name -notmatch '\.crdownload$' }
  if ($zip -and $zip.Length -gt 1000000) { Log 'FOUND'; break }
}
try { $r = Call 'Target.closeTarget' @{ targetId = $tid }; Log 'target closed' } catch {}
$ws.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, 'done', $cts).Wait(3000) | Out-Null
Log '=== done ==='
$ErrorActionPreference = 'Stop'
$uuid = '<BROWSER_UUID>'
$wsUri = "ws://127.0.0.1:9222/devtools/browser/$uuid"
$dl = '<AGENT_WORKSPACE>\.sessions\<session>\agents\<agent>\drv'
$logFile = Join-Path $dl 'cdp_download2.log'
function Log($s){ $t = Get-Date -Format 'HH:mm:ss'; $line = "$t $s"; Add-Content -LiteralPath $logFile -Value $line -Encoding UTF8; Write-Output $line }
Set-Content -LiteralPath $logFile -Value '=== cdp download2 start ===' -Encoding UTF8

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
  $r = Call 'Runtime.evaluate' @{ expression = 'document.title'; returnByValue = $true } $sid
  $t = $r.result.result.value
  Log "title[$i]: $t"
  if ($t -and ($t -match 'MediaTek')) { break }
}
# list download anchors
$expr = 'JSON.stringify(Array.from(document.querySelectorAll("a")).filter(a=>/get-dl|download|1\.5\.39/i.test(a.href+a.outerHTML)).slice(0,12).map(a=>a.outerHTML.slice(0,600)))'
$r = Call 'Runtime.evaluate' @{ expression = $expr; returnByValue = $true } $sid
Log ("anchors: " + $r.result.result.value)
# click the 173 download link
$expr2 = 'var a=Array.from(document.querySelectorAll("a.download-btn")).find(x=>x.href.indexOf("1.5.39.173")>=0); if(a){a.scrollIntoView(); a.click(); "clicked:"+a.href} else {"no-link"}'
$r = Call 'Runtime.evaluate' @{ expression = $expr2; returnByValue = $true; userGesture = $true } $sid
Log ("click: " + $r.result.result.value)

for ($i = 0; $i -lt 24; $i++) {
  Start-Sleep -Seconds 5
  $files = Get-ChildItem -LiteralPath $dl -File | Where-Object { $_.Name -notmatch 'cdp_download' }
  $line = ($files | ForEach-Object { "$($_.Name)=$($_.Length)" }) -join '; '
  Log "files[$i]: $line"
  $zip = $files | Where-Object { $_.Name -match '1\.5\.39\.173' -and $_.Name -notmatch '\.crdownload$' }
  if ($zip -and $zip.Length -gt 1000000) { Log 'FOUND'; break }
  try { $r = Call 'Runtime.evaluate' @{ expression = 'document.title + " | " + location.href'; returnByValue = $true } $sid; Log ("pg: " + $r.result.result.value) } catch {}
}
try { $r = Call 'Target.closeTarget' @{ targetId = $tid }; Log 'target closed' } catch {}
$ws.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, 'done', $cts).Wait(3000) | Out-Null
Log '=== done ==='
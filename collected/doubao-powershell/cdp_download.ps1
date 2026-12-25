$ErrorActionPreference = 'Stop'
$uuid = '<BROWSER_UUID>'
$wsUri = "ws://127.0.0.1:9222/devtools/browser/$uuid"
$dl = '<AGENT_WORKSPACE>\.sessions\<session>\agents\<agent>\drv'
$logFile = Join-Path $dl 'cdp_download.log'
function Log($s){ $t = Get-Date -Format 'HH:mm:ss'; $line = "$t $s"; Add-Content -LiteralPath $logFile -Value $line -Encoding UTF8; Write-Output $line }
Set-Content -LiteralPath $logFile -Value '=== cdp download start ===' -Encoding UTF8

$ws = [System.Net.WebSockets.ClientWebSocket]::new()
$cts = [System.Threading.CancellationToken]::None
$ws.ConnectAsync([Uri]$wsUri, $cts).GetAwaiter().GetResult()
Log "ws state=$($ws.State)"
$buf = [byte[]]::new(1048576)

function Send-Cdp($obj) {
  $json = $obj | ConvertTo-Json -Compress -Depth 12
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  $ws.SendAsync([ArraySegment[byte]]::new($bytes), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $cts).GetAwaiter().GetResult()
}
function Recv-Msg($timeoutMs = 60000) {
  $tcs = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts)
  if (-not $tcs.Wait($timeoutMs)) { return $null }
  $res = $tcs.Result
  $ms = [IO.MemoryStream]::new()
  $ms.Write($buf, 0, $res.Count)
  while (-not $res.EndOfMessage) {
    $t = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts); $t.Wait() | Out-Null; $res = $t.Result
    $ms.Write($buf, 0, $res.Count)
  }
  return [Text.Encoding]::UTF8.GetString($ms.ToArray())
}
$script:nextId = 0
function Call($method, $params = $null, $sessionId = $null) {
  $script:nextId++
  $id = $script:nextId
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

# 1. download behavior at browser level
$r = Call 'Browser.setDownloadBehavior' @{ behavior = 'allow'; downloadPath = $dl; eventsEnabled = $true }
Log ("setDownloadBehavior: " + ($r | ConvertTo-Json -Compress -Depth 6))

# 2. new tab
$r = Call 'Target.createTarget' @{ url = 'about:blank' }
$tid = $r.result.targetId
Log "created target $tid"
# 3. attach
$r = Call 'Target.attachToTarget' @{ targetId = $tid; flatten = $true }
$sid = $r.result.sessionId
Log "attached session $sid"
$r = Call 'Page.enable' $null $sid
$r = Call 'Runtime.enable' $null $sid

# 4. go to oemdrivers page to pass Cloudflare
$r = Call 'Page.navigate' @{ url = 'https://oemdrivers.com/network-mediatek-mt7612u' } $sid
Log ("navigate page: " + ($r | ConvertTo-Json -Compress -Depth 6))
for ($i = 0; $i -lt 12; $i++) {
  Start-Sleep -Seconds 5
  $r = Call 'Runtime.evaluate' @{ expression = 'document.title + " | " + location.href'; returnByValue = $true } $sid
  $t = $r.result.result.value
  Log "title[$i]: $t"
  if ($t -and ($t -match 'MediaTek') ) { break }
}

# 5. navigate to the download URL in same tab
$url = 'https://drv.oemdrivers.com/dl/get-dl.dln?soc=Mediatek&sploc=mediatek-craft/drivers/IS_Setup_ICS_011916_1.5.39.173.zip'
$r = Call 'Page.navigate' @{ url = $url } $sid
Log ("navigate dl: " + ($r | ConvertTo-Json -Compress -Depth 6))

# 6. wait for file
$found = $false
for ($i = 0; $i -lt 24; $i++) {
  Start-Sleep -Seconds 5
  $files = Get-ChildItem -LiteralPath $dl -File | Where-Object { $_.Name -notin @('cdp_download.log') }
  $line = ($files | ForEach-Object { "$($_.Name)=$($_.Length)" }) -join '; '
  Log "files[$i]: $line"
  $zip = $files | Where-Object { $_.Name -match '1\.5\.39\.173' -and $_.Name -notmatch '\.crdownload$' }
  if ($zip -and $zip.Length -gt 1000000) { $found = $true; break }
  $crd = $files | Where-Object { $_.Name -match '\.crdownload$' }
  if ($crd -and $crd.Length -gt 30000000) { Log 'crdownload big, waiting'; }
}
Log "found=$found"
# dump page state
try {
  $r = Call 'Runtime.evaluate' @{ expression = 'document.title + " | " + location.href + " | " + document.body.innerText.slice(0,200)'; returnByValue = $true } $sid
  Log ("final page: " + $r.result.result.value)
} catch { Log "eval err $_" }

# 7. close tab
try { $r = Call 'Target.closeTarget' @{ targetId = $tid }; Log 'target closed' } catch { Log "close err $_" }
$ws.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, 'done', $cts).Wait(3000) | Out-Null
Log '=== done ==='
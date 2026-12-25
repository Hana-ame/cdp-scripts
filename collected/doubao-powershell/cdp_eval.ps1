param([Parameter(Mandatory=$true)][string]$ExprFile, [string]$TargetId = '', [string]$TargetUrl = '')
$ErrorActionPreference = 'Stop'
$uuid = '<BROWSER_UUID>'
$wsUri = "ws://127.0.0.1:9222/devtools/browser/$uuid"
$ws = [System.Net.WebSockets.ClientWebSocket]::new()
$cts = [System.Threading.CancellationToken]::None
$ws.ConnectAsync([Uri]$wsUri, $cts).GetAwaiter().GetResult() | Out-Null
$buf = [byte[]]::new(4194304)
$script:nextId = 0
function Send-Cdp($obj) { $json = $obj | ConvertTo-Json -Compress -Depth 12; $bytes = [Text.Encoding]::UTF8.GetBytes($json); $ws.SendAsync([ArraySegment[byte]]::new($bytes), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $cts).GetAwaiter().GetResult() | Out-Null }
function Recv-Msg($timeoutMs = 30000) { $tcs = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts); if (-not $tcs.Wait($timeoutMs)) { return $null }; $res = $tcs.Result; $ms = [IO.MemoryStream]::new(); $ms.Write($buf, 0, $res.Count); while (-not $res.EndOfMessage) { $t = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts); $t.Wait() | Out-Null; $res = $t.Result; $ms.Write($buf, 0, $res.Count) }; return [Text.Encoding]::UTF8.GetString($ms.ToArray()) }
function Call($method, $params, $timeoutMs = 30000, $sess = '') {
  $script:nextId++; $id = $script:nextId
  $msg = @{ id = $id; method = $method; params = $params }; if ($sess) { $msg.sessionId = $sess }
  Send-Cdp $msg
  $deadline = (Get-Date).AddMilliseconds($timeoutMs)
  while ((Get-Date) -lt $deadline) { $m = Recv-Msg 10000; if ($null -eq $m) { continue }; $o = $m | ConvertFrom-Json -Depth 20; if ($o.id -eq $id) { return $o } }
  throw "timeout waiting $method"
}
$tid = $TargetId
if (-not $tid) { if (-not $TargetUrl) { throw 'need TargetId or TargetUrl' }; $t = Call 'Target.createTarget' @{ url = $TargetUrl }; $tid = $t.result.targetId; Start-Sleep 3 }
$a = Call 'Target.attachToTarget' @{ targetId = $tid; flatten = $true }
$sid = $a.result.sessionId
Start-Sleep -Milliseconds 500
$expr = Get-Content -LiteralPath $ExprFile -Raw
$r = Call 'Runtime.evaluate' @{ expression = $expr; returnByValue = $true; awaitPromise = $true } 60000 $sid
if ($r.error) { "CALL ERROR: $($r.error.message)" }
elseif ($r.result.exceptionDetails) { "JS EXCEPTION: " + ($r.result.exceptionDetails | ConvertTo-Json -Compress -Depth 6) }
else { "RESULT: " + $r.result.result.value }
if ($TargetUrl -and $tid) { Call 'Target.closeTarget' @{ targetId = $tid } | Out-Null }
$ws.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, 'done', $cts).Wait(3000) | Out-Null
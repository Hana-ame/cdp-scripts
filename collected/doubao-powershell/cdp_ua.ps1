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
$a = Call 'Target.attachToTarget' @{ targetId = '<TARGET_ID>'; flatten = $true }
$sid = $a.result.sessionId
$r = Call 'Runtime.evaluate' @{ expression = 'navigator.userAgent + " ||| " + navigator.platform'; returnByValue = $true } 30000 $sid
"UA: " + $r.result.result.value
$r2 = Call 'Runtime.evaluate' @{ expression = '(async()=>{try{const r=await fetch("/network-mediatek-mt7612u",{method:"HEAD"});return "HEAD same-origin status "+r.status;}catch(e){return "fetch err "+e}})()'; awaitPromise = $true; returnByValue = $true } 30000 $sid
"check: " + $r2.result.result.value
$ws.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, 'done', $cts).Wait(3000) | Out-Null
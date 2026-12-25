$ErrorActionPreference = 'Stop'
$uuid = '<BROWSER_UUID>'
$wsUri = "ws://127.0.0.1:9222/devtools/browser/$uuid"
$ws = [System.Net.WebSockets.ClientWebSocket]::new()
$cts = [System.Threading.CancellationToken]::None
$ws.ConnectAsync([Uri]$wsUri, $cts).GetAwaiter().GetResult() | Out-Null
$buf = [byte[]]::new(1048576)
function Send-Cdp($obj) { $json = $obj | ConvertTo-Json -Compress -Depth 12; $bytes = [Text.Encoding]::UTF8.GetBytes($json); $ws.SendAsync([ArraySegment[byte]]::new($bytes), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $cts).GetAwaiter().GetResult() | Out-Null }
function Recv-Msg($timeoutMs = 60000) { $tcs = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts); if (-not $tcs.Wait($timeoutMs)) { return $null }; $res = $tcs.Result; $ms = [IO.MemoryStream]::new(); $ms.Write($buf, 0, $res.Count); while (-not $res.EndOfMessage) { $t = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts); $t.Wait() | Out-Null; $res = $t.Result; $ms.Write($buf, 0, $res.Count) }; return [Text.Encoding]::UTF8.GetString($ms.ToArray()) }
$script:nextId = 0
function Call($method, $params = $null, $sessionId = $null) { $script:nextId++; $id = $script:nextId; $m = @{ id = $id; method = $method }; if ($params) { $m.params = $params }; if ($sessionId) { $m.sessionId = $sessionId }; Send-Cdp $m; while ($true) { $r = Recv-Msg 60000; if ($null -eq $r) { return $null }; $o = $r | ConvertFrom-Json -Depth 20; if ($o.id -eq $id) { return $o } } }

$tid = '<TARGET_ID>'
$r = Call 'Target.attachToTarget' @{ targetId = $tid; flatten = $true }
$sid = $r.result.sessionId
"attached $sid"
$expr = @'
JSON.stringify({
 t: document.title, u: location.href,
 scripts: Array.from(document.scripts).map(s=>s.src||('inline:'+s.textContent.length)),
 dlScript: (Array.from(document.scripts).filter(s=>!s.src && /download|get-dl|drv\./i.test(s.textContent)).map(s=>s.textContent.slice(0,1500))),
 anchors: Array.from(document.querySelectorAll('a.download-btn')).slice(0,2).map(a=>a.getAttribute('onclick')||'no-onclick'),
 bodyHas: /403|hotlink|referer/i.test(document.body.innerText)
})
'@
$r = Call 'Runtime.evaluate' @{ expression = $expr; returnByValue = $true } $sid
$r.result.result.value
$ws.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, 'done', $cts).Wait(3000) | Out-Null
$ErrorActionPreference = 'Stop'
$uuid = '<BROWSER_UUID>'
$wsUri = "ws://127.0.0.1:9222/devtools/browser/$uuid"
$ws = [System.Net.WebSockets.ClientWebSocket]::new()
$cts = [System.Threading.CancellationToken]::None
$ws.ConnectAsync([Uri]$wsUri, $cts).GetAwaiter().GetResult() | Out-Null
$buf = [byte[]]::new(1048576)
function Send-Cdp($obj) { $json = $obj | ConvertTo-Json -Compress -Depth 12; $bytes = [Text.Encoding]::UTF8.GetBytes($json); $ws.SendAsync([ArraySegment[byte]]::new($bytes), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $cts).GetAwaiter().GetResult() | Out-Null }
function Recv-Msg($timeoutMs = 30000) { $tcs = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts); if (-not $tcs.Wait($timeoutMs)) { return $null }; $res = $tcs.Result; $ms = [IO.MemoryStream]::new(); $ms.Write($buf, 0, $res.Count); while (-not $res.EndOfMessage) { $t = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts); $t.Wait() | Out-Null; $res = $t.Result; $ms.Write($buf, 0, $res.Count) }; return [Text.Encoding]::UTF8.GetString($ms.ToArray()) }
Send-Cdp @{ id = 1; method = 'Target.getTargets' }
$r = $null
while ($true) { $m = Recv-Msg 30000; if ($null -eq $m) { break }; $o = $m | ConvertFrom-Json -Depth 20; if ($o.id -eq 1) { $r = $o; break } }
$r.result.targetInfos | Where-Object { $_.type -eq 'page' -and ($_.url -match 'oemdrivers|drv\.oemdrivers|chrome://downloads') } | ForEach-Object { "PAGE: $($_.targetId) | $($_.url) | $($_.title)" }
"pages total: " + (($r.result.targetInfos | Where-Object type -eq 'page').Count)
$ws.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, 'done', $cts).Wait(3000) | Out-Null
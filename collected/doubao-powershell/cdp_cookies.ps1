$ErrorActionPreference = 'Stop'
$uuid = '<BROWSER_UUID>'
$wsUri = "ws://127.0.0.1:9222/devtools/browser/$uuid"
$ws = [System.Net.WebSockets.ClientWebSocket]::new()
$cts = [System.Threading.CancellationToken]::None
$ws.ConnectAsync([Uri]$wsUri, $cts).GetAwaiter().GetResult() | Out-Null
$buf = [byte[]]::new(4194304)
function Send-Cdp($obj) { $json = $obj | ConvertTo-Json -Compress -Depth 12; $bytes = [Text.Encoding]::UTF8.GetBytes($json); $ws.SendAsync([ArraySegment[byte]]::new($bytes), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $cts).GetAwaiter().GetResult() | Out-Null }
function Recv-Msg($timeoutMs = 30000) { $tcs = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts); if (-not $tcs.Wait($timeoutMs)) { return $null }; $res = $tcs.Result; $ms = [IO.MemoryStream]::new(); $ms.Write($buf, 0, $res.Count); while (-not $res.EndOfMessage) { $t = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts); $t.Wait() | Out-Null; $res = $t.Result; $ms.Write($buf, 0, $res.Count) }; return [Text.Encoding]::UTF8.GetString($ms.ToArray()) }
Send-Cdp @{ id = 1; method = 'Storage.getCookies'; params = @{} }
$r = $null
while ($true) { $m = Recv-Msg 30000; if ($null -eq $m) { break }; $o = $m | ConvertFrom-Json -Depth 20; if ($o.id -eq 1) { $r = $o; break } }
if ($r.error) { "ERROR: $($r.error.message)"; exit 1 }
$c = $r.result.cookies | Where-Object { $_.domain -match 'oemdrivers' }
$c | ForEach-Object { "$($_.name) | $($_.domain) | $($_.path) | len=$($_.value.Length) | secure=$($_.secure) | httpOnly=$($_.httpOnly)" }
$header = ($c | ForEach-Object { "$($_.name)=$($_.value)" }) -join '; '
$outDir = '<AGENT_WORKSPACE>\.sessions\<session>\agents\<agent>\drv'
[IO.File]::WriteAllText((Join-Path $outDir 'oem_cookie.txt'), $header, [Text.UTF8Encoding]::new($false))
"cookie header len: $($header.Length)"
$ws.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, 'done', $cts).Wait(3000) | Out-Null
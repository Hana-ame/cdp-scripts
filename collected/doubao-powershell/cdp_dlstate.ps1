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
  $script:nextId++
  $id = $script:nextId
  $msg = @{ id = $id; method = $method; params = $params }
  if ($sess) { $msg.sessionId = $sess }
  Send-Cdp $msg
  $deadline = (Get-Date).AddMilliseconds($timeoutMs)
  while ((Get-Date) -lt $deadline) {
    $m = Recv-Msg 10000
    if ($null -eq $m) { continue }
    $o = $m | ConvertFrom-Json -Depth 20
    if ($o.id -eq $id) { return $o }
  }
  throw "timeout waiting $method"
}
$t = Call 'Target.createTarget' @{ url = 'edge://downloads/' }
$tid = $t.result.targetId
Start-Sleep 3
$a = Call 'Target.attachToTarget' @{ targetId = $tid; flatten = $true }
$sid = $a.result.sessionId
Start-Sleep 2
$r0 = Call 'Runtime.evaluate' @{ expression = 'location.href + " | len=" + document.body.innerHTML.length'; returnByValue = $true } 30000 $sid
"LOC: " + $r0.result.result.value
$expr = @'
(() => {
  try {
    const m = document.querySelector('downloads-manager');
    if (!m) return JSON.stringify({err:'no manager', body: document.body.innerText.slice(0,300)});
    const sr = m.shadowRoot;
    const list = sr.querySelector('downloads-list') || sr.querySelector('#downloadsList');
    if (!list) return JSON.stringify({err:'no list', html: sr.innerHTML.slice(0,600)});
    const items = list.items || (list.shadowRoot && list.shadowRoot.querySelector('#downloadsList')) ? (list.items || []) : [];
    return JSON.stringify({n: items.length, items: items.map(x => ({name: x.fileName, state: x.state, pct: x.percent, keys: Object.keys(x).join(','), data: (()=>{ try { const d = x.data || (x.shadowRoot && x.shadowRoot.querySelector('#content')); return ''; } catch(e){ return ''; } })(), got: x.bytesReceived, total: x.totalBytes })), text: (sr.innerText||'').slice(0,800)});
  } catch(e) { return JSON.stringify({err: String(e)}); }
})()
'@
$r = Call 'Runtime.evaluate' @{ expression = $expr; returnByValue = $true } 30000 $sid 
$raw = $r | ConvertTo-Json -Compress -Depth 8
"EVALRAW: " + $raw.Substring(0, [Math]::Min(1500, $raw.Length))
Call 'Target.closeTarget' @{ targetId = $tid } | Out-Null
$ws.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, 'done', $cts).Wait(3000) | Out-Null
$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:9222'
$dir = 'C:\Users\<user>\DoubaoWork\chats\2026-12-16\new-chat-1'
function Js([string]$expr, [int]$timeout = 30) {
    $u = "$base/js?expr=" + [uri]::EscapeDataString($expr)
    $r = Invoke-RestMethod $u -TimeoutSec $timeout
    if (-not $r.ok) { throw "js not ok: $($r | ConvertTo-Json -Compress)" }
    return $r.value
}
function Ensure-Bili {
    $t = Invoke-RestMethod "$base/targets" -TimeoutSec 15
    $target = $t.targets | Where-Object { $_.url -match '^https://(www|space)\.bilibili\.com/' } | Select-Object -First 1
    if (-not $target) { throw 'no bilibili target available' }
    Invoke-RestMethod "$base/use?target=$($target.id)" -TimeoutSec 15 | Out-Null
    $hostName = Js 'location.hostname' 10
    if ($hostName -notmatch 'bilibili') { throw "attached target not bilibili: $hostName" }
    return $target.id
}

$tab = '46,47,18,2,53,8,23,32,15,50,10,31,58,3,45,35,27,43,5,49,33,9,42,19,29,28,14,39,12,38,41,13,37,48,7,16,24,55,40,61,26,17,0,1,60,51,30,4,22,25,54,21,56,59,6,63,57,62,11,36,20,34,44,52' -split ',' | ForEach-Object { [int]$_ }
$raw = ('7cd08494' + '1338484a' + 'ae1ad942' + '5b84077c') + ('4932caff' + '0ff746ea' + 'b6f01bf0' + '8b70ac45')
$mk = (-join ($tab | ForEach-Object { $raw[$_] })).Substring(0, 32)

function Sign-Url([string]$aid, [string]$bvid, [string]$cid) {
    $wts = [string][DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    $p = [ordered]@{ aid = $aid; bvid = $bvid; cid = $cid; platform = 'web'; wts = $wts }
    $keys = $p.Keys | Sort-Object
    $q = ($keys | ForEach-Object { "$_=$($p[$_])" }) -join '&'
    $md5 = [System.Security.Cryptography.MD5]::Create()
    $hash = ($md5.ComputeHash([Text.Encoding]::UTF8.GetBytes($q + $mk)) | ForEach-Object { $_.ToString('x2') }) -join ''
    return "https://api.bilibili.com/x/player/wbi/v2?$q&w_rid=$hash"
}

$vids = Get-Content -Raw -LiteralPath "$dir\videos_enriched.json" | ConvertFrom-Json
$vmap = @{}
foreach ($v in $vids) { $vmap[$v.bvid] = $v }
$items = @()
foreach ($v in $vids) {
    foreach ($pg in $v.pages) {
        $items += @{ bvid = $v.bvid; aid = [string]$v.aid; page = [int]$pg.page; cid = [string]$pg.cid; part = [string]$pg.part; url = (Sign-Url ([string]$v.aid) $v.bvid ([string]$pg.cid)) }
    }
}
Write-Host "total pages=$($items.Count)"

$outFile = "$dir\data\subtitle_index_wbi.json"
$results = @()
if (Test-Path $outFile) {
    $prev = Get-Content -Raw -LiteralPath $outFile | ConvertFrom-Json
    foreach ($r in $prev) { $results += $r }
}
$doneKeys = @{}
foreach ($r in $results) { $doneKeys["$($r.bvid)|$($r.page)"] = $true }
$todo = @($items | Where-Object { -not $doneKeys.ContainsKey("$($_.bvid)|$($_.page)") })
Write-Host "already=$($results.Count) todo=$($todo.Count)"

$batchSize = 12
for ($off = 0; $off -lt $todo.Count; $off += $batchSize) {
    $batch = @($todo[$off..([Math]::Min($off + $batchSize - 1, $todo.Count - 1))])
    # keep expr URL short: build compact JSON manually
    $batchJson = '[' + (($batch | ForEach-Object { '{"bvid":"' + $_.bvid + '","aid":"' + $_.aid + '","page":' + $_.page + ',"cid":"' + $_.cid + '","part":' + (ConvertTo-Json $_.part -Compress) + ',"url":"' + $_.url + '"}' }) -join ',') + ']'
    Ensure-Bili | Out-Null
    $startJs = @'
(()=>{
 if(window.__subJob && !window.__subJob.done) return 'busy';
 const items=__ITEMS__;
 window.__subJob={done:false,total:items.length,results:[],startedAt:Date.now()};
 (async()=>{
  for(const it of items){
   const ctl=new AbortController(); const tm=setTimeout(()=>ctl.abort(),9000);
   try{
    const r=await fetch(it.url,{credentials:'include',signal:ctl.signal});
    const j=await r.json();
    window.__subJob.results.push({bvid:it.bvid,page:it.page,cid:it.cid,part:it.part,code:j.code,msg:j.message,subs:(j.data&&j.data.subtitle&&j.data.subtitle.subtitles||[]).map(s=>({lan:s.lan,lan_doc:s.lan_doc,url:s.subtitle_url,type:s.type,ai_status:s.ai_status}))});
   }catch(e){ window.__subJob.results.push({bvid:it.bvid,page:it.page,cid:it.cid,part:it.part,code:'ERR',msg:String(e)}); }
   clearTimeout(tm);
   await new Promise(r=>setTimeout(r,180));
  }
  window.__subJob.done=true;
 })();
 return 'started '+items.length;
})()
'@.Replace('__ITEMS__', $batchJson)
    $start = Js $startJs 20
    if ($start -eq 'busy') {
        Write-Host "job busy, waiting..."
        for ($w = 0; $w -lt 60; $w++) { Start-Sleep -Seconds 2; if ((Js "window.__subJob.done" 10)) { break } }
        $start = Js $startJs 20
    }
    $waited = 0
    $s = $null
    while ($waited -lt 120) {
        Start-Sleep -Seconds 1
        $waited += 1
        $st = Js "window.__subJob?JSON.stringify({d:window.__subJob.done,c:window.__subJob.results.length,t:window.__subJob.total}):'none'" 15
        $s = $st | ConvertFrom-Json
        if ($s.d -eq $true) { break }
    }
    $count = [int]$s.c
    for ($i = 0; $i -lt $count; $i += 40) {
        $part = Js "JSON.stringify(window.__subJob.results.slice($i,$([Math]::Min($i+40,$count))))" 30 | ConvertFrom-Json
        foreach ($r in $part) { $results += $r }
    }
    $results | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $outFile -Encoding UTF8
    Write-Host "batch $off..$($off+$batch.Count-1): $($s.c)/$($s.t) done=$($s.d) in ${waited}s"
    Start-Sleep -Milliseconds 350
}
Write-Host "DONE total=$($results.Count)"
$ok = @($results | Where-Object { $_.subs -and ($_.subs | Where-Object { $_.url }) })
Write-Host "with_nonempty_url=$($ok.Count)"
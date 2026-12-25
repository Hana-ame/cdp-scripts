$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:9222'
$dir = 'C:\Users\<user>\DoubaoWork\chats\2026-12-16\new-chat-1'
function Js([string]$expr, [int]$timeout = 30) {
    $u = "$base/js?expr=" + [uri]::EscapeDataString($expr)
    $r = Invoke-RestMethod $u -TimeoutSec $timeout
    if (-not $r.ok) { throw "js not ok: $($r | ConvertTo-Json -Compress)" }
    return $r.value
}

$vids = Get-Content -Raw -LiteralPath "$dir\videos_enriched.json" | ConvertFrom-Json
$items = @()
foreach ($v in $vids) {
    foreach ($pg in $v.pages) {
        $items += @{ bvid = $v.bvid; page = [int]$pg.page; cid = [string]$pg.cid; part = [string]$pg.part }
    }
}
Write-Host "total pages=$($items.Count)"

$outFile = "$dir\data\subtitle_index.json"
$results = @()
if (Test-Path $outFile) {
    $prev = Get-Content -Raw -LiteralPath $outFile | ConvertFrom-Json
    foreach ($r in $prev) { $results += $r }
}
$doneKeys = @{}
foreach ($r in $results) { $doneKeys["$($r.bvid)|$($r.page)"] = $true }
$todo = @($items | Where-Object { -not $doneKeys.ContainsKey("$($_.bvid)|$($_.page)") })
Write-Host "already=$($results.Count) todo=$($todo.Count)"

$batchSize = 30
for ($off = 0; $off -lt $todo.Count; $off += $batchSize) {
    $batch = $todo[$off..([Math]::Min($off + $batchSize - 1, $todo.Count - 1))]
    $batchJson = $batch | ConvertTo-Json -Compress
    $startJs = @'
(()=>{
 if(window.__subJob && !window.__subJob.done) return 'busy';
 const items=__ITEMS__;
 window.__subJob={done:false,total:items.length,results:[],startedAt:Date.now()};
 (async()=>{
  for(const it of items){
   const ctl=new AbortController(); const tm=setTimeout(()=>ctl.abort(),9000);
   try{
    const r=await fetch('https://api.bilibili.com/x/player/v2?bvid='+it.bvid+'&cid='+it.cid,{credentials:'include',signal:ctl.signal});
    const j=await r.json();
    window.__subJob.results.push({bvid:it.bvid,page:it.page,cid:it.cid,part:it.part,code:j.code,msg:j.message,subs:(j.data&&j.data.subtitle&&j.data.subtitle.subtitles||[]).map(s=>({lan:s.lan,lan_doc:s.lan_doc,url:s.subtitle_url,type:s.type}))});
   }catch(e){ window.__subJob.results.push({bvid:it.bvid,page:it.page,cid:it.cid,part:it.part,code:'ERR',msg:String(e)}); }
   clearTimeout(tm);
   await new Promise(r=>setTimeout(r,200));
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
    while ($waited -lt 150) {
        Start-Sleep -Seconds 2
        $waited += 2
        $st = Js "window.__subJob?JSON.stringify({d:window.__subJob.done,c:window.__subJob.results.length,t:window.__subJob.total}):'none'" 15
        $s = $st | ConvertFrom-Json
        if ($s.d -eq $true) { break }
    }
    Write-Host "batch $off..$($off+$batch.Count-1): $($s.c)/$($s.t) done=$($s.d) in ${waited}s"
    # retrieve results in slices
    $count = [int]$s.c
    for ($i = 0; $i -lt $count; $i += 60) {
        $part = Js "JSON.stringify(window.__subJob.results.slice($i,$([Math]::Min($i+60,$count))))" 30 | ConvertFrom-Json
        foreach ($r in $part) { $results += $r }
    }
    $results | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $outFile -Encoding UTF8
    # small pause between batches
    if ($s.d -ne $true) { Start-Sleep -Seconds 5 }
    Start-Sleep -Milliseconds 500
}
Write-Host "DONE total=$($results.Count)"
$ok = @($results | Where-Object { $_.subs.Count -gt 0 })
Write-Host "with_subs=$($ok.Count)"
import { spawn } from 'node:child_process';
import readline from 'node:readline';
const repo = '/home/<user>/atlas-latest/atlas-hybrid-canvas';
const room = 'atlas-e2e-fix-20261225';
async function makeClient(envExtra = {}) {
  const child = spawn(process.execPath, ['dist-server/mcp-server.mjs'], { cwd: repo, env: { ...process.env, ATLAS_BASE_URL: 'http://127.0.0.1:8787', ATLAS_DEFAULT_ROOM: room, ...envExtra }, stdio: ['pipe','pipe','pipe'] });
  const rl = readline.createInterface({ input: child.stdout });
  let seq=0; const pending=new Map();
  rl.on('line', l => { const m=JSON.parse(l); if(m.id && pending.has(m.id)){ pending.get(m.id)(m); pending.delete(m.id);} });
  const rpc=(method,params={})=>new Promise((res,rej)=>{ const id=++seq; pending.set(id,res); child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n'); setTimeout(()=>{if(pending.has(id)){pending.delete(id);rej(new Error('timeout '+method));}},20000); });
  const call=async(name,args={})=>{ const r=await rpc('tools/call',{name,arguments:args}); const t=r.result?.content?.[0]?.text||''; let p; try{p=JSON.parse(t);}catch{p=t;} return {isError:!!r.result?.isError, parsed:p, error:r.error}; };
  await rpc('initialize');
  return { child, rpc, call };
}
const out = {};
const c = await makeClient();
try {
  const s0 = await c.call('atlas_inspect_room', { room });
  const rev0 = s0.parsed.revision;
  const n0 = s0.parsed.summary.nodeCount;
  const hist = await (await fetch(`http://127.0.0.1:8787/api/rooms/${room}/history`)).json();
  const preHistoryVer = hist.entries?.[0]?.version;
  out.initial = { revision: rev0, nodeCount: n0, latestHistoryVersion: preHistoryVer };

  const badBatch = await c.call('atlas_apply_ops', { room, expectedRevision: rev0, ops: [
    { op: 'create_widget', id: 'mcp-atomic-a', title: 'Should Rollback' },
    { op: 'delete_widget', id: 'no-such-widget-xyz' },
  ]});
  const s1 = await c.call('atlas_inspect_room', { room });
  out.atomicBatch = { isError: badBatch.isError, ok: badBatch.parsed?.ok, error: badBatch.parsed?.error, failedIndex: badBatch.parsed?.failedIndex, revisionAfter: s1.parsed?.revision, nodeCountAfter: s1.parsed?.summary?.nodeCount, createdAtomicallyLeaked: (s1.parsed?.summary?.nodes||[]).some(n=>n.id==='mcp-atomic-a') };

  const tplApply = await c.call('atlas_apply_ops', { room, expectedRevision: s1.parsed?.revision, summary: 'MCP create_from_template', ops: [{ op: 'create_from_template', templateId: 'tpl-blank-widget', id: 'mcp-tpl-widget', title: 'MCP Template Widget' }] });
  const s2 = await c.call('atlas_inspect_room', { room });
  out.createFromTemplate = { isError: tplApply.isError, ok: tplApply.parsed?.ok, revision: tplApply.parsed?.revision, historyVersion: tplApply.parsed?.historyVersion, nodeCountAfter: s2.parsed?.summary?.nodeCount, widgetPresent: (s2.parsed?.summary?.nodes||[]).some(n=>n.id==='mcp-tpl-widget'), error: tplApply.parsed?.error };

  const latestVerBeforeRollback = (await (await fetch(`http://127.0.0.1:8787/api/rooms/${room}/history`)).json()).entries?.[0]?.version;
  const rb = await c.call('atlas_rollback_room', { room, version: preHistoryVer });
  const s3 = await c.call('atlas_inspect_room', { room });
  out.rollbackAfterTemplate = { isError: rb.isError, ok: rb.parsed?.ok, revision: rb.parsed?.revision, nodeCountAfter: s3.parsed?.summary?.nodeCount, widgetPresent: (s3.parsed?.summary?.nodes||[]).some(n=>n.id==='mcp-tpl-widget'), historiesBeforeRollback: latestVerBeforeRollback };
} finally { c.child.kill(); }

const bad = await makeClient({ ATLAS_BASE_URL: 'http://127.0.0.1:65530' });
try {
  const r = await bad.call('atlas_list_rooms', {});
  const ping = await bad.rpc('ping', {});
  out.unreachableBackend = { isError: r.isError, parsed: r.parsed, pingAlive: !!ping.result };
} finally { bad.child.kill(); }
console.log(JSON.stringify(out, null, 2));
setTimeout(()=>process.exit(0),200);
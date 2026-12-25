import { spawn } from 'node:child_process';
import readline from 'node:readline';
const repo = '/home/<user>/atlas-latest/atlas-hybrid-canvas';
const room = 'atlas-e2e-fix-20261225';
const child = spawn(process.execPath, ['dist-server/mcp-server.mjs'], {
  cwd: repo,
  env: { ...process.env, ATLAS_BASE_URL: 'http://127.0.0.1:8787', ATLAS_DEFAULT_ROOM: room },
  stdio: ['pipe', 'pipe', 'pipe'],
});
let stderr = ''; child.stderr.on('data', d => { stderr += d; });
const rl = readline.createInterface({ input: child.stdout });
let seq = 0; const pending = new Map(); const unsolicited = [];
rl.on('line', l => {
  const m = JSON.parse(l);
  if (m.id !== undefined && m.id !== null && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); clearTimeout(p.t); p.resolve(m); }
  else unsolicited.push(m);
});
const rpc = (method, params = {}, timeout = 20000) => new Promise((resolve, reject) => {
  const id = ++seq;
  const t = setTimeout(() => { pending.delete(id); reject(new Error('timeout ' + method)); }, timeout);
  pending.set(id, { resolve, t });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
});
const call = async (name, args = {}) => {
  const r = await rpc('tools/call', { name, arguments: args });
  let parsed; const txt = r.result?.content?.[0]?.text || '';
  try { parsed = JSON.parse(txt); } catch { parsed = txt; }
  return { isError: !!r.result?.isError, parsed, error: r.error };
};
const out = {}; const failures = [];
const check = (name, ok, detail) => { out[name] = { ok: !!ok, ...(detail !== undefined ? { detail } : {}) }; if (!ok) failures.push(name); };
try {
  const init = await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'e2e', version: '1' } });
  check('initialize', init.result?.serverInfo?.version === '0.161.0' && init.result?.protocolVersion === '2024-11-05', { serverInfo: init.result?.serverInfo, protocolVersion: init.result?.protocolVersion, instructionsHead: init.result?.instructions?.slice(0, 120), claims37: init.result?.instructions?.includes('37 套'), claims11: init.result?.instructions?.includes('11 套') });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const list = await rpc('tools/list', {});
  check('tools/list', list.result?.tools?.length === 6, { names: list.result?.tools?.map(t => t.name) });
  const rooms = await call('atlas_list_rooms');
  check('list_rooms', rooms.isError === false && rooms.parsed?.ok === true && rooms.parsed.persisted.includes(room), { active: rooms.parsed?.active, persistedCount: rooms.parsed?.persisted?.length });
  const tpl = await call('atlas_list_templates');
  check('list_templates 11', tpl.isError === false && tpl.parsed?.templates?.length === 11, { count: tpl.parsed?.templates?.length });
  const s0 = await call('atlas_inspect_room', { room });
  const rev0 = s0.parsed?.revision; const n0 = s0.parsed?.summary?.nodeCount;
  check('inspect_room', s0.isError === false && s0.parsed?.ok === true, { revision: rev0, nodeCount: n0 });
  const h0 = await call('atlas_get_history', { room });
  const e0 = h0.parsed?.entries || [];
  const preVer = e0[0]?.version;
  check('get_history returns entries', h0.isError === false && h0.parsed?.ok === true && h0.parsed?.room === room && e0.length > 0, { room: h0.parsed?.room, count: e0.length, latest: preVer, latestAction: e0[0]?.action });
  const hNode0 = await call('atlas_get_history', { room, nodeId: 'mcp-e2e-widget' });
  check('get_history nodeId filter', hNode0.isError === false && (hNode0.parsed?.entries || []).length > 0 && (hNode0.parsed?.entries || []).every(e => e.version === 36 || e.version === 35), { versions: (hNode0.parsed?.entries || []).map(e => e.version), room: hNode0.parsed?.room });

  const ops = [{ op: 'create_widget', id: 'mcp-fixed-widget', title: 'MCP 修复复测控件', body: 'post-fix smoke' }];
  const apply = await call('atlas_apply_ops', { room, expectedRevision: rev0, summary: 'MCP post-fix smoke', ops });
  const newRev = apply.parsed?.revision;
  check('apply_ops create', apply.isError === false && apply.parsed?.ok === true && newRev === rev0 + 1, { revision: newRev, historyVersion: apply.parsed?.historyVersion });
  const h1 = await call('atlas_get_history', { room });
  const e1 = h1.parsed?.entries || [];
  check('get_history sees new agent version', h1.isError === false && h1.parsed?.room === room && e1[0]?.version === apply.parsed?.historyVersion && e1[0]?.action === 'agent' && e1[0]?.actor === 'mcp-agent', { top: e1[0], versionsHead: e1.slice(0, 3).map(e => e.version) });
  const h1n = await call('atlas_get_history', { room, nodeId: 'mcp-fixed-widget' });
  check('get_history nodeId sees new widget', h1n.isError === false && (h1n.parsed?.entries || []).some(e => e.version === apply.parsed?.historyVersion), { versions: (h1n.parsed?.entries || []).map(e => e.version) });

  const rb = await call('atlas_rollback_room', { room, version: preVer });
  const s1 = await call('atlas_inspect_room', { room });
  check('rollback_room after get_history', rb.isError === false && rb.parsed?.ok === true && s1.parsed?.summary?.nodeCount === n0 && !(s1.parsed?.summary?.nodes || []).some(n => n.id === 'mcp-fixed-widget'), { targetVersion: preVer, rollbackRevision: rb.parsed?.revision, nodeCountAfter: s1.parsed?.summary?.nodeCount, widgetPresent: (s1.parsed?.summary?.nodes || []).some(n => n.id === 'mcp-fixed-widget') });
  out.unsolicited = unsolicited.length; out.stderr = stderr.trim().slice(0, 500); out.failures = failures;
} catch (e) {
  failures.push('EXCEPTION ' + (e.stack || e)); out.failures = failures; out.stderr = stderr.trim().slice(0, 500);
}
console.log(JSON.stringify(out, null, 2));
child.kill(); setTimeout(() => process.exit(0), 200);
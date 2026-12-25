import { spawn } from 'node:child_process';
import readline from 'node:readline';
import path from 'node:path';

const repo = '/home/<user>/atlas-latest/atlas-hybrid-canvas';
const room = 'atlas-e2e-fix-20261225';
const child = spawn(process.execPath, ['dist-server/mcp-server.mjs'], {
  cwd: repo,
  env: {
    ...process.env,
    ATLAS_BASE_URL: 'http://127.0.0.1:8787',
    ATLAS_DEFAULT_ROOM: room,
  },
  stdio: ['pipe', 'pipe', 'pipe'],
});
let stderr = '';
child.stderr.on('data', (d) => { stderr += d.toString(); });
const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
let seq = 0;
const pending = new Map();
const notifications = [];
const unsolicited = [];
rl.on('line', (line) => {
  let msg;
  try { msg = JSON.parse(line); } catch { unsolicited.push({ parseError: line }); return; }
  if (msg.id !== undefined && msg.id !== null && pending.has(msg.id)) {
    const p = pending.get(msg.id);
    pending.delete(msg.id);
    clearTimeout(p.timer);
    p.resolve(msg);
  } else {
    unsolicited.push(msg);
  }
});
function rpc(method, params, timeoutMs = 20000, rawLine = null) {
  return new Promise((resolve, reject) => {
    const id = rawLine ? null : ++seq;
    if (!rawLine) {
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`timeout: ${method}`)); }, timeoutMs);
      pending.set(id, { resolve, timer });
    }
    child.stdin.write((rawLine ?? JSON.stringify({ jsonrpc: '2.0', id, method, params })) + '\n');
  });
}
function rawRpc(id, method, params, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`timeout: ${method}`)); }, timeoutMs);
    pending.set(id, { resolve, timer });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function parseTool(resp) {
  const res = resp.result;
  if (!res) return resp;
  let parsed = null;
  try { parsed = JSON.parse(res.content?.[0]?.text || ''); } catch { parsed = res.content?.[0]?.text; }
  return { isError: !!res.isError, parsed };
}
const out = { checks: [], errors: [] };
function check(name, ok, detail) {
  out.checks.push({ name, ok: !!ok, ...(detail !== undefined ? { detail } : {}) });
  if (!ok) out.errors.push(name);
}
try {
  // 1 initialize
  const t0 = Date.now();
  const init = await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'doubao-e2e', version: '1.0' } });
  check('initialize', init.result?.serverInfo?.name === 'atlas-hybrid-canvas-mcp' && init.result?.protocolVersion === '2024-11-05', { ms: Date.now() - t0, serverInfo: init.result?.serverInfo, protocolVersion: init.result?.protocolVersion, instructionsLen: init.result?.instructions?.length });

  // 2 notification no response
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  await sleep(250);
  check('notifications/initialized no response', notifications.length === 0 && unsolicited.length === 0, { unsolicitedCount: unsolicited.length });

  // 3 ping
  const ping = await rpc('ping', {});
  check('ping', ping.result && Object.keys(ping.result).length === 0, ping.result);

  // 4 tools/list
  const list = await rpc('tools/list', {});
  const tools = list.result?.tools || [];
  const names = tools.map((t) => t.name);
  check('tools/list 6 tools', names.length === 6 && ['atlas_list_rooms','atlas_list_templates','atlas_inspect_room','atlas_apply_ops','atlas_get_history','atlas_rollback_room'].every((n) => names.includes(n)), { count: tools.length, names, schemasPresent: tools.every((t) => t.inputSchema?.type === 'object') });

  // 5 list_rooms
  const tRooms = Date.now();
  const roomsResp = await rpc('tools/call', { name: 'atlas_list_rooms', arguments: {} });
  const rooms = parseTool(roomsResp);
  check('atlas_list_rooms hits real backend', rooms.isError === false && rooms.parsed?.ok === true && Array.isArray(rooms.parsed?.persisted) && rooms.parsed.persisted.includes(room), { ms: Date.now() - tRooms, active: rooms.parsed?.active, persisted: rooms.parsed?.persisted });

  // 6 list_templates
  const tplResp = await rpc('tools/call', { name: 'atlas_list_templates', arguments: {} });
  const tpl = parseTool(tplResp);
  const templates = tpl.parsed?.templates || [];
  check('atlas_list_templates', tpl.isError === false && tpl.parsed?.ok === true && templates.length > 0, { count: templates.length, first5: templates.slice(0, 5).map((t) => ({ id: t.id ?? t.templateId, name: t.name ?? t.title })), instructionsClaims37: String(init.result?.instructions || '').includes('37') });

  // 7 inspect_room (default room + full)
  const tInspect = Date.now();
  const insResp = await rpc('tools/call', { name: 'atlas_inspect_room', arguments: {} });
  const ins = parseTool(insResp);
  const rev0 = ins.parsed?.revision;
  const nodes0 = ins.parsed?.summary?.nodeCount;
  check('atlas_inspect_room default room', ins.isError === false && ins.parsed?.ok === true && ins.parsed?.room === room && Number.isFinite(rev0), { ms: Date.now() - tInspect, room: ins.parsed?.room, revision: rev0, nodeCount: nodes0, summaryKeys: Object.keys(ins.parsed?.summary || {}).slice(0, 20) });
  const insFullResp = await rpc('tools/call', { name: 'atlas_inspect_room', arguments: { room, full: true } });
  const insFull = parseTool(insFullResp);
  check('atlas_inspect_room full=1', insFull.isError === false && insFull.parsed?.blueprint && Object.keys(insFull.parsed.blueprint.nodes || {}).length === nodes0, { nodeKeys: Object.keys(insFull.parsed?.blueprint?.nodes || {}).length, hasEdges: Array.isArray(insFull.parsed?.blueprint?.edges) || typeof insFull.parsed?.blueprint?.edges === 'object' });

  // 8 get_history before
  const hist0Resp = await rpc('tools/call', { name: 'atlas_get_history', arguments: { room } });
  const hist0 = parseTool(hist0Resp);
  const entries0 = hist0.parsed?.entries || [];
  const latestVersion0 = entries0[entries0.length - 1]?.version ?? entries0[0]?.version;
  check('atlas_get_history', hist0.isError === false && hist0.parsed?.ok === true && Array.isArray(entries0), { count: entries0.length, latestVersion: latestVersion0, firstVersion: entries0[0]?.version });

  // 9 dryRun apply_ops
  const ops = [
    { op: 'create_widget', id: 'mcp-e2e-widget', title: 'MCP E2E 测试控件', body: 'created through stdio MCP', category: 'E2E' },
    { op: 'create_annotation', id: 'mcp-e2e-note', kind: 'text', text: 'MCP smoke note' },
  ];
  const dryResp = await rpc('tools/call', { name: 'atlas_apply_ops', arguments: { room, expectedRevision: rev0, dryRun: true, summary: 'MCP dry run', ops } });
  const dry = parseTool(dryResp);
  check('atlas_apply_ops dryRun', dry.isError === false && dry.parsed?.ok === true && dry.parsed?.dryRun === true && dry.parsed?.currentRevision === rev0 && dry.parsed?.summary?.nodeCount === nodes0 + 1, { dryRun: dry.parsed?.dryRun, currentRevision: dry.parsed?.currentRevision, nodeCount: dry.parsed?.summary?.nodeCount, hasGhostDiff: !!dry.parsed?.ghostDiff });
  const insAfterDry = parseTool(await rpc('tools/call', { name: 'atlas_inspect_room', arguments: { room } }));
  check('dryRun did not persist', insAfterDry.parsed?.revision === rev0 && insAfterDry.parsed?.summary?.nodeCount === nodes0, { revision: insAfterDry.parsed?.revision, nodeCount: insAfterDry.parsed?.summary?.nodeCount });

  // 10 real apply_ops
  const tOps = Date.now();
  const applyResp = await rpc('tools/call', { name: 'atlas_apply_ops', arguments: { room, expectedRevision: rev0, summary: 'MCP E2E create widget', ops } });
  const applied = parseTool(applyResp);
  const newRev = applied.parsed?.revision;
  check('atlas_apply_ops real create', applied.isError === false && applied.parsed?.ok === true && applied.parsed?.dryRun === false && newRev === rev0 + 1 && applied.parsed?.results?.length === 2, { ms: Date.now() - tOps, revision: newRev, historyVersion: applied.parsed?.historyVersion, results: applied.parsed?.results });
  const insAfter = parseTool(await rpc('tools/call', { name: 'atlas_inspect_room', arguments: { room } }));
  check('inspect_room after apply has new widget', insAfter.parsed?.revision === newRev && insAfter.parsed?.summary?.nodeCount === nodes0 + 1, { revision: insAfter.parsed?.revision, nodeCount: insAfter.parsed?.summary?.nodeCount });

  // 11 history filter by nodeId
  const histNode = parseTool(await rpc('tools/call', { name: 'atlas_get_history', arguments: { room, nodeId: 'mcp-e2e-widget' } }));
  check('atlas_get_history nodeId filter', histNode.isError === false && histNode.parsed?.ok === true && Array.isArray(histNode.parsed?.entries), { count: histNode.parsed?.entries?.length, versions: (histNode.parsed?.entries || []).map((e) => e.version) });

  // 12 expectedRevision conflict
  const conflict = parseTool(await rpc('tools/call', { name: 'atlas_apply_ops', arguments: { room, expectedRevision: rev0, ops: [{ op: 'delete_widget', id: 'mcp-e2e-widget' }] } }));
  check('atlas_apply_ops 409 conflict handled', conflict.isError === true && conflict.parsed?.ok === false && String(conflict.parsed?.error || '').includes('版本冲突') && conflict.parsed?.currentRevision === newRev, { parsed: conflict.parsed });

  // 13 rollback to pre-op version
  if (latestVersion0 !== undefined) {
    const rbResp = await rpc('tools/call', { name: 'atlas_rollback_room', arguments: { room, version: latestVersion0 } });
    const rb = parseTool(rbResp);
    const insRollback = parseTool(await rpc('tools/call', { name: 'atlas_inspect_room', arguments: { room } }));
    check('atlas_rollback_room restores pre-apply state', rb.isError === false && rb.parsed?.ok === true && insRollback.parsed?.summary?.nodeCount === nodes0 && !insRollback.parsed?.summary?.nodes?.some?.((n) => n.id === 'mcp-e2e-widget'), { targetVersion: latestVersion0, rollbackRevision: rb.parsed?.revision, nodeCountAfter: insRollback.parsed?.summary?.nodeCount, roomRevision: insRollback.parsed?.revision, widgetStillListed: (insRollback.parsed?.summary?.nodes || []).some((n) => n.id === 'mcp-e2e-widget') });
  } else { check('atlas_rollback_room test skipped', false, 'no history version before ops'); }

  // 14 invalid rollback version
  const rbBad = parseTool(await rpc('tools/call', { name: 'atlas_rollback_room', arguments: { room, version: 999999 } }));
  check('rollback invalid version returns MCP isError', rbBad.isError === true && rbBad.parsed?.ok === false, { parsed: rbBad.parsed });

  // 15 unknown tool / method / malformed JSON
  const unknownTool = await rpc('tools/call', { name: 'atlas_nope', arguments: {} });
  check('unknown tool returns -32601', unknownTool.error?.code === -32601, unknownTool.error);
  const unknownMethod = await rpc('bogus/method', {});
  check('unknown method returns -32601', unknownMethod.error?.code === -32601, unknownMethod.error);
  const malformed = await new Promise((resolve) => {
    const handler = (line) => {
      try { const m = JSON.parse(line); if (m.id === null && m.error?.code === -32700) { rl.off('line', handler); resolve(m); } } catch {}
    };
    rl.on('line', handler);
    child.stdin.write('{not valid json\n');
    setTimeout(() => resolve({ timeout: true }), 1000);
  });
  check('malformed JSON returns -32700', malformed.error?.code === -32700, malformed);

  // 16 server still alive after errors
  const ping2 = await rpc('ping', {});
  check('still alive after errors', ping2.result && Object.keys(ping2.result).length === 0, ping2.result);
} catch (e) {
  out.errors.push('EXCEPTION: ' + (e.stack || String(e)));
}
out.unsolicitedCount = unsolicited.length;
out.unsolicited = unsolicited.slice(0, 5);
out.stderr = stderr.trim().slice(0, 1000);
out.failed = out.checks.filter((c) => !c.ok);
console.log(JSON.stringify(out, null, 2));
child.kill('SIGTERM');
setTimeout(() => process.exit(0), 200);
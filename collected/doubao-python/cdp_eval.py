#!/usr/bin/env python3
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp_raw_ws import WS

# usage: cdp_eval.py <expr_file> <browser_ws_path> <target_id>
expr_file = sys.argv[1]
path = sys.argv[2]
target_id = sys.argv[3]
with open(expr_file, encoding="utf-8") as f:
    expr = f.read()
ws = WS(path)
sid = ws.call("Target.attachToTarget", {"targetId": target_id, "flatten": True})["sessionId"]
ws.call("Runtime.enable", session=sid)
r = ws.call("Runtime.evaluate", {"expression": expr, "returnByValue": True, "awaitPromise": True}, session=sid)
if "exceptionDetails" in r:
    print("EXC:", json.dumps(r["exceptionDetails"], ensure_ascii=False)[:2000])
res = r.get("result", {})
val = res.get("value")
if isinstance(val, str):
    print(val)
else:
    print(json.dumps(val if val is not None else res, ensure_ascii=False)[:20000])
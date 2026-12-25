#!/usr/bin/env python3
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp_raw_ws import WS

path = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("CDP_PATH")
if not path:
    raise SystemExit("usage: cdp_list_pages.py <browser_ws_path>")
ws = WS(path)
infos = ws.call("Target.getTargets")["targetInfos"]
for t in infos:
    if t.get("type") in ("page", "webview", "background_page"):
        print(json.dumps({
            "targetId": t.get("targetId"),
            "type": t.get("type"),
            "title": t.get("title"),
            "url": t.get("url"),
            "attached": t.get("attached"),
            "pid": t.get("pid"),
        }, ensure_ascii=False))
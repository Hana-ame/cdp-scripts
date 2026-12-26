# -*- coding: utf-8 -*-
"""Full CDP helper over the DevToolsActivePort browser websocket.
Usage:
  python cdp2.py targets
  python cdp2.py contexts <targetSubstr>
  python cdp2.py eval <targetSubstr> <jsfile> [contextId]
  python cdp2.py bring <targetSubstr>
  python cdp2.py shot <targetSubstr> <outfile>
  python cdp2.py raw <targetSubstr> <Method> [jsonParams]
"""
import base64, json, os, socket, struct, sys, time

SRC = r"<WORKSPACE>\cdp_ws.py"
src = open(SRC, encoding="utf-8").read()
start = src.index("class WS:")
end = src.index("ver = http_json")
ns = {"base64": base64, "os": os, "socket": socket, "struct": struct, "BASE": "http://127.0.0.1:9222"}
exec(src[start:end], ns)
WS = ns["WS"]

port_file = os.path.join(os.environ["LOCALAPPDATA"], "Microsoft", "Edge", "User Data", "DevToolsActivePort")
lines = [l.strip() for l in open(port_file, encoding="utf-8").read().splitlines() if l.strip()]
port, path = lines[0], lines[1]
ws = WS(f"ws://127.0.0.1:{port}{path}")
_id = 0
events = []


def _recv():
    return json.loads(ws.recv_text())


def send(method, params=None, session=None):
    global _id
    _id += 1
    msg = {"id": _id, "method": method, "params": params or {}}
    if session:
        msg["sessionId"] = session
    ws.send_text(json.dumps(msg))
    while True:
        m = _recv()
        if "id" in m and m["id"] == _id:
            if "error" in m:
                raise RuntimeError(f"{method} -> {m['error']}")
            return m.get("result", {})
        events.append(m)


def find_target(sub):
    infos = send("Target.getTargets")["targetInfos"]
    for t in infos:
        if t["type"] == "page" and (sub in (t.get("url") or "") or sub in (t.get("title") or "") or sub in t["targetId"]):
            return t
    raise SystemExit("target not found: " + sub)


def attach(tid):
    return send("Target.attachToTarget", {"targetId": tid, "flatten": True})["sessionId"]


def ev(session, expr, ctxid=None):
    params = {"expression": expr, "returnByValue": True, "awaitPromise": True, "userGesture": True}
    if ctxid:
        params["contextId"] = int(ctxid)
    r = send("Runtime.evaluate", params, session=session)
    if "exceptionDetails" in r:
        ed = r["exceptionDetails"]
        return {"exception": ed.get("text"), "desc": (ed.get("exception") or {}).get("description", "")[:800]}
    res = r.get("result", {})
    return {"type": res.get("type"), "value": res.get("value"), "desc": (res.get("description") or "")[:800]}


def main():
    cmd = sys.argv[1]
    if cmd == "targets":
        for t in send("Target.getTargets")["targetInfos"]:
            print(t["type"], "|", t["targetId"], "|", (t.get("title") or "")[:60], "|", (t.get("url") or "")[:120])
        return
    sub = sys.argv[2]
    t = find_target(sub)
    session = attach(t["targetId"])
    if cmd == "contexts":
        send("Runtime.enable", session=session)
        for _ in range(5):
            try:
                send("Runtime.evaluate", {"expression": "1", "returnByValue": True}, session=session)
            except Exception as e:
                print("pump err", e)
            time.sleep(0.15)
        seen = set()
        for m in events:
            if m.get("method") == "Runtime.executionContextCreated":
                c = m["params"]["context"]
                aux = c.get("auxData", {})
                key = c["id"]
                if key in seen:
                    continue
                seen.add(key)
                print(json.dumps({"id": c["id"], "origin": c.get("origin"), "name": c.get("name"),
                                  "frameId": aux.get("frameId"), "isDefault": aux.get("isDefault"),
                                  "type": aux.get("type")}, ensure_ascii=False))
        return
    if cmd == "eval":
        js = open(sys.argv[3], encoding="utf-8").read()
        ctx = sys.argv[4] if len(sys.argv) > 4 else None
        print(json.dumps(ev(session, js, ctx), ensure_ascii=False))
        return
    if cmd == "bring":
        print(json.dumps(send("Page.bringToFront", session=session)))
        return
    if cmd == "shot":
        out = sys.argv[3]
        r = send("Page.captureScreenshot", {"format": "png"}, session=session)
        open(out, "wb").write(base64.b64decode(r["data"]))
        print("saved", out, os.path.getsize(out))
        return
    if cmd == "raw":
        method = sys.argv[3]
        params = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
        session_param = params.pop("__session", None)
        print(json.dumps(send(method, params, session=session if session_param is None else session_param), ensure_ascii=False)[:4000])
        return


main()

# -*- coding: utf-8 -*-
"""Drive Edge via its direct DevTools endpoint (DevToolsActivePort), no daemon needed."""
import base64
import json
import os
import sys
import time

sys.path.insert(0, r"<WORKSPACE>")
import cdp


def connect():
    pf = os.path.join(os.environ["LOCALAPPDATA"], "Microsoft", "Edge", "User Data", "DevToolsActivePort")
    lines = [l.strip() for l in open(pf, encoding="utf-8").read().splitlines() if l.strip()]
    cdp.PORT = int(lines[0])
    cdp._path = lambda: "/" + lines[1].lstrip("/")
    return cdp.Browser()


def ev(b, tid, expr, await_promise=True):
    s = b.attach(tid)
    return b.eval(s, expr, await_promise)


def open_tab(b, url, background=False):
    return b.send("Target.createTarget", {"url": url, "background": background})["targetId"]


def close_tab(b, tid):
    return b.send("Target.closeTarget", {"targetId": tid})


if __name__ == "__main__":
    b = connect()
    cmd = sys.argv[1]
    if cmd == "targets":
        for t in b.targets():
            if t["type"] in ("page", "iframe"):
                print(t["type"], "|", t["targetId"], "|", (t.get("title") or "")[:70], "|", (t.get("url") or "")[:140])
    elif cmd == "eval":
        r = ev(b, sys.argv[2], sys.argv[3] if not sys.argv[3].startswith("@") else open(sys.argv[3][1:], encoding="utf-8").read())
        print(json.dumps(r, ensure_ascii=False))
    elif cmd == "nav":
        print(open_tab(b, sys.argv[2]))
    elif cmd == "close":
        print(close_tab(b, sys.argv[2]))
    b.close()

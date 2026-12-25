# -*- coding: utf-8 -*-
import io
t = io.open(r'C:\Users\<user>\DoubaoWork\chats\2026-12-23\new-chat\patch_cpp_v2.py', encoding='utf-8').read()
i = t.find('# P10')
j = t.find("rep('''", i) + 7
k = t.find("''', '''", j)
old = t[j:k]
s = io.open(r'C:\Users\<user>\DoubaoWork\chats\2026-12-17\new-chat-1\edge-cdp-daemon\cpp\cdp_daemon.cpp', encoding='utf-8').read()
a = s.find('            std::string orphan_sid;')
seg = s[a:a + len(old) + 50]
for n, (x, y) in enumerate(zip(old, seg)):
    if x != y:
        print('diff at', n)
        print('OLD:', repr(old[max(0, n - 80):n + 80]))
        print('SRC:', repr(seg[max(0, n - 80):n + 80]))
        break
else:
    print('prefix same up to', len(old))
    print('SRC next:', repr(seg[len(old):len(old) + 120]))
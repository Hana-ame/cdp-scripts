# -*- coding: utf-8 -*-
import io, sys

p = r'C:\Users\<user>\DoubaoWork\chats\2026-12-17\new-chat-1\edge-cdp-daemon\cpp\cdp_daemon.cpp'
s = io.open(p, encoding='utf-8', newline='').read()
orig = s

# ---------- 1. response branch: ownership + buffered attach event ----------
start_marker = 'if (!msg.get("error")) {\n                const Json* res = out.get("result");'
i = s.index(start_marker)
end_marker = '            conn->send_json(out);\n            return;\n        }'
j = s.index(end_marker, i) + len(end_marker)

new_resp = '''if (!msg.get("error")) {
                const Json* res = out.get("result");
                if (res && res->is_obj()) {
                    const Json* rsid = res->get("sessionId");
                    if (rsid && rsid->type == Json::STR && !rsid->s.empty()) {
                        std::lock_guard<std::mutex> lk(mu_);
                        add_owner_locked(rsid->s, conn);
                        auto pit = pending_attach_events_.find(rsid->s);
                        if (pit != pending_attach_events_.end()) {
                            if (conn->kind == "browser") {
                                send_buffered_attach_event = true;
                                buffered_attach_event = pit->second;
                            }
                            pending_attach_events_.erase(pit);
                        }
                    }
                }
            }
            conn->send_json(out);
            if (send_buffered_attach_event) conn->send_json(buffered_attach_event);
            return;
        }'''
# declare locals just before the 'if (!msg.get("error"))' (keep the 12 leading spaces already in s[:i])
s = s[:i] + 'bool send_buffered_attach_event = false;\n            Json buffered_attach_event;\n            ' + new_resp + s[j:]

# ---------- 2. event handling ----------
ev_start_marker = '        const Json* sv = msg.get("sessionId");\n        if (sv && sv->type == Json::STR) {'
i = s.index(ev_start_marker)
ev_end_marker = '        broadcast_browser(msg);\n    }\n};'
j = s.index(ev_end_marker, i) + len(ev_end_marker)

new_events = '''        const Json* sv = msg.get("sessionId");
        if (sv && sv->type == Json::STR && !sv->s.empty()) {
            std::string sid = sv->s;
            std::vector<std::shared_ptr<Client>> targets;
            {
                std::lock_guard<std::mutex> lk(mu_);
                auto it = session_owners_.find(sid);
                if (it != session_owners_.end()) {
                    for (auto& c : it->second) targets.push_back(c);
                }
                if (method == "Target.attachedToTarget") {
                    const Json* cv = params->get("sessionId");
                    if (cv && cv->type == Json::STR && !cv->s.empty()) {
                        for (auto& c : targets) add_owner_locked(cv->s, c);
                    }
                } else if (method == "Target.detachedFromTarget") {
                    const Json* cv = params->get("sessionId");
                    if (cv && cv->type == Json::STR && !cv->s.empty()) {
                        auto cit = session_owners_.find(cv->s);
                        if (cit != session_owners_.end()) {
                            for (auto& c : cit->second) c->owned.erase(cv->s);
                            session_owners_.erase(cit);
                        }
                    }
                }
            }
            if (!targets.empty()) {
                for (auto& c : targets) {
                    if (c->kind == "page" && sid == c->main_session) {
                        Json out = msg;
                        out.erase("sessionId");
                        c->send_json(out);
                    } else {
                        c->send_json(msg);
                    }
                }
            } else {
                broadcast_browser(msg);
            }
            return;
        }

        // Browser top-level event (no sessionId)
        bool is_attach_event = false;
        std::vector<std::shared_ptr<Client>> attach_targets;
        {
            std::lock_guard<std::mutex> lk(mu_);
            if (method == "Target.attachedToTarget") {
                is_attach_event = true;
                const Json* cv = params->get("sessionId");
                std::string csid = (cv && cv->type == Json::STR) ? cv->s : "";
                auto it = session_owners_.find(csid);
                if (!csid.empty() && it != session_owners_.end() && !it->second.empty()) {
                    // Explicit attach: belongs to the client whose attachToTarget produced it.
                    for (auto& c : it->second) attach_targets.push_back(c);
                } else if (!auto_attach_clients_.empty()) {
                    // Auto-attach: every client that enabled auto-attach gets the event.
                    for (auto& c : auto_attach_clients_) {
                        add_owner_locked(csid, c);
                        attach_targets.push_back(c);
                    }
                } else if (!csid.empty() && pending_attach_events_.size() < 128) {
                    // attachedToTarget arrived before the attachToTarget response; hold it
                    // until the response tells us who owns the session.
                    pending_attach_events_[csid] = msg;
                }
            } else if (method == "Target.detachedFromTarget") {
                const Json* cv = params->get("sessionId");
                if (cv && cv->type == Json::STR && !cv->s.empty()) {
                    auto cit = session_owners_.find(cv->s);
                    if (cit != session_owners_.end()) {
                        for (auto& c : cit->second) c->owned.erase(cv->s);
                        session_owners_.erase(cit);
                    }
                }
            }
        }
        if (is_attach_event) {
            for (auto& c : attach_targets) {
                if (c->kind == "browser") c->send_json(msg);
            }
            return;
        }
        broadcast_browser(msg);
    }
};'''
s = s[:i] + new_events + s[j:]

assert s != orig
io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('patched ok, len', len(orig), '->', len(s))
print('remaining old refs:', s.count('register_session_locked'), s.count('session_owner_'))
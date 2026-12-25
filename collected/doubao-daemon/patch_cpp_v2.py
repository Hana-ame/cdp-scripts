# -*- coding: utf-8 -*-
# Port of the v2 fixes (per-connection writer queue, multi-client session ownership,
# keep-alive, nodelay, conn cap, listen-before-connect) onto origin/master cpp/cdp_daemon.cpp
import io, sys

p = r'C:\Users\<user>\DoubaoWork\chats\2026-12-17\new-chat-1\edge-cdp-daemon\cpp\cdp_daemon.cpp'
s = io.open(p, encoding='utf-8', newline='').read()

def rep(old, new, cnt=1):
    global s
    n = s.count(old)
    if n != cnt:
        print('MISMATCH count=%d (expected %d):\n%s' % (n, cnt, old[:300]))
        sys.exit(1)
    s = s.replace(old, new)

def cut(start_anchor, end_anchor, new):
    global s
    i = s.find(start_anchor)
    j = s.find(end_anchor, i)
    if i < 0 or j < 0:
        print('CUT anchor missing: %r / %r' % (start_anchor[:80], end_anchor[:80]))
        sys.exit(1)
    s = s[:i] + new + s[j:]

# P1: include <deque>
rep('#include <ctime>\n#include <fstream>', '#include <ctime>\n#include <deque>\n#include <fstream>')

# P2: set_nodelay + calls
rep('''#ifdef _WIN32
    u_long on = nb ? 1 : 0;
    return ioctlsocket(s, FIONBIO, &on) == 0;
#else
    int flags = fcntl(s, F_GETFL, 0);
    if (flags < 0) return false;
    if (nb) flags |= O_NONBLOCK;
    else flags &= ~O_NONBLOCK;
    return fcntl(s, F_SETFL, flags) == 0;
#endif
}
''', '''#ifdef _WIN32
    u_long on = nb ? 1 : 0;
    return ioctlsocket(s, FIONBIO, &on) == 0;
#else
    int flags = fcntl(s, F_GETFL, 0);
    if (flags < 0) return false;
    if (nb) flags |= O_NONBLOCK;
    else flags &= ~O_NONBLOCK;
    return fcntl(s, F_SETFL, flags) == 0;
#endif
}

static void set_nodelay(sock_t s) {
    int one = 1;
    setsockopt(s, IPPROTO_TCP, TCP_NODELAY, (const char*)&one, sizeof(one));
}
''')

rep('''        if (timeout_ms < 0) {
            if (::connect(fd, ai->ai_addr, (int)ai->ai_addrlen) == 0) {
                s = fd;
                break;
            }
            SOCK_CLOSE(fd);
        } else {''', '''        if (timeout_ms < 0) {
            if (::connect(fd, ai->ai_addr, (int)ai->ai_addrlen) == 0) {
                set_nodelay(fd);
                s = fd;
                break;
            }
            SOCK_CLOSE(fd);
        } else {''')

rep('''            set_nonblocking(fd, false);
            s = fd;
            break;
        }
    }
    freeaddrinfo(res);
    if (s == INVALID_SOCK) throw std::runtime_error("connect failed");''', '''            set_nonblocking(fd, false);
            set_nodelay(fd);
            s = fd;
            break;
        }
    }
    freeaddrinfo(res);
    if (s == INVALID_SOCK) throw std::runtime_error("connect failed");''')

# P3: WsConn rewrite
cut('class WsConn {', 'struct Client {', '''static const size_t MAX_SEND_QUEUE = 64u * 1024u * 1024u;

// Per-connection downstream writer: every send only enqueues, a dedicated
// writer thread drains the queue, so one client that stops reading can never
// block the upstream reader thread or any other client. A client that exceeds
// MAX_SEND_QUEUE (64 MB) is dropped.
class WsConn {
public:
    explicit WsConn(sock_t s) : sock_(s) {
        writer_ = std::thread([this] { writer_loop(); });
    }
    ~WsConn() {
        shutdown_and_join();
        if (sock_ != INVALID_SOCK) {
            SOCK_CLOSE(sock_);
            sock_ = INVALID_SOCK;
        }
    }
    WsConn(const WsConn&) = delete;
    WsConn& operator=(const WsConn&) = delete;

    sock_t fd() const { return sock_; }

    void send_frame(int opcode, const std::string& payload) {
        if (!accepting_.load()) return;
        std::string frame = ws_encode_frame(opcode, payload, false);
        std::lock_guard<std::mutex> lk(qmu_);
        if (!accepting_.load() || stop_) return;
        if (queued_ + frame.size() > MAX_SEND_QUEUE) {
            // Slow/stalled client: drop it instead of buffering without bound.
            accepting_.store(false);
            closed_.store(true);
            stop_ = true;
            q_.clear();
            queued_ = 0;
            cv_.notify_all();
            drained_cv_.notify_all();
            if (sock_ != INVALID_SOCK) {
#ifdef _WIN32
                ::shutdown(sock_, SD_BOTH);
#else
                ::shutdown(sock_, SHUT_RDWR);
#endif
            }
            return;
        }
        queued_ += frame.size();
        q_.push_back(Item{std::move(frame), false});
        cv_.notify_one();
    }
    void send_text(const std::string& text) { send_frame(0x1, text); }
    void send_pong(const std::string& payload) { send_frame(0xA, payload); }
    void send_close(int code, const std::string& reason) {
        std::string payload;
        payload.push_back((char)((code >> 8) & 0xFF));
        payload.push_back((char)(code & 0xFF));
        payload.append(reason.substr(0, 120));
        std::string frame = ws_encode_frame(0x8, payload, false);
        std::lock_guard<std::mutex> lk(qmu_);
        if (!accepting_.load() || stop_) return;
        accepting_.store(false);
        queued_ += frame.size();
        q_.push_back(Item{std::move(frame), true});
        cv_.notify_one();
    }
    void shutdown_now() {
        std::lock_guard<std::mutex> lk(qmu_);
        accepting_.store(false);
        closed_.store(true);
        stop_ = true;
        q_.clear();
        queued_ = 0;
        cv_.notify_all();
        drained_cv_.notify_all();
        if (sock_ != INVALID_SOCK) {
#ifdef _WIN32
            ::shutdown(sock_, SD_BOTH);
#else
            ::shutdown(sock_, SHUT_RDWR);
#endif
        }
    }
    void shutdown_and_join() {
        {
            std::lock_guard<std::mutex> lk(qmu_);
            accepting_.store(false);
            closed_.store(true);
            stop_ = true;
            q_.clear();
            queued_ = 0;
            cv_.notify_all();
            drained_cv_.notify_all();
            if (sock_ != INVALID_SOCK) {
#ifdef _WIN32
                ::shutdown(sock_, SD_BOTH);
#else
                ::shutdown(sock_, SHUT_RDWR);
#endif
            }
        }
        if (writer_.joinable() && writer_.get_id() != std::this_thread::get_id()) writer_.join();
    }
    // Wait until everything enqueued so far has been written (or timeout).
    void drain(int timeout_ms) {
        std::unique_lock<std::mutex> lk(qmu_);
        drained_cv_.wait_for(lk, std::chrono::milliseconds(timeout_ms),
                             [&] { return (q_.empty() && !writer_busy_) || writer_done_; });
    }
    bool is_closed() const { return closed_.load(); }

private:
    struct Item {
        std::string data;
        bool terminal = false;
    };

    sock_t sock_;
    std::thread writer_;
    std::mutex qmu_;
    std::condition_variable cv_;
    std::condition_variable drained_cv_;
    std::deque<Item> q_;
    size_t queued_ = 0;
    bool stop_ = false;
    bool writer_busy_ = false;
    bool writer_done_ = false;
    std::atomic<bool> accepting_{true};
    std::atomic<bool> closed_{false};

    void writer_loop() {
        for (;;) {
            Item it;
            {
                std::unique_lock<std::mutex> lk(qmu_);
                cv_.wait(lk, [&] { return !q_.empty() || stop_; });
                if (!q_.empty()) {
                    it = std::move(q_.front());
                    q_.pop_front();
                    queued_ -= it.data.size();
                    writer_busy_ = true;
                } else {
                    writer_done_ = true;
                    drained_cv_.notify_all();
                    return;
                }
            }
            bool ok = socket_write_all(sock_, it.data);
            bool term = it.terminal;
            {
                std::lock_guard<std::mutex> lk(qmu_);
                writer_busy_ = false;
                if (!ok) {
                    closed_.store(true);
                    accepting_.store(false);
                    stop_ = true;
                    q_.clear();
                    queued_ = 0;
                } else if (term) {
                    closed_.store(true);
                    accepting_.store(false);
                    stop_ = true;
                }
                drained_cv_.notify_all();
            }
            if (!ok || term) {
                if (sock_ != INVALID_SOCK) {
#ifdef _WIN32
                    ::shutdown(sock_, SD_BOTH);
#else
                    ::shutdown(sock_, SHUT_RDWR);
#endif
                }
                std::lock_guard<std::mutex> lk(qmu_);
                writer_done_ = true;
                drained_cv_.notify_all();
                return;
            }
        }
    }
};

''')

# P4: add_client
rep('''    void add_client(const std::shared_ptr<Client>& conn, const std::string& main_session = "") {
        std::lock_guard<std::mutex> lk(mu_);
        clients_.insert(conn);
        if (conn->kind == "browser") browser_clients_.insert(conn);
        if (!main_session.empty()) register_session_locked(main_session, conn);
    }''', '''    void add_client(const std::shared_ptr<Client>& conn, const std::string& main_session = "") {
        std::lock_guard<std::mutex> lk(mu_);
        clients_.insert(conn);
        if (conn->kind == "browser") browser_clients_.insert(conn);
        if (!main_session.empty()) {
            // A page-level endpoint owns exactly the session created for it.
            reset_session_owner_locked(main_session, conn);
            pending_attach_events_.erase(main_session);
        }
    }''')

# P5: handle_client_text: ownership gate + setAutoAttach handling
rep('''        if (conn->kind == "browser" && !has_orig_sid && method == "Target.setAutoAttach") {
            const Json* pv = out.get("params");
            if (pv && pv->is_obj()) {
                const Json* av = pv->get("autoAttach");
                if (av && av->type == Json::BOOL) {
                    std::lock_guard<std::mutex> lk(mu_);
                    if (av->b) auto_attach_clients_.insert(conn);
                    else auto_attach_clients_.erase(conn);
                }
            }
        }''', '''        // A client may only issue commands against sessions it owns.
        if (has_orig_sid && orig_sv && orig_sv->type == Json::STR && !orig_sv->s.empty()) {
            bool owned = false;
            {
                std::lock_guard<std::mutex> lk(mu_);
                owned = conn->owned.count(orig_sv->s) > 0;
            }
            if (!owned) {
                Json ef = Json::obj();
                ef.set("remote", Json::str(conn->remote));
                ef.set("kind", Json::str(conn->kind));
                ef.set("method", Json::str(method));
                ef.set("reason", Json::str("session_not_owned"));
                audit_event("cdp_blocked", ef);
                if (has_id) {
                    Json resp = Json::obj();
                    resp.set("id", *idv);
                    Json err = Json::obj();
                    err.set("code", Json::num(-32000));
                    err.set("message", Json::str("No session with given id"));
                    resp.set("error", err);
                    resp.set("sessionId", *orig_sv);
                    conn->send_json(resp);
                }
                return;
            }
        }
        // Shared upstream auto-attach: multiple browser clients can subscribe at
        // once; the browser is only told to turn it off when the last one leaves.
        if (conn->kind == "browser" && !has_orig_sid && method == "Target.setAutoAttach") {
            const Json* pv = out.get("params");
            const Json* av = (pv && pv->is_obj()) ? pv->get("autoAttach") : nullptr;
            if (av && av->type == Json::BOOL) {
                bool fake_ok = false;
                {
                    std::lock_guard<std::mutex> lk(mu_);
                    if (av->b) {
                        auto_attach_clients_.insert(conn);
                        upstream_auto_attach_ = true;
                    } else {
                        auto_attach_clients_.erase(conn);
                        if (upstream_auto_attach_ && !auto_attach_clients_.empty()) {
                            fake_ok = true;  // other clients still subscribe; keep upstream enabled
                        } else {
                            upstream_auto_attach_ = false;
                        }
                    }
                }
                if (fake_ok) {
                    if (has_id) {
                        Json resp = Json::obj();
                        resp.set("id", *idv);
                        resp.set("result", Json::obj());
                        conn->send_json(resp);
                    }
                    return;
                }
            }
        }''')

# P6: cleanup_client
cut('    void cleanup_client(const std::shared_ptr<Client>& conn) {', '    [[noreturn]] void dead(const std::string& why) {', '''    void cleanup_client(const std::shared_ptr<Client>& conn) {
        if (conn->closed.exchange(true)) return;
        std::vector<std::string> owned;
        std::vector<std::string> contexts;
        bool disable_upstream_auto = false;
        {
            std::lock_guard<std::mutex> lk(mu_);
            clients_.erase(conn);
            browser_clients_.erase(conn);
            if (auto_attach_clients_.erase(conn) && auto_attach_clients_.empty() && upstream_auto_attach_) {
                upstream_auto_attach_ = false;
                disable_upstream_auto = true;
            }
            for (auto it = pending_.begin(); it != pending_.end();) {
                if (it->second->kind == Pending::CLIENT && it->second->conn == conn) {
                    if (it->second->method == "Target.createBrowserContext" ||
                        it->second->method == "Target.attachToTarget") {
                        // Response may still be in flight; keep the entry so we can clean up orphan context/session.
                        it->second->conn.reset();
                        ++it;
                    } else {
                        it = pending_.erase(it);
                    }
                } else {
                    ++it;
                }
            }
            for (auto it = session_owners_.begin(); it != session_owners_.end();) {
                if (it->second.erase(conn)) conn->owned.erase(it->first);
                if (it->second.empty()) {
                    owned.push_back(it->first);
                    it = session_owners_.erase(it);
                } else {
                    ++it;
                }
            }
            conn->owned.clear();
            for (const auto& cid : conn->contexts) contexts.push_back(cid);
            conn->contexts.clear();
        }
        conn->wsconn.shutdown_now();
        if (!closed_.load()) {
            for (const auto& sid : owned) {
                Json params = Json::obj();
                params.set("sessionId", Json::str(sid));
                send_fire("Target.detachFromTarget", std::move(params));
            }
            for (const auto& cid : contexts) {
                Json params = Json::obj();
                params.set("browserContextId", Json::str(cid));
                send_fire("Target.disposeBrowserContext", std::move(params));
            }
            if (disable_upstream_auto) {
                Json params = Json::obj();
                params.set("autoAttach", Json::boolean(false));
                params.set("flatten", Json::boolean(true));
                send_fire("Target.setAutoAttach", std::move(params));
            }
        }
        Json f = Json::obj();
        f.set("remote", Json::str(conn->remote));
        f.set("kind", Json::str(conn->kind));
        f.set("sessions_detached", Json::num((long long)owned.size()));
        f.set("contexts_disposed", Json::num((long long)contexts.size()));
        audit_event("ws_close", f);
    }

''')

# P7: dead()
rep('''                clients_.clear();
                browser_clients_.clear();
                auto_attach_clients_.clear();
                pending_.clear();
                session_owner_.clear();
            }
            for (auto& c : clients) {
                try { c->wsconn.send_close(1011, "upstream closed"); } catch (...) {}
            }
            try { ws_.close(); } catch (...) {}''', '''                clients_.clear();
                browser_clients_.clear();
                auto_attach_clients_.clear();
                pending_.clear();
                session_owners_.clear();
                pending_attach_events_.clear();
                upstream_auto_attach_ = false;
            }
            for (auto& c : clients) {
                try { c->wsconn.send_close(1011, "upstream closed"); } catch (...) {}
            }
            for (auto& c : clients) {
                try { c->wsconn.drain(300); } catch (...) {}
            }
            try { ws_.close(); } catch (...) {}''')

# P8: members + helpers
rep('''    std::set<std::shared_ptr<Client>, PtrLess> auto_attach_clients_;
    std::unordered_map<std::string, std::shared_ptr<Client>> session_owner_;
    std::atomic<bool> closed_{false};''', '''    std::set<std::shared_ptr<Client>, PtrLess> auto_attach_clients_;
    bool upstream_auto_attach_ = false;
    std::unordered_map<std::string, std::set<std::shared_ptr<Client>, PtrLess>> session_owners_;
    std::map<std::string, Json> pending_attach_events_;
    std::atomic<bool> closed_{false};''')

rep('''    void register_session_locked(const std::string& sid, const std::shared_ptr<Client>& conn) {
        if (sid.empty() || !conn) return;
        session_owner_[sid] = conn;
        conn->owned.insert(sid);
    }''', '''    void add_owner_locked(const std::string& sid, const std::shared_ptr<Client>& conn) {
        if (sid.empty() || !conn) return;
        session_owners_[sid].insert(conn);
        conn->owned.insert(sid);
    }

    void register_session_locked(const std::string& sid, const std::shared_ptr<Client>& conn) {
        add_owner_locked(sid, conn);
    }

    // Give a session to exactly one client (page-level endpoints).
    void reset_session_owner_locked(const std::string& sid, const std::shared_ptr<Client>& conn) {
        if (sid.empty() || !conn) return;
        auto it = session_owners_.find(sid);
        if (it != session_owners_.end()) {
            for (auto& o : it->second) {
                if (o && o != conn) o->owned.erase(sid);
            }
            it->second.clear();
        }
        session_owners_[sid].insert(conn);
        conn->owned.insert(sid);
    }

    void forget_session_locked(const std::string& sid) {
        auto it = session_owners_.find(sid);
        if (it == session_owners_.end()) return;
        for (auto& o : it->second) {
            if (o) o->owned.erase(sid);
        }
        session_owners_.erase(it);
    }''')

# P9: INVOKE branch
rep('''            if (p->kind == Pending::INVOKE) {
                {
                    std::lock_guard<std::mutex> lk(p->mu);
                    const Json* rv = msg.get("result");
                    p->result = (rv && rv->is_obj()) ? *rv : Json::obj();
                    const Json* ev = msg.get("error");
                    if (ev && ev->type != Json::NUL) {
                        p->has_error = true;
                        p->error = *ev;
                    }
                    p->done = true;
                }
                p->cv.notify_all();
                return;
            }''', '''            if (p->kind == Pending::INVOKE) {
                std::string inv_sid;
                {
                    std::lock_guard<std::mutex> lk(p->mu);
                    const Json* rv = msg.get("result");
                    p->result = (rv && rv->is_obj()) ? *rv : Json::obj();
                    const Json* ev = msg.get("error");
                    if (ev && ev->type != Json::NUL) {
                        p->has_error = true;
                        p->error = *ev;
                    } else if (p->result.is_obj()) {
                        const Json* rs = p->result.get("sessionId");
                        if (rs && rs->type == Json::STR) inv_sid = rs->s;
                    }
                    p->done = true;
                }
                if (!inv_sid.empty()) {
                    // Daemon-originated attach (page endpoint): drop any stashed
                    // top-level attachedToTarget for this session; the owner is
                    // registered by add_client() in handle_ws.
                    std::lock_guard<std::mutex> lk(mu_);
                    pending_attach_events_.erase(inv_sid);
                }
                p->cv.notify_all();
                return;
            }''')

# P10: id-branch response handling
rep('''            std::string orphan_sid;
            std::string orphan_cid;
            const Json* ev = msg.get("error");
            if (!ev || ev->type == Json::NUL) {
                const Json* res = out.get("result");
                if (res && res->is_obj()) {
                    const Json* rsid = res->get("sessionId");
                    if (rsid && rsid->type == Json::STR && !rsid->s.empty()) {
                        std::lock_guard<std::mutex> lk(mu_);
                        if (!conn->closed.load()) register_session_locked(rsid->s, conn);
                        else orphan_sid = rsid->s;
                    }
                    if (p->method == "Target.createBrowserContext") {
                        const Json* rcid = res->get("browserContextId");
                        if (rcid && rcid->type == Json::STR && !rcid->s.empty()) {
                            std::lock_guard<std::mutex> lk(mu_);
                            if (!conn->closed.load()) conn->contexts.insert(rcid->s);
                            else orphan_cid = rcid->s;
                        }
                    }
                }
            }
            if (!orphan_sid.empty()) {
                Json params = Json::obj();
                params.set("sessionId", Json::str(orphan_sid));
                send_fire("Target.detachFromTarget", std::move(params));
            }
            if (!orphan_cid.empty()) {
                Json params = Json::obj();
                params.set("browserContextId", Json::str(orphan_cid));
                send_fire("Target.disposeBrowserContext", std::move(params));
            }
            if (!conn->closed.load()) conn->send_json(out);
            return;''', '''            std::string orphan_sid;
            std::string orphan_cid;
            Json stashed_event;
            bool has_stashed = false;
            const Json* ev = msg.get("error");
            if (!ev || ev->type == Json::NUL) {
                const Json* res = out.get("result");
                if (res && res->is_obj()) {
                    const Json* rsid = res->get("sessionId");
                    if (rsid && rsid->type == Json::STR && !rsid->s.empty()) {
                        std::lock_guard<std::mutex> lk(mu_);
                        auto pe = pending_attach_events_.find(rsid->s);
                        if (pe != pending_attach_events_.end()) {
                            stashed_event = pe->second;
                            has_stashed = true;
                            pending_attach_events_.erase(pe);
                        }
                        if (!conn->closed.load()) register_session_locked(rsid->s, conn);
                        else orphan_sid = rsid->s;
                    }
                    if (p->method == "Target.createBrowserContext") {
                        const Json* rcid = res->get("browserContextId");
                        if (rcid && rcid->type == Json::STR && !rcid->s.empty()) {
                            std::lock_guard<std::mutex> lk(mu_);
                            if (!conn->closed.load()) conn->contexts.insert(rcid->s);
                            else orphan_cid = rcid->s;
                        }
                    }
                }
            }
            if (!orphan_sid.empty()) {
                {
                    std::lock_guard<std::mutex> lk(mu_);
                    pending_attach_events_.erase(orphan_sid);
                }
                Json params = Json::obj();
                params.set("sessionId", Json::str(orphan_sid));
                send_fire("Target.detachFromTarget", std::move(params));
            }
            if (!orphan_cid.empty()) {
                Json params = Json::obj();
                params.set("browserContextId", Json::str(orphan_cid));
                send_fire("Target.disposeBrowserContext", std::move(params));
            }
            if (has_stashed && !conn->closed.load() && conn->kind == "browser") conn->send_json(stashed_event);
            if (!conn->closed.load()) conn->send_json(out);
            return;''')

# P11: event routing rewrite
cut('''        const Json* sv = msg.get("sessionId");
        if (sv && sv->type == Json::STR) {
            std::string sid = sv->s;''', '''    }
};

// ---------------------------------------------------------------------------
// HTTP proxy + WS endpoint handlers''', '''        const Json* sv = msg.get("sessionId");
        if (sv && sv->type == Json::STR) {
            std::string sid = sv->s;
            std::vector<std::shared_ptr<Client>> owners;
            {
                std::lock_guard<std::mutex> lk(mu_);
                auto it = session_owners_.find(sid);
                if (it != session_owners_.end()) owners.assign(it->second.begin(), it->second.end());
                if (method == "Target.attachedToTarget") {
                    const Json* cv = params->get("sessionId");
                    if (cv && cv->type == Json::STR && !cv->s.empty()) {
                        for (auto& o : owners) add_owner_locked(cv->s, o);
                    }
                } else if (method == "Target.detachedFromTarget") {
                    const Json* cv = params->get("sessionId");
                    if (cv && cv->type == Json::STR) forget_session_locked(cv->s);
                }
            }
            if (!owners.empty()) {
                for (auto& owner : owners) {
                    if (owner->kind == "page" && sid == owner->main_session) {
                        Json out = msg;
                        out.erase("sessionId");
                        owner->send_json(out);
                    } else {
                        owner->send_json(msg);
                    }
                }
            } else {
                broadcast_browser(msg);
            }
            return;
        }

        // Browser top-level event (no sessionId)
        std::vector<std::shared_ptr<Client>> deliver;
        bool stashed = false;
        {
            std::lock_guard<std::mutex> lk(mu_);
            if (method == "Target.attachedToTarget") {
                const Json* cv = params->get("sessionId");
                if (cv && cv->type == Json::STR && !cv->s.empty()) {
                    const std::string& csid = cv->s;
                    auto it = session_owners_.find(csid);
                    if (it != session_owners_.end() && !it->second.empty()) {
                        deliver.assign(it->second.begin(), it->second.end());
                    } else if (!auto_attach_clients_.empty()) {
                        for (auto& c : auto_attach_clients_) {
                            add_owner_locked(csid, c);
                            deliver.push_back(c);
                        }
                    } else {
                        // Arrived before the attachToTarget response that identifies
                        // the owner: hold it until the response tells us who owns it.
                        if (pending_attach_events_.size() >= 128) {
                            pending_attach_events_.erase(pending_attach_events_.begin());
                        }
                        pending_attach_events_[csid] = msg;
                        stashed = true;
                    }
                }
            } else if (method == "Target.detachedFromTarget") {
                const Json* cv = params->get("sessionId");
                if (cv && cv->type == Json::STR) forget_session_locked(cv->s);
            }
            if (deliver.empty() && !stashed) {
                for (auto& c : browser_clients_) deliver.push_back(c);
            }
        }
        for (auto& c : deliver) c->send_json(msg);
    }
};

// ---------------------------------------------------------------------------
// HTTP proxy + WS endpoint handlers''')

# P12: send_plain keep-alive param
rep('''static void send_plain(sock_t s, int code, const std::string& reason, const std::string& text,
                       const std::string& extra_headers = "", bool include_body = true) {
    std::string body = text;
    std::string out = "HTTP/1.1 " + std::to_string(code) + " " + reason + "\\r\\n";
    out += "Content-Type: text/plain; charset=utf-8\\r\\n";
    out += "Content-Length: " + std::to_string(body.size()) + "\\r\\n";
    out += extra_headers;
    out += "Connection: close\\r\\n\\r\\n";
    if (include_body && code != 101) out += body;
    socket_write_all(s, out);
}''', '''static void send_plain(sock_t s, int code, const std::string& reason, const std::string& text,
                       const std::string& extra_headers = "", bool include_body = true,
                       bool keep_alive = false) {
    std::string body = text;
    std::string out = "HTTP/1.1 " + std::to_string(code) + " " + reason + "\\r\\n";
    out += "Content-Type: text/plain; charset=utf-8\\r\\n";
    out += "Content-Length: " + std::to_string(body.size()) + "\\r\\n";
    out += extra_headers;
    out += keep_alive ? "Connection: keep-alive\\r\\n\\r\\n" : "Connection: close\\r\\n\\r\\n";
    if (include_body && code != 101) out += body;
    socket_write_all(s, out);
}

static bool client_wants_keepalive(const HttpRequest& req) {
    std::string conn = to_lower(get_header(req.headers, "connection"));
    if (req.version == "HTTP/1.1") return conn.find("close") == std::string::npos;
    return conn.find("keep-alive") != std::string::npos;
}''')

# P13: proxy_http -> bool with keep-alive
rep('static void proxy_http(sock_t client, const HttpRequest& req, const std::string& remote) {',
    'static bool proxy_http(sock_t client, const HttpRequest& req, const std::string& remote) {')
rep('''        send_plain(client, 200, "OK", "Target activated", "", req.method != "HEAD");
        return;
    }''', '''        bool ka = client_wants_keepalive(req);
        send_plain(client, 200, "OK", "Target activated", "", req.method != "HEAD", ka);
        return ka;
    }''')
rep('''        send_plain(client, 502, "Bad Gateway", std::string("upstream debug port error: ") + err, "", req.method != "HEAD");
        return;
    }''', '''        send_plain(client, 502, "Bad Gateway", std::string("upstream debug port error: ") + err, "", req.method != "HEAD");
        return false;
    }''')
rep('''    out += "Content-Length: " + std::to_string(body.size()) + "\\r\\n";
    out += "Connection: close\\r\\n\\r\\n";
    if (req.method != "HEAD") out += body;
    socket_write_all(client, out);
    audit_http_req(remote, req.method, req.target, resp.status);
}''', '''    bool keep_alive = client_wants_keepalive(req);
    out += "Content-Length: " + std::to_string(body.size()) + "\\r\\n";
    out += keep_alive ? "Connection: keep-alive\\r\\n\\r\\n" : "Connection: close\\r\\n\\r\\n";
    if (req.method != "HEAD") out += body;
    bool sent = socket_write_all(client, out);
    audit_http_req(remote, req.method, req.target, resp.status);
    return keep_alive && sent;
}''')

# P14: handle_ws done path & close drains
rep('''                if (fr.opcode == 0x8) {
                    conn->wsconn.send_close(1000, "");
                    goto done;
                }''', '''                if (fr.opcode == 0x8) {
                    conn->wsconn.send_close(1000, "");
                    conn->wsconn.drain(200);
                    goto done;
                }''')
rep('''                } else {
                    conn->wsconn.send_close(1002, "protocol error");
                    goto done;
                }''', '''                } else {
                    conn->wsconn.send_close(1002, "protocol error");
                    conn->wsconn.drain(200);
                    goto done;
                }''')
rep('''        } catch (const WsTooLargeException&) {
            conn->wsconn.send_close(1009, "message too big");
            break;
        } catch (...) {''', '''        } catch (const WsTooLargeException&) {
            conn->wsconn.send_close(1009, "message too big");
            conn->wsconn.drain(200);
            break;
        } catch (...) {''')
rep('''done:
    upstream->cleanup_client(conn);
}''', '''done:
    upstream->cleanup_client(conn);
    conn->wsconn.shutdown_and_join();
    conn.reset();
}''')

# P15: handle_connection rewrite
cut('static void handle_connection(sock_t client, const std::string& remote, Upstream* upstream) {',
    '// ---------------------------------------------------------------------------\n// config / main', '''static std::atomic<int> g_active_conns{0};
static const int MAX_ACTIVE_CONNS = 512;

static void handle_connection(sock_t client, const std::string& remote, Upstream* upstream) {
    struct ConnGuard {
        ~ConnGuard() { g_active_conns.fetch_sub(1); }
    };
    if (g_active_conns.fetch_add(1) + 1 > MAX_ACTIVE_CONNS) {
        g_active_conns.fetch_sub(1);
        SOCK_CLOSE(client);
        return;
    }
    ConnGuard guard;
    try {
        std::string buf;
        for (;;) {
            HttpRequest req;
            int err_status = 0;
            if (!read_http_request(client, buf, req, err_status)) {
                if (err_status != 0) {
                    audit_http_req(remote, req.method, req.target, err_status,
                                   err_status == 413 ? "payload_too_large" : "bad_request");
                    send_plain(client, err_status, reason_for(err_status),
                               err_status == 413 ? "payload too large" : "bad request", "", req.method != "HEAD");
                }
                break;
            }
            SecurityReject rej;
            if (!security_check(req, rej)) {
                audit_http_req(remote, req.method, req.target, rej.status, rej.reason);
                send_plain(client, rej.status, reason_for(rej.status), rej.message, rej.extra_headers, req.method != "HEAD");
                break;
            }
            std::string upgrade = to_lower(trim(get_header(req.headers, "upgrade")));
            if (req.method == "GET" && upgrade == "websocket") {
                handle_ws(client, req, buf, upstream, remote);
                break;
            }
            bool keep = proxy_http(client, req, remote);
            if (!keep) break;
        }
    } catch (...) {
        // swallow connection-level errors
    }
    if (client != INVALID_SOCK) SOCK_CLOSE(client);
}

''')

# P16: main: listen before connect, nodelay on accept
rep('''    log_line("[daemon] connecting ws://127.0.0.1:%d%s ...", BROWSER_PORT, BROWSER_WS_PATH.c_str());
    std::unique_ptr<Upstream> upstream;
    try {
        upstream = std::make_unique<Upstream>(BROWSER_PORT, BROWSER_WS_PATH, CONNECT_TIMEOUT_MS);
    } catch (const std::exception& e) {
        log_err_line("[daemon] connect failed: %s", e.what());
        return 1;
    }''', '''    sock_t server = INVALID_SOCK;
    try {
        server = listen_tcp(LISTEN_HOST, LISTEN_PORT);
    } catch (const std::exception& e) {
        log_err_line("[daemon] listen failed: %s", e.what());
        return 1;
    }
    log_line("[daemon] connecting ws://127.0.0.1:%d%s ...", BROWSER_PORT, BROWSER_WS_PATH.c_str());
    std::unique_ptr<Upstream> upstream;
    try {
        upstream = std::make_unique<Upstream>(BROWSER_PORT, BROWSER_WS_PATH, CONNECT_TIMEOUT_MS);
    } catch (const std::exception& e) {
        log_err_line("[daemon] connect failed: %s", e.what());
        SOCK_CLOSE(server);
        return 1;
    }''')

rep('''    sock_t server = INVALID_SOCK;
    try {
        server = listen_tcp(LISTEN_HOST, LISTEN_PORT);
    } catch (const std::exception& e) {
        log_err_line("[daemon] listen failed: %s", e.what());
        // Upstream's reader thread is still running; avoid terminating via ~thread().
        std::_Exit(1);
    }

    for (;;) {''', '''    for (;;) {''')

rep('''        std::string remote = sockaddr_to_ip(ss);
        try {''', '''        set_nodelay(c);
        std::string remote = sockaddr_to_ip(ss);
        try {''')

io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('patched OK, bytes:', len(s.encode('utf-8')))
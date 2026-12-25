# -*- coding: utf-8 -*-
import io

p = r'C:\Users\<user>\DoubaoWork\chats\2026-12-17\new-chat-1\edge-cdp-daemon\cpp\cdp_daemon.cpp'
s = io.open(p, encoding='utf-8', newline='').read()
n0 = len(s)

def rep(old, new, count=1):
    global s
    c = s.count(old)
    assert c == count, (c, old[:80])
    s = s.replace(old, new, count)

# (1) proxy_http: keep-alive support
rep('static void proxy_http(sock_t client, const HttpRequest& req) {\n    std::string head = req.method + " " + req.target + " HTTP/1.1\\r\\n";',
    'static bool client_wants_keepalive(const HttpRequest& req) {\n'
    '    std::string conn = to_lower(get_header(req.headers, "connection"));\n'
    '    if (conn.find("close") != std::string::npos) return false;\n'
    '    if (req.version == "HTTP/1.1") return true;\n'
    '    if (req.version == "HTTP/1.0") return conn.find("keep-alive") != std::string::npos;\n'
    '    return false;\n'
    '}\n\n'
    'static bool proxy_http(sock_t client, const HttpRequest& req) {\n'
    '    bool keep_alive = client_wants_keepalive(req);\n'
    '    std::string head = req.method + " " + req.target + " HTTP/1.1\\r\\n";')

rep('    if (!ok) {\n        send_plain(client, 502, "Bad Gateway", std::string("upstream debug port error: ") + err);\n        return;\n    }',
    '    if (!ok) {\n        send_plain(client, 502, "Bad Gateway", std::string("upstream debug port error: ") + err);\n        return false;\n    }')

rep('    out += "Content-Length: " + std::to_string(body.size()) + "\\r\\n";\n'
    '    out += "Connection: close\\r\\n\\r\\n";\n'
    '    if (req.method != "HEAD") out += body;\n'
    '    socket_write_all(client, out);\n'
    '}',
    '    out += "Content-Length: " + std::to_string(body.size()) + "\\r\\n";\n'
    '    out += keep_alive ? "Connection: keep-alive\\r\\n" : "Connection: close\\r\\n";\n'
    '    out += "\\r\\n";\n'
    '    if (req.method != "HEAD") out += body;\n'
    '    if (!socket_write_all(client, out)) return false;\n'
    '    return keep_alive;\n'
    '}')

# (2) handle_connection: loop + connection cap
rep('static void handle_connection(sock_t client, Upstream* upstream) {\n'
    '    try {\n'
    '        std::string buf;\n'
    '        HttpRequest req;\n'
    '        if (!read_http_request(client, buf, req)) {\n'
    '            SOCK_CLOSE(client);\n'
    '            return;\n'
    '        }\n'
    '        std::string upgrade = to_lower(trim(get_header(req.headers, "upgrade")));\n'
    '        if (req.method == "GET" && upgrade == "websocket") {\n'
    '            handle_ws(client, req, buf, upstream);\n'
    '            return;\n'
    '        }\n'
    '        proxy_http(client, req);\n'
    '    } catch (...) {\n'
    '        // swallow connection-level errors\n'
    '    }\n'
    '    SOCK_CLOSE(client);\n'
    '}',
    'static std::atomic<int> g_active_conns{0};\n\n'
    'static void handle_connection(sock_t client, Upstream* upstream) {\n'
    '    try {\n'
    '        std::string buf;\n'
    '        for (;;) {\n'
    '            HttpRequest req;\n'
    '            if (!read_http_request(client, buf, req)) break;\n'
    '            std::string upgrade = to_lower(trim(get_header(req.headers, "upgrade")));\n'
    '            if (req.method == "GET" && upgrade == "websocket") {\n'
    '                handle_ws(client, req, buf, upstream);\n'
    '                return;\n'
    '            }\n'
    '            if (!proxy_http(client, req)) break;\n'
    '        }\n'
    '    } catch (...) {\n'
    '        // swallow connection-level errors\n'
    '    }\n'
    '    SOCK_CLOSE(client);\n'
    '}')

# (3) read_http_request: chunked request body
rep('    if (cl > 64u * 1024 * 1024) return false;\n'
    '    while (buf.size() < cl) {',
    '    if (cl > 64u * 1024 * 1024) return false;\n'
    '    std::string te = to_lower(get_header(req.headers, "transfer-encoding"));\n'
    '    if (te.find("chunked") != std::string::npos) {\n'
    '        std::string body;\n'
    '        for (;;) {\n'
    '            std::string size_line;\n'
    '            if (!recv_until_delim(s, buf, "\\r\\n", 60000, size_line)) return false;\n'
    '            size_t semi = size_line.find(\';\');\n'
    '            if (semi != std::string::npos) size_line = size_line.substr(0, semi);\n'
    '            size_line = trim(size_line);\n'
    '            if (size_line.empty()) return false;\n'
    '            size_t chunk = 0;\n'
    '            try { chunk = (size_t)std::stoull(size_line, nullptr, 16); } catch (...) { return false; }\n'
    '            if (chunk == 0) {\n'
    '                std::string trailer;\n'
    '                while (recv_until_delim(s, buf, "\\r\\n", 60000, trailer)) {\n'
    '                    if (trailer.empty()) break;\n'
    '                }\n'
    '                break;\n'
    '            }\n'
    '            if (body.size() + chunk > 64u * 1024 * 1024) return false;\n'
    '            while (buf.size() < chunk + 2) {\n'
    '                char tmp[65536];\n'
    '                long long n = socket_recv_some(s, tmp, sizeof(tmp));\n'
    '                if (n <= 0) return false;\n'
    '                buf.append(tmp, (size_t)n);\n'
    '            }\n'
    '            body.append(buf, 0, chunk);\n'
    '            buf.erase(0, chunk + 2);\n'
    '        }\n'
    '        req.body = std::move(body);\n'
    '        return true;\n'
    '    }\n'
    '    while (buf.size() < cl) {')

# (4) read_http_response no-CL loop: timeout instead of infinite blocking
rep('    char tmp[65536];\n'
    '    for (;;) {\n'
    '        long long n = socket_recv_some(s, tmp, sizeof(tmp));\n'
    '        if (n <= 0) break;\n'
    '        body.append(tmp, (size_t)n);\n'
    '    }\n'
    '    resp.body = std::move(body);\n'
    '    return true;\n'
    '}',
    '    char tmp[65536];\n'
    '    for (;;) {\n'
    '        if (wait_socket(s, false, 90000) <= 0) break;\n'
    '        long long n = socket_recv_some(s, tmp, sizeof(tmp));\n'
    '        if (n <= 0) break;\n'
    '        body.append(tmp, (size_t)n);\n'
    '    }\n'
    '    resp.body = std::move(body);\n'
    '    return true;\n'
    '}')

# (5) handle_ws done: join writer before closing socket
rep('done:\n    upstream->cleanup_client(conn);\n    SOCK_CLOSE(client);\n}',
    'done:\n    upstream->cleanup_client(conn);\n    conn->wsconn.shutdown_and_join();\n    conn.reset();\n    SOCK_CLOSE(client);\n}')

# (6) main: listen before connecting upstream
rep('    log_line("[daemon] connecting ws://127.0.0.1:%d%s ...", BROWSER_PORT, BROWSER_WS_PATH.c_str());\n'
    '    std::unique_ptr<Upstream> upstream;\n'
    '    try {\n'
    '        upstream = std::make_unique<Upstream>(BROWSER_PORT, BROWSER_WS_PATH, CONNECT_TIMEOUT_MS);\n'
    '    } catch (const std::exception& e) {\n'
    '        log_err_line("[daemon] connect failed: %s", e.what());\n'
    '        return 1;\n'
    '    }\n'
    '    log_line("[daemon] connected (never reconnects); listening http://%s:%d (public, anonymous)",\n'
    '             LISTEN_HOST.c_str(), LISTEN_PORT);\n'
    '\n'
    '    sock_t server = INVALID_SOCK;\n'
    '    try {\n'
    '        server = listen_tcp(LISTEN_HOST, LISTEN_PORT);\n'
    '    } catch (const std::exception& e) {\n'
    '        log_err_line("[daemon] listen failed: %s", e.what());\n'
    '        return 1;\n'
    '    }',
    '    sock_t server = INVALID_SOCK;\n'
    '    try {\n'
    '        server = listen_tcp(LISTEN_HOST, LISTEN_PORT);\n'
    '    } catch (const std::exception& e) {\n'
    '        log_err_line("[daemon] listen failed: %s", e.what());\n'
    '        return 1;\n'
    '    }\n'
    '\n'
    '    log_line("[daemon] connecting ws://127.0.0.1:%d%s ...", BROWSER_PORT, BROWSER_WS_PATH.c_str());\n'
    '    std::unique_ptr<Upstream> upstream;\n'
    '    try {\n'
    '        upstream = std::make_unique<Upstream>(BROWSER_PORT, BROWSER_WS_PATH, CONNECT_TIMEOUT_MS);\n'
    '    } catch (const std::exception& e) {\n'
    '        log_err_line("[daemon] connect failed: %s", e.what());\n'
    '        SOCK_CLOSE(server);\n'
    '        return 1;\n'
    '    }\n'
    '    log_line("[daemon] connected (never reconnects); listening http://%s:%d (public, anonymous)",\n'
    '             LISTEN_HOST.c_str(), LISTEN_PORT);')

# (7) accept loop: nodelay + connection cap
rep('        try {\n'
    '            std::thread([c, up = upstream.get()] { handle_connection(c, up); }).detach();\n'
    '        } catch (...) {\n'
    '            SOCK_CLOSE(c);\n'
    '        }',
    '        if (g_active_conns.load() >= 512) {\n'
    '            SOCK_CLOSE(c);\n'
    '            continue;\n'
    '        }\n'
    '        set_nodelay(c);\n'
    '        g_active_conns.fetch_add(1);\n'
    '        try {\n'
    '            std::thread([c, up = upstream.get()] {\n'
    '                handle_connection(c, up);\n'
    '                g_active_conns.fetch_sub(1);\n'
    '            }).detach();\n'
    '        } catch (...) {\n'
    '            g_active_conns.fetch_sub(1);\n'
    '            SOCK_CLOSE(c);\n'
    '        }')

io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('patch2 ok', n0, '->', len(s))
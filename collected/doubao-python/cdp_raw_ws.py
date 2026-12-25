#!/usr/bin/env python3
# Minimal raw WebSocket CDP client for edge-cdp-daemon (no third-party deps).
import base64, json, os, socket, struct, sys, time

HOST = os.environ.get("CDP_HOST", "127.0.0.1")
PORT = int(os.environ.get("CDP_PORT", "9222"))
HOST_HEADER = os.environ.get("CDP_HOST_HEADER", "127.0.0.1:9222")


class WS:
    def __init__(self, path, host=HOST, port=PORT, host_header=None, timeout=15):
        self.sock = socket.create_connection((host, port), timeout=timeout)
        key = base64.b64encode(os.urandom(16)).decode()
        hh = host_header or HOST_HEADER
        req = (
            f"GET {path} HTTP/1.1\r\n"
            f"Host: {hh}\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n"
            "\r\n"
        )
        self.sock.sendall(req.encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise RuntimeError("connection closed during handshake")
            buf += chunk
        head, rest = buf.split(b"\r\n\r\n", 1)
        status = head.split(b"\r\n", 1)[0].decode("latin1")
        self.status = status
        if " 101 " not in status:
            body = rest
            self.sock.settimeout(1.0)
            try:
                while True:
                    c = self.sock.recv(4096)
                    if not c:
                        break
                    body += c
            except Exception:
                pass
            raise RuntimeError(f"handshake failed: {status} | {body[:300]!r}")
        self.buf = rest
        self.sock.settimeout(timeout)
        self.id = 0

    def _read(self, n):
        while len(self.buf) < n:
            c = self.sock.recv(65536)
            if not c:
                raise EOFError("socket closed")
            self.buf += c
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def send_text(self, text):
        data = text.encode("utf-8")
        mask = os.urandom(4)
        n = len(data)
        if n < 126:
            head = bytes([0x81, 0x80 | n])
        elif n < 65536:
            head = bytes([0x81, 0x80 | 126]) + struct.pack(">H", n)
        else:
            head = bytes([0x81, 0x80 | 127]) + struct.pack(">Q", n)
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
        self.sock.sendall(head + mask + masked)

    def recv_text(self):
        while True:
            b1, b2 = self._read(2)
            opcode = b1 & 0x0F
            masked = b2 & 0x80
            n = b2 & 0x7F
            if n == 126:
                n = struct.unpack(">H", self._read(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self._read(8))[0]
            mask = self._read(4) if masked else None
            payload = self._read(n)
            if mask:
                payload = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
            if opcode == 0x1:
                return payload.decode("utf-8", "replace")
            if opcode == 0x8:
                raise EOFError("close frame")
            if opcode == 0x9:  # ping -> pong
                self.sock.sendall(bytes([0x8A, 0x80]) + b"\x00\x00\x00\x00")
                continue

    def call(self, method, params=None, session=None):
        self.id += 1
        msg = {"id": self.id, "method": method, "params": params or {}}
        if session:
            msg["sessionId"] = session
        self.send_text(json.dumps(msg))
        deadline = time.time() + 15
        while time.time() < deadline:
            m = json.loads(self.recv_text())
            if m.get("id") == self.id:
                if "error" in m:
                    raise RuntimeError(f"{method} -> {m['error']}")
                return m.get("result", {})
        raise TimeoutError(method)


if __name__ == "__main__":
    path = sys.argv[1]
    method = sys.argv[2] if len(sys.argv) > 2 else "Browser.getVersion"
    params = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
    try:
        ws = WS(path)
        print("connected:", ws.status)
        print(json.dumps(ws.call(method, params), ensure_ascii=False)[:3000])
    except Exception as e:
        print("ERR:", e)
        sys.exit(1)
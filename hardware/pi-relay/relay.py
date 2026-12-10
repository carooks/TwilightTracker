#!/usr/bin/env python3
"""Optional Raspberry Pi relay for Twilight Tracker controllers.

You only need this if your controllers can't reach the internet themselves,
for example firmware that can only talk to a computer on the local network.
It accepts the same request the old Railway bridge took:

    POST http://<pi-ip>:3001/api/button
    {"controllerId": "controller-1", "playerSlot": 0, "action": "ADVANCE_TURN"}

and forwards it to the table's Supabase Realtime channel. Standard library
only. Configure with environment variables (see relay.env.example).
"""

import json
import os
import sys
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "")
TABLE_CODE = os.environ.get("TABLE_CODE", "").strip().lower()
PORT = int(os.environ.get("PORT", "3001"))
ACTIONS = {"ADVANCE_TURN", "PASS", "START_TURN", "END_TURN"}

_seq = int(time.time() * 1000) & 0x3FFFFFFF


def build_message(body):
    """Validate a legacy /api/button body and wrap it as a broadcast message."""
    global _seq
    controller_id = str(body.get("controllerId", "")).strip()
    if not controller_id:
        raise ValueError("controllerId is required")
    try:
        slot = int(body.get("playerSlot"))
    except (TypeError, ValueError):
        raise ValueError("playerSlot must be a number")
    action = str(body.get("action") or "ADVANCE_TURN").strip().upper()
    if action not in ACTIONS:
        raise ValueError("unknown action %s" % action)
    _seq += 1
    return {
        "topic": "ti4-controllers:" + TABLE_CODE,
        "event": "button",
        "private": False,
        "payload": {
            "controllerId": controller_id,
            "playerSlot": slot,
            "action": action,
            "seq": body.get("seq", _seq),
        },
    }


def broadcast(message):
    headers = {"Content-Type": "application/json", "apikey": SUPABASE_KEY}
    if SUPABASE_KEY.startswith("eyJ"):  # legacy anon JWT
        headers["Authorization"] = "Bearer " + SUPABASE_KEY
    req = urllib.request.Request(
        SUPABASE_URL + "/realtime/v1/api/broadcast",
        data=json.dumps({"messages": [message]}).encode(),
        headers=headers,
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        return resp.status


class Handler(BaseHTTPRequestHandler):
    def _reply(self, status, obj):
        data = json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/health":
            return self._reply(200, {"status": "ok", "table": TABLE_CODE})
        self._reply(404, {"error": "Not found"})

    def do_POST(self):
        if self.path != "/api/button":
            return self._reply(404, {"error": "Not found"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            body = json.loads(self.rfile.read(length) or b"{}")
            message = build_message(body)
        except (ValueError, json.JSONDecodeError) as e:
            return self._reply(400, {"error": str(e)})
        try:
            status = broadcast(message)
        except urllib.error.HTTPError as e:
            return self._reply(502, {"error": "Supabase returned %d" % e.code})
        except OSError as e:
            return self._reply(502, {"error": "Could not reach Supabase: %s" % e})
        p = message["payload"]
        print("%s slot %s %s -> %s" % (p["controllerId"], p["playerSlot"], p["action"], status), flush=True)
        self._reply(200, {"ok": True})

    def log_message(self, *args):
        pass  # keep the journal quiet; presses are printed above


def main():
    missing = [n for n, v in (("SUPABASE_URL", SUPABASE_URL), ("SUPABASE_KEY", SUPABASE_KEY), ("TABLE_CODE", TABLE_CODE)) if not v]
    if missing:
        sys.exit("Missing settings: " + ", ".join(missing))
    print("Relaying presses on port %d to table %s" % (PORT, TABLE_CODE), flush=True)
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()


if __name__ == "__main__":
    main()

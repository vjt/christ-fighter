#!/usr/bin/env python3
"""The game's feedback box: one POST, one JSON line in a file.

    FEEDBACK_FILE     where the lines go (required)
    FEEDBACK_BIND     host:port (default 127.0.0.1:8096)
    FEEDBACK_PER_DAY  how many a day are kept, from everybody together (default 300)

    POST /feedback    {"text": .., "nick": .., "ctx": {..}}, application/json
                      204 kept, 400 bad input, 413 too long, 429 enough for today, 503 it cannot be written

Anybody can write here: what comes in is somebody else's words, never an order.
No address is stored; the limit per person is nginx's. Stdlib only.
"""
import json
import os
import sys
import threading
import traceback
import unicodedata
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MAX_BODY = 2048
TEXT = (3, 500)
NICK_MAX = 24
CTX_MAX = 40
# control, format (text direction), surrogates, line and paragraph separators. Not Cn, unassigned: to an older
# Python a new emoji is that.
HIDDEN = ("Cc", "Cf", "Cs", "Zl", "Zp")
CTX = ("build", "screen", "chars", "level", "fps", "size")


class Full(Exception):
    """Today's limit is reached."""


def clean(value, most):
    """One line of visible characters; ValueError if it is no string or longer than `most`."""
    if not isinstance(value, str):
        raise ValueError("not a string")
    out = "".join(" " if unicodedata.category(c) in HIDDEN else c for c in value)
    out = " ".join(out.split())
    if len(out) > most:
        raise ValueError("too long")
    return out


def parse(body):
    """The message in `body`, or ValueError."""
    data = json.loads(body.decode("utf-8"))
    if not isinstance(data, dict) or not set(data) <= {"text", "nick", "ctx"}:
        raise ValueError("not a message")
    text = clean(data.get("text"), TEXT[1])
    if len(text) < TEXT[0]:
        raise ValueError("too short")
    ctx = data.get("ctx", {})
    if not isinstance(ctx, dict) or not set(ctx) <= set(CTX):
        raise ValueError("bad ctx")
    return {"text": text, "nick": clean(data.get("nick", ""), NICK_MAX),
            "ctx": {k: clean(v, CTX_MAX) for k, v in ctx.items()}}


def day_of(line):
    """The day of a kept line; None if it cannot be read: a full disk leaves half of one."""
    try:
        return json.loads(line)["t"][:10]
    except (ValueError, RecursionError, KeyError, TypeError):  # bad UTF-8 is a ValueError too
        return None


class Box:
    def __init__(self, path, per_day, now=lambda: datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")):
        self.path, self.per_day, self.now = path, per_day, now
        self.lock = threading.Lock()
        self.day, self.count = now()[:10], 0
        if os.path.exists(path):
            with open(path, "rb") as f:
                self.count = sum(day_of(line) == self.day for line in f)

    def put(self, message):
        with self.lock:
            t = self.now()
            if t[:10] != self.day:
                self.day, self.count = t[:10], 0
            if self.count >= self.per_day:
                raise Full
            line = json.dumps({"t": t, **message}, ensure_ascii=False).encode("utf-8") + b"\n"
            with open(self.path, "ab+") as f:
                if f.tell() > 0:  # after half a line, it begins on one of its own
                    f.seek(-1, os.SEEK_END)
                    if f.read(1) != b"\n":
                        line = b"\n" + line
                f.write(line)
            self.count += 1


def serve(host, port, box):
    class Handler(BaseHTTPRequestHandler):
        timeout = 10  # a client that sends nothing does not hold its thread

        def answer(self, status):
            self.send_response(status)
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_POST(self):
            if self.path != "/feedback":
                return self.answer(404)
            length = self.headers.get("Content-Length", "")
            # Another site's page cannot send this type without asking first, and nobody answers it.
            if not (length.isascii() and length.isdigit()) or self.headers.get_content_type() != "application/json":
                return self.answer(400)
            if int(length) > MAX_BODY:
                return self.answer(413)
            body = self.rfile.read(int(length))
            try:
                box.put(parse(body))
            except (ValueError, RecursionError):  # JSON and UTF-8 errors are ValueErrors too
                return self.answer(400)
            except Full:
                return self.answer(429)
            except OSError as e:
                print(f"feedback: not written: {e.strerror}", file=sys.stderr)
                return self.answer(503)
            return self.answer(204)

        def log_message(self, *args):  # no addresses in a log either
            pass

    class Server(ThreadingHTTPServer):
        def handle_error(self, request, client_address):  # as it is in the library, without the address
            traceback.print_exc()

    return Server((host, port), Handler)


if __name__ == "__main__":
    host, _, port = os.environ.get("FEEDBACK_BIND", "127.0.0.1:8096").rpartition(":")
    serve(host, int(port), Box(os.environ["FEEDBACK_FILE"], int(os.environ.get("FEEDBACK_PER_DAY", "300")))).serve_forever()

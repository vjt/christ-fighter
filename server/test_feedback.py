import contextlib
import errno
import http.client
import io
import json
import os
import sys
import tempfile
import threading
import time
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import feedback  # noqa: E402


class FeedbackTest(unittest.TestCase):
    def setUp(self):
        self.file = os.path.join(tempfile.mkdtemp(), "feedback.jsonl")
        self.day = "2026-12-22"
        self.start(per_day=3)

    def start(self, per_day):
        box = feedback.Box(self.file, per_day, now=lambda: self.day + "T13:00:00Z")
        self.server = feedback.serve("127.0.0.1", 0, box)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def post(self, body, kind="application/json", path="/feedback", method="POST"):
        c = http.client.HTTPConnection("127.0.0.1", self.server.server_address[1], timeout=5)
        c.request(method, path, body if isinstance(body, bytes) else json.dumps(body).encode(), {"Content-Type": kind})
        status = c.getresponse().status
        c.close()
        return status

    def saved(self):
        if not os.path.exists(self.file):
            return []
        with open(self.file, encoding="utf-8") as f:
            return [json.loads(line) for line in f]

    def test_a_message_is_one_line_with_its_time(self):
        self.assertEqual(self.post({"text": "il bue è lento", "nick": "Ciro",
                                    "ctx": {"build": "1c95700b9d1b", "fps": "60/58"}}), 204)
        self.assertEqual(self.saved(), [{"t": "2026-12-22T13:00:00Z", "text": "il bue è lento", "nick": "Ciro",
                                         "ctx": {"build": "1c95700b9d1b", "fps": "60/58"}}])

    def test_text_alone_is_enough(self):
        self.assertEqual(self.post({"text": "bello"}), 204)
        self.assertEqual(self.saved()[0]["nick"], "")

    def test_control_and_direction_characters_never_reach_the_file(self):
        self.assertEqual(self.post({"text": "a\n\x1b[31mb\u202ec\u2028d"}), 204)
        self.assertEqual(self.saved()[0]["text"], "a [31mb c d")

    def test_a_character_newer_than_this_python_stays(self):
        # U+0378 is assigned to nothing, as this year's emoji are for last year's Python
        self.assertEqual(self.post({"text": "l’asinello \u0378"}), 204)
        self.assertEqual(self.saved()[0]["text"], "l’asinello \u0378")

    def test_bad_input_is_refused_and_not_saved(self):
        for body in (b"{", b"[]", b'"x"', b"\xff", {}, {"text": "ab"}, {"text": " \n "}, {"text": 5}, {"text": "x" * 501},
                     {"text": "bello", "nick": "n" * 25}, {"text": "bello", "nick": ["a"]},
                     {"text": "bello", "ctx": "x"}, {"text": "bello", "ctx": {"fps": 60}},
                     {"text": "bello", "ctx": {"fps": "x" * 41}}, {"text": "bello", "ctx": {"ip": "1"}},
                     {"text": "bello", "extra": 1}):
            with self.subTest(body=body):
                self.assertEqual(self.post(body), 400)
        self.assertEqual(self.saved(), [])

    def test_a_form_from_another_site_is_refused(self):
        self.assertEqual(self.post({"text": "bello"}, kind="text/plain"), 400)

    def test_too_long_is_refused_before_it_is_read(self):
        self.assertEqual(self.post(b"x" * 2049), 413)

    def test_only_this_path_and_only_post(self):
        self.assertEqual(self.post({"text": "bello"}, path="/altro"), 404)
        self.assertEqual(self.post(b"", method="GET"), 501)

    def test_the_day_has_a_limit_and_the_next_day_starts_again(self):
        self.assertEqual([self.post({"text": "bello"}) for _ in range(4)], [204, 204, 204, 429])
        self.day = "2026-12-23"
        self.assertEqual(self.post({"text": "bello"}), 204)
        self.assertEqual(len(self.saved()), 4)

    def test_the_limit_survives_a_restart(self):
        for _ in range(3):
            self.post({"text": "bello"})
        self.start(per_day=3)
        self.assertEqual(self.post({"text": "bello"}), 429)


    def test_it_starts_again_after_lines_that_cannot_be_read(self):
        for _ in range(2):
            self.post({"text": "bello"})
        with open(self.file, "ab") as f:  # blank, no message, too deep, and half a line that ends in the middle of a letter
            f.write(b'\n[]\n{"t": 5}\n{}\n' + b"[" * 100000 + b'\n{"t": "2026-12-22T13:00:00Z", "text": "perch\xc3')
        self.start(per_day=3)
        self.assertEqual([self.post({"text": "dopo"}) for _ in range(2)], [204, 429])
        with open(self.file, "rb") as f:
            lines = f.read().split(b"\n")
        self.assertEqual((json.loads(lines[-2])["text"], lines[-1]), ("dopo", b""))

    def test_a_full_disk_is_said_and_forgotten_when_there_is_room(self):
        self.post({"text": "bello"})
        real, errors = open, io.StringIO()

        class Full(io.BytesIO):
            def __init__(self, path, *_):
                self.path = path
                super().__init__()

            def write(self, line):
                with real(self.path, "ab") as f:
                    f.write(line[:20])
                raise OSError(errno.ENOSPC, os.strerror(errno.ENOSPC))

        with contextlib.redirect_stderr(errors):
            feedback.open = Full
            try:
                self.assertEqual(self.post({"text": "perduto"}), 503)
            finally:
                del feedback.open
        self.assertIn("not written", errors.getvalue())
        self.assertNotIn("127.0.0.1", errors.getvalue())
        self.assertEqual([self.post({"text": "dopo"}) for _ in range(3)], [204, 204, 429])
        self.start(per_day=4)
        self.assertEqual([self.post({"text": "ancora"}) for _ in range(2)], [204, 429])

    def test_what_is_too_deep_is_bad_input(self):
        self.assertEqual(self.post(b"[" * 2048), 400)

    def test_a_failure_of_ours_is_logged_without_the_address_of_who_wrote(self):
        errors = io.StringIO()
        with contextlib.redirect_stderr(errors):
            feedback.parse, real = lambda body: 1 / 0, feedback.parse
            try:
                with self.assertRaises((http.client.HTTPException, ConnectionError)):
                    self.post({"text": "bello"})
            finally:
                feedback.parse = real
            for _ in range(100):
                if "ZeroDivisionError" in errors.getvalue():
                    break
                time.sleep(0.01)
        self.assertIn("ZeroDivisionError", errors.getvalue())
        self.assertNotIn("127.0.0.1", errors.getvalue())


if __name__ == "__main__":
    unittest.main()

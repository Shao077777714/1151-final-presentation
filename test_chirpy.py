"""Exercise the activity feed with fictional fixtures and no external network."""
import json
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier, Event
from unittest.mock import patch

import chirpy
from server import create_app


def listing(*rows):
    return BytesIO(json.dumps(list(rows), ensure_ascii=False).encode("utf-8"))


class TestChirpy(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        opener = patch("chirpy.build_opener")
        self.open = opener.start().return_value.open
        self.addCleanup(opener.stop)
        self.app = create_app(Path(tmp.name) / "campus.db")
        self.client = self.app.test_client()
        self.event = {"id": "123", "title": "星光詩會", "start": "2026-12-25"}

    def test_public_projection_order_dates_and_safe_links(self):
        other = {"id": 9, "title": "午間<br>音樂會", "place": "<b>星空</b> &amp; 草地",
                 "start": "2027-01-02 12:30", "end": "2027-01-02 14:20",
                 "url": "https://example.invalid/", "event_comments": ["private"], "user_fbid": 99}
        self.open.return_value = listing(
            None, {"id": "oops"}, {**self.event, "start": "2026-02-30"},
            {**self.event, "id": "1&bad"}, other, self.event, {**other, "title": "重複"},
        )
        response = self.client.get("/api/chirpy")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["feed"], "latest")
        self.assertIs(response.json["stale"], False)
        self.assertEqual(datetime.fromisoformat(response.json["updatedAt"]).utcoffset(), timedelta(0))
        self.assertEqual(response.json["events"], [
            {"id": "9", "title": "午間 音樂會", "place": "星空 & 草地", "start": other["start"],
             "end": other["end"], "url": "https://pr.ntnu.edu.tw/chirpy/ntnu_event.php?event=9"},
            {**self.event, "end": "", "place": "", "url": "https://pr.ntnu.edu.tw/chirpy/ntnu_event.php?event=123"},
        ])
        self.assertEqual(self.client.get("/api/notices").json, {"notices": []})

    def test_only_requested_categories_and_no_account_headers(self):
        for invalid in ("", "invalid", "https://example.invalid", "../private"):
            self.assertEqual(self.client.get("/api/chirpy", query_string={"feed": invalid}).status_code, 400)
        self.open.assert_not_called()
        self.client.set_cookie("forest_session", "fictional")
        for name, file in chirpy.FEEDS.items():
            self.open.return_value = listing()
            result = self.client.get("/api/chirpy?feed=" + name, headers={"X-Forest-User": "dummy"})
            self.assertEqual(result.status_code, 200)
            self.assertEqual(result.json["events"], [])
            self.assertEqual(result.json["feed"], name)
            request = self.open.call_args.args[0]
            self.assertEqual(request.full_url, "https://pr.ntnu.edu.tw/chirpy/" + file)
            self.assertEqual(request.header_items(), [("Accept", "application/json")])
            self.assertEqual(self.open.call_args.kwargs["timeout"], 12)
            self.assertIsNone(chirpy._NoRedirect().redirect_request(request, None, 302, "", {}, "https://example.invalid"))
        self.assertEqual(self.open.call_count, 6)

    @patch("chirpy.monotonic")
    def test_fresh_stale_expired_and_recovery(self, clock):
        clock.return_value = 0
        self.open.side_effect = [listing(self.event), TimeoutError(), BytesIO(b"not JSON"), listing()]
        original = self.client.get("/api/chirpy").json
        clock.return_value = 899
        self.assertEqual(self.client.get("/api/chirpy?feed=latest").json, original)
        self.assertEqual(self.open.call_count, 1)
        for second in (900, 905):
            clock.return_value = second
            self.assertEqual(self.client.get("/api/chirpy").json, {**original, "stale": True})
        self.assertEqual(self.open.call_count, 2)
        clock.return_value = 86400
        self.assertEqual(self.client.get("/api/chirpy").status_code, 503)
        clock.return_value += 11
        result = self.client.get("/api/chirpy").json
        self.assertIs(result["stale"], False)
        self.assertEqual(result["events"], [])

    def test_bad_responses_are_not_exposed(self):
        self.open.side_effect = [OSError("private"), BytesIO(b"{}"), listing({"foo": "private"}),
                                 BytesIO(b"[]" + b" " * chirpy.MAX_BYTES)]
        for feed in ("latest", "hot", "admin", "academic"):
            response = self.client.get("/api/chirpy?feed=" + feed)
            self.assertEqual(response.status_code, 503)
            self.assertNotIn("private", response.json["error"])

    def test_busy_feeds_do_not_block_the_rest_of_the_site(self):
        started = Barrier(3, timeout=5)
        finish = Event()

        def slow_network(*args, **kwargs):
            started.wait()
            finish.wait(timeout=5)
            return listing(self.event)

        self.open.side_effect = slow_network
        with ThreadPoolExecutor(max_workers=2) as pool:
            jobs = [pool.submit(self.app.test_client().get, "/api/chirpy?feed=" + feed) for feed in ("latest", "hot")]
            try:
                started.wait()
                self.assertEqual(self.client.get("/api/chirpy").status_code, 503)
                self.assertEqual(self.client.get("/api/chirpy?feed=arts").status_code, 503)
                self.assertEqual(self.client.get("/api/notices").status_code, 200)
            finally:
                finish.set()
            self.assertEqual([job.result().status_code for job in jobs], [200, 200])
        self.assertEqual(self.open.call_count, 2)
        self.assertEqual(self.client.get("/api/chirpy").status_code, 200)

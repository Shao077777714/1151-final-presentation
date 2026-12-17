"""Read-only public event listings from NTNU's Chirpy board."""
import json
import re
from datetime import datetime, timezone
from html.parser import HTMLParser
from http.client import HTTPException
from threading import Lock
from time import monotonic
from urllib.request import HTTPRedirectHandler, Request, build_opener

from forest_store import Problem

BASE = "https://pr.ntnu.edu.tw/chirpy/"
FEEDS = {
    "latest": "index_api.php",
    "hot": "index_hot_api.php",
    "admin": "index_api_195.php",
    "academic": "index_api_189.php",
    "arts": "index_api_94.php",
    "clubs": "index_api_32.php",
}
MAX_BYTES = 512 * 1024
FRESH = 15 * 60
MAX_AGE = 24 * 60 * 60


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class _Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = False

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip = True
        if tag in ("br", "p", "div"):
            self.parts.append(" ")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip = False

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def _plain(value):
    if not isinstance(value, str):
        return ""
    parser = _Text()
    parser.feed(value)
    parser.close()
    return " ".join("".join(parser.parts).split())[:500]


def _date(value):
    if isinstance(value, str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}( [0-9]{2}:[0-9]{2})?", value):
        try:
            datetime.fromisoformat(value)
            return value
        except ValueError:
            pass
    return ""


def _fetch(feed):
    # Build a new request from the fixed menu. No browser headers or credentials.
    request = Request(BASE + FEEDS[feed], headers={"Accept": "application/json"})
    with build_opener(_NoRedirect()).open(request, timeout=12) as response:
        raw = response.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError
    rows = json.loads(raw)
    if not isinstance(rows, list):
        raise TypeError
    events = {}
    for row in rows:
        if not isinstance(row, dict):
            continue
        key = str(row.get("id"))
        if key in events or not re.fullmatch("[0-9]{1,20}", key):
            continue
        title = _plain(row.get("title"))
        start = _date(row.get("start"))
        if title and start:
            events[key] = {
                "id": key, "title": title, "place": _plain(row.get("place")),
                "start": start, "end": _date(row.get("end")),
                "url": BASE + "ntnu_event.php?event=" + key,
            }
    # An empty array is valid. A new, unrecognised schema must not erase cached events.
    if rows and not events:
        raise ValueError
    return list(events.values())


class Chirpy:
    """One cache per Flask app. Leave Waitress workers available for the forest."""

    def __init__(self):
        self._lock = Lock()
        self._cache = {}
        self._pending = set()
        self._retry = {}

    def _fallback(self, feed):
        cached = self._cache.get(feed)
        if cached and monotonic() - cached[0] < MAX_AGE:
            return {**cached[1], "stale": True}
        raise Problem("暫時無法取得師大活動，請稍後再試。", 503)

    def get(self, feed):
        if feed not in FEEDS:
            raise Problem("請選擇有效的師大活動分類。")
        with self._lock:
            now = monotonic()
            cached = self._cache.get(feed)
            if cached and now - cached[0] < FRESH:
                return cached[1]
            if feed in self._pending or len(self._pending) >= 2 or now < self._retry.get(feed, 0):
                return self._fallback(feed)
            self._pending.add(feed)

        try:
            events = _fetch(feed)
            updated = datetime.now(timezone.utc).isoformat(timespec="seconds")
            result = {"feed": feed, "updatedAt": updated, "stale": False, "events": events}
            with self._lock:
                self._cache[feed] = (monotonic(), result)
            return result
        except (OSError, HTTPException, TypeError, ValueError, RecursionError, AssertionError):
            with self._lock:
                self._retry[feed] = monotonic() + 10
                return self._fallback(feed)
        finally:
            with self._lock:
                self._pending.remove(feed)

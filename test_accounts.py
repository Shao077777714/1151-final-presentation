"""Run with the project's Python environment: python -m unittest test_accounts."""
import secrets
import sqlite3
import tempfile
import unittest
from datetime import timedelta
from pathlib import Path
from uuid import uuid4
from contextlib import closing

from forest_store import today
from server import create_app


class AccountsTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name)/"forest.sqlite3"
        self.app = create_app(self.path)
        self.alice, self.birch = self.app.test_client(), self.app.test_client()
        self.password = secrets.token_urlsafe(24)
        self.a = self.register(self.alice, "a")
        self.b = self.register(self.birch, "b")

    def post(self, client, path, body, uid=""):
        return client.post("/api/"+path, json=body, headers={"X-Forest-Request": "1", "X-Forest-User": uid})

    def register(self, client, name):
        response = self.post(client, "register", {
                             "email": name+"@example.invalid", "password": self.password, "nickname": "旅人"+name})
        self.assertEqual(response.status_code, 200)
        return response.json["user"]["id"]

    def load(self, client, uid):
        r = client.get("/api/forest", headers={"X-Forest-User": uid})
        self.assertEqual(r.status_code, 200)
        return r.json["data"]

    def test_account_boundaries_and_reopen(self):
        diary = {"action": "diary-add",
                 "id": str(uuid4()), "date": today().isoformat(), "text": "虛構私人日記", "mood": "平靜"}
        self.assertEqual(self.post(self.alice, "forest", diary, self.a).status_code, 200)
        self.assertEqual(self.post(self.alice, "profile", {
                         "nickname": "月光", "mood": "期待"}, self.a).status_code, 200)
        self.assertEqual(self.load(self.birch, self.b)["diary"], [])
        for action in ("diary-edit", "diary-delete"):
            r = self.post(self.birch, "forest", {**diary, "action": action, "revision": 1}, self.b)
            self.assertEqual(r.status_code, 409)
        self.assertEqual(self.post(self.birch, "forest", diary, self.a).status_code, 412)
        self.assertEqual(self.post(self.alice, "logout", {}, self.a).status_code, 200)
        self.assertEqual(self.alice.get("/api/forest").status_code, 401)
        fresh = create_app(self.path).test_client()
        user = self.post(fresh, "login", {"email": "A@EXAMPLE.INVALID",
                         "password": self.password}).json["user"]
        self.assertEqual((user["nickname"], user["mood"]), ("月光", "期待"))
        self.assertEqual(self.load(fresh, self.a)["diary"][0]["text"], diary["text"])
        self.assertEqual(self.post(fresh, "diary/import", diary, self.a).status_code, 200)
        self.assertEqual(len(self.load(fresh, self.a)["diary"]), 1)

    def test_shared_activity_and_private_bookings(self):
        def save(client, uid, action, **fields):
            return self.post(client, "forest", {"id": str(uuid4()), "action": action, **fields}, uid)
        self.assertEqual(save(self.alice, self.a, "star", mood="開心", text="虛構星星").status_code, 200)
        meal = str(uuid4())
        self.assertEqual(save(self.alice, self.a, "meal", id=meal, title="虛構飯桌", kind="臨時飯局",
                              where="校園餐廳", capacity=2, date=today().isoformat(), time="12:00").status_code, 200)
        self.assertEqual(save(self.birch, self.b, "join", id=meal).status_code, 200)
        self.assertEqual(self.load(self.alice, self.a)["meals"][0]["others"], 1)
        state = self.load(self.birch, self.b)
        self.assertEqual(state["stars"][0]["author"], "匿名旅人")
        self.assertNotIn("email", state["stars"][0])
        when = today()+timedelta(days=1)
        while when.weekday() >= 5:
            when += timedelta(days=1)
        slot = {"mentor": "榆木導師", "date": when.isoformat(), "time": "10:00"}
        self.assertEqual(save(self.alice, self.a, "book", **slot).status_code, 200)
        self.assertEqual(save(self.birch, self.b, "book", **slot).status_code, 409)
        self.assertEqual(self.load(self.birch, self.b)["booking"], [{**slot, "mine": False}])

    def test_invalid_session_and_credentials(self):
        with closing(sqlite3.connect(self.path)) as conn:
            hashed = conn.execute("SELECT password_hash FROM users WHERE id=?",
                                  (self.a,)).fetchone()[0]
            self.assertTrue(hashed.startswith("scrypt:"))
            self.assertNotIn(self.password, hashed)
        cookie = self.alice.get_cookie("forest_session")
        self.assertTrue(cookie.http_only)
        self.assertEqual(cookie.same_site, "Lax")
        self.assertEqual(self.app.test_client().get("/api/forest").status_code, 401)
        self.assertEqual(self.alice.post(
            "/api/profile", json={"nickname": "x", "mood": "開心"}).status_code, 403)
        self.assertEqual(self.post(self.birch, "login", {
                         "email": "a@example.invalid", "password": "incorrect"}).status_code, 400)
        self.assertEqual(self.post(self.birch, "register", {
                         "email": "new@example.invalid", "password": "short", "nickname": "新旅人"}).status_code, 400)

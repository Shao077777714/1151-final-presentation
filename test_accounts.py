"""Run with the project's Python environment: python -m unittest test_accounts."""
import secrets
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import timedelta
from pathlib import Path
from uuid import uuid4

from forest_store import CATALOG, DEFAULT_ITEMS, today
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

    def add_star(self):
        star_id = str(uuid4())
        result = self.post(self.alice, "forest", {
            "id": star_id, "action": "star", "text": "測試星光", "mood": "平靜"
        }, self.a)
        self.assertEqual(result.status_code, 200)
        return star_id

    def test_star_replies_are_anonymous_and_rewarded_once(self):
        star = self.add_star()
        def reply(client, uid, text, **overrides):
            return self.post(client, "forest", {
                "action": "reply", "id": str(uuid4()), "starId": star, "text": text, **overrides
            }, uid)

        own = reply(self.alice, self.a, "星星作者的回覆").json["data"]
        self.assertTrue(own["stars"][0]["mine"])
        self.assertEqual(own["personal"]["coins"], 0)
        self.assertEqual(reply(self.birch, self.b, "  ").status_code, 400)
        self.assertEqual(reply(self.birch, self.b, "星" * 181).status_code, 400)
        self.assertEqual(reply(self.birch, self.b, "測試", starId=str(uuid4())).status_code, 404)
        self.assertEqual(self.load(self.birch, self.b)["personal"]["coins"], 0)
        reply_id = str(uuid4())
        for _ in range(2):
            data = reply(self.birch, self.b, "另一位旅人的回覆", id=reply_id, reward=999).json["data"]
            self.assertEqual(data["personal"]["coins"], 5)
            self.assertEqual(len(data["stars"][0]["replies"]), 2)
            self.assertFalse(data["stars"][0]["mine"])
            self.assertTrue(data["stars"][0]["replies"][1]["mine"])
        self.assertEqual(reply(self.birch, self.b, "不同內容", id=reply_id).status_code, 409)
        self.assertEqual(reply(self.alice, self.a, "另一位旅人的回覆", id=reply_id).status_code, 409)
        self.assertEqual(reply(self.birch, self.b, "再次留言").json["data"]["personal"]["coins"], 5)
        self.assertEqual(reply(self.birch, self.b, "新的星星", starId=self.add_star()).json["data"]["personal"]["coins"], 10)
        owner_data = self.load(self.alice, self.a)
        replies = owner_data["stars"][1]["replies"]
        self.assertEqual([r["mine"] for r in replies], [True, False, False])
        self.assertEqual(set(replies[1]), {"id", "text", "at", "mine"})
        self.assertEqual(owner_data["personal"]["coins"], 0)

    def test_concurrent_replies_and_purchases_persist(self):
        def send_as_birch(command):
            # Simulate a separate tab/connection for each request, with the same session.
            client = self.app.test_client()
            client.set_cookie("forest_session", self.birch.get_cookie("forest_session").value)
            return self.post(client, "forest", command, self.b)

        item = min((x for x in CATALOG.values() if x["price"] > 0), key=lambda x: x["price"])
        equip = {"action": "equip", "item": item["id"], "price": 0, "coins": 999}
        self.assertEqual(send_as_birch(equip).status_code, 409)
        self.assertEqual(send_as_birch({**equip, "item": "unknown"}).status_code, 404)
        empty = self.load(self.birch, self.b)["personal"]
        self.assertEqual(empty["coins"], 0)
        self.assertEqual(set(empty["owned"]), set(DEFAULT_ITEMS.values()))
        self.assertEqual(empty["equipped"], DEFAULT_ITEMS)

        funds = 0
        while funds < item["price"]:
            star = self.add_star()
            commands = [{"action": "reply", "id": str(uuid4()), "text": "星光留言", "starId": star} for _ in range(2)]
            with ThreadPoolExecutor(max_workers=2) as pool:
                self.assertEqual([r.status_code for r in pool.map(send_as_birch, commands)], [200, 200])
            funds += 5
            self.assertEqual(self.load(self.birch, self.b)["personal"]["coins"], funds)

        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual([r.status_code for r in pool.map(send_as_birch, [equip, equip])], [200, 200])
        saved = self.load(self.birch, self.b)["personal"]
        self.assertEqual(saved["coins"], funds - item["price"])
        self.assertEqual(saved["owned"].count(item["id"]), 1)
        self.assertEqual(saved["equipped"][item["category"]], item["id"])
        self.assertEqual(self.load(self.alice, self.a)["personal"], empty)
        self.assertEqual(send_as_birch({**equip, "item": DEFAULT_ITEMS[item["category"]]}).status_code, 200)
        self.assertEqual(send_as_birch(equip).json["data"]["personal"], saved)
        fresh = create_app(self.path).test_client()
        self.assertEqual(self.post(fresh, "login", {
            "email": "b@example.invalid", "password": self.password
        }).status_code, 200)
        self.assertEqual(self.load(fresh, self.b)["personal"], saved)

    def test_competing_purchases_cannot_spend_the_same_coins(self):
        items = [x for x in CATALOG.values() if x["price"] == 5][:2]
        self.assertEqual(len(items), 2)
        self.assertEqual(self.post(self.birch, "forest", {
            "action": "reply", "id": str(uuid4()), "starId": self.add_star(), "text": "測試回覆"
        }, self.b).status_code, 200)

        def purchase(item):
            client = self.app.test_client()
            client.set_cookie("forest_session", self.birch.get_cookie("forest_session").value)
            return self.post(client, "forest", {"action": "equip", "item": item["id"]}, self.b)

        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(purchase, items))
        self.assertEqual(sorted(r.status_code for r in responses), [200, 409])
        state = self.load(self.birch, self.b)["personal"]
        self.assertEqual(state["coins"], 0)
        for item, response in zip(items, responses):
            self.assertEqual(item["id"] in state["owned"], response.status_code == 200)

    def test_collection_tiers_and_independent_equipment_slots(self):
        collection = [item for item in CATALOG.values() if item.get("collection")]
        self.assertEqual(len(collection), 100)
        self.assertEqual(len({item["name"] for item in collection}), 100)
        slots = {"background": "whale", "accessory": "bunny", "decor": "tent", "effect": "sparkler"}
        for slot, item in slots.items():
            self.assertEqual({x["price"] for x in collection if x["category"] == slot}, {5, 10, 15})
            equip = {"action": "equip", "item": item, "price": 0}
            for _ in range(CATALOG[item]["price"] // 5):
                self.assertEqual(self.post(self.birch, "forest", equip, self.b).status_code, 409)
                reply = {"action": "reply", "id": str(uuid4()), "starId": self.add_star(), "text": "測試回信"}
                self.assertEqual(self.post(self.birch, "forest", reply, self.b).status_code, 200)
            response = self.post(self.birch, "forest", equip, self.b)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json["data"]["personal"]["equipped"][slot], item)
            self.assertEqual(response.json["data"]["personal"]["coins"], 0)
        state = self.load(self.birch, self.b)["personal"]
        self.assertEqual(state["coins"], 0)
        self.assertEqual(state["equipped"], {**DEFAULT_ITEMS, **slots})
        self.assertEqual(self.load(self.alice, self.a)["personal"]["equipped"], DEFAULT_ITEMS)

    def test_owned_items_keep_their_original_cost_after_a_price_change(self):
        reply = {"action": "reply", "id": str(uuid4()), "starId": self.add_star(), "text": "測試回信"}
        self.assertEqual(self.post(self.birch, "forest", reply, self.b).status_code, 200)
        with closing(sqlite3.connect(self.path)) as db:
            db.execute("INSERT INTO wardrobe_purchases(owner,item,paid) VALUES(?,?,?)", (self.b, "whale", 5))
            db.commit()
        self.assertGreater(CATALOG["whale"]["price"], 5)
        response = self.post(self.birch, "forest", {"action": "equip", "item": "whale"}, self.b)
        self.assertEqual(response.status_code, 200)
        personal = response.json["data"]["personal"]
        self.assertEqual(personal["coins"], 0)
        self.assertEqual(personal["equipped"]["background"], "whale")

    def test_previous_database_gets_new_tables_and_keeps_stars(self):
        star = self.add_star()
        # Recreate the schema state of a previously installed forest, in this test's temporary DB.
        with closing(sqlite3.connect(self.path)) as db:
            db.executescript("DROP TABLE wardrobe_equipped; DROP TABLE wardrobe_purchases; DROP TABLE star_replies;")
        fresh = create_app(self.path).test_client()
        fresh.set_cookie("forest_session", self.alice.get_cookie("forest_session").value)
        data = self.load(fresh, self.a)
        self.assertEqual(data["stars"][0]["id"], star)
        self.assertEqual(data["stars"][0]["replies"], [])
        self.assertEqual(data["personal"]["equipped"], DEFAULT_ITEMS)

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

"""Personal decoration placement through the same API the forest uses."""
import secrets
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from forest_store import DECOR_LAYOUT
from server import create_app


class DecorTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "forest.sqlite3"
        self.app = create_app(self.path)
        self.client = self.register("spruce")
        # Supply two old purchases independently of the current shop prices.
        with closing(sqlite3.connect(self.path)) as db, db:
            owner = self.client.environ_base["HTTP_X_FOREST_USER"]
            db.executemany("INSERT INTO wardrobe_purchases(owner,item,paid) VALUES(?,?,0)",
                           [(owner, "lanterns"), (owner, "swing")])
        self.equip("lanterns")

    def register(self, nickname):
        client = self.app.test_client()
        client.environ_base["HTTP_X_FOREST_REQUEST"] = "1"
        response = client.post("/api/register", json={
            "email": nickname + "@example.invalid", "nickname": nickname, "password": secrets.token_urlsafe(24)
        })
        self.assertEqual(response.status_code, 200)
        client.environ_base["HTTP_X_FOREST_USER"] = response.json["user"]["id"]
        return client

    def equip(self, item):
        r = self.client.post("/api/forest", json={"action": "equip", "item": item})
        self.assertEqual(r.status_code, 200)

    def move(self, x, y, item="lanterns", client=None):
        return (client or self.client).post("/api/forest", json={
            "action": "move-decor", "item": item, "x": x, "y": y
        })

    def personal(self, client=None):
        return (client or self.client).get("/api/forest").json["data"]["personal"]

    def test_positions_survive_upgrade_reequip_and_restart_without_charges(self):
        with closing(sqlite3.connect(self.path)) as db:
            db.execute("DROP TABLE decor_positions")
        create_app(self.path)
        original = self.personal()
        self.assertEqual(original["decorPositions"], {})
        self.assertEqual(self.move(800, 800).status_code, 200)
        self.assertEqual(self.move(810, 805).status_code, 200)
        self.equip("swing")
        self.assertEqual(self.move(830, 820, "swing").status_code, 200)
        self.equip("lanterns")
        fresh = create_app(self.path).test_client()
        fresh.set_cookie("forest_session", self.client.get_cookie("forest_session").value)
        fresh.environ_base["HTTP_X_FOREST_USER"] = self.client.environ_base["HTTP_X_FOREST_USER"]
        self.assertEqual(self.personal(fresh), {**original, "decorPositions": {
            "lanterns": {"x": 810, "y": 805}, "swing": {"x": 830, "y": 820}
        }})

    def test_only_the_currently_equipped_item_of_the_signed_in_owner_can_move(self):
        self.assertEqual(self.move(800, 800).status_code, 200)
        saved = self.personal()
        other = self.register("fir")
        self.assertEqual(self.personal(other)["decorPositions"], {})
        self.assertEqual(self.move(810, 810, client=other).status_code, 409)
        other.environ_base["HTTP_X_FOREST_USER"] = self.client.environ_base["HTTP_X_FOREST_USER"]
        self.assertEqual(self.move(810, 810, client=other).status_code, 412)
        guest = self.app.test_client()
        guest.environ_base["HTTP_X_FOREST_REQUEST"] = "1"
        self.assertEqual(self.move(810, 810, client=guest).status_code, 401)
        for item in ("swing", "traveler", "unknown"):
            self.assertEqual(self.move(810, 810, item).status_code, 409)
        self.assertEqual(self.personal(), saved)
        self.equip("none")
        self.assertEqual(self.move(810, 810).status_code, 409)
        self.assertEqual(self.move(810, 810, "none").status_code, 409)

    def test_invalid_ground_and_overlap_keep_the_previous_position(self):
        self.assertEqual(self.move(800, 800).status_code, 200)
        saved = self.personal()
        for x, y in [(0, 0), (800, 50), (800.5, 800), (800, "800"), (None, 800), (True, 800)]:
            with self.subTest(x=x, y=y):
                self.assertEqual(self.move(x, y).status_code, 400)
        # Try to cover each of the eight destinations with a base on the plaza
        # where possible. The treehouse is entirely outside the plaza.
        for x, y in [(482, 630), (1056, 650), (1206, 675), (380, 710),
                     (780, 600), (360, 580), (1254, 590), (1092, 194)]:
            with self.subTest(landmark=(x, y)):
                self.assertEqual(self.move(x, y).status_code, 400)
        # The base can be clear while the top of the decoration covers the shop.
        bottom = DECOR_LAYOUT["blocked"]["shop"][3]
        touching = bottom + DECOR_LAYOUT["anchor"]
        self.assertEqual(self.move(482, touching - 1).status_code, 400)
        self.assertEqual(self.personal(), saved)
        self.assertEqual(self.move(482, touching).status_code, 200)

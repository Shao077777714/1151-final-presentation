"""Shared school lunch tables, using only temporary data and fictitious accounts."""
import secrets
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from threading import Barrier
from uuid import uuid4

from forest_store import today
from server import create_app


class MealTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "forest.sqlite3"
        self.app = create_app(self.path)
        self.host = self.register("juniper")
        self.meal = {"action": "meal", "id": str(uuid4()), "title": "午休讀書會",
                     "kind": "臨時飯局", "date": today().isoformat(), "time": "12:30",
                     "where": "學餐", "capacity": 2}

    def register(self, name):
        client = self.app.test_client()
        client.environ_base["HTTP_X_FOREST_REQUEST"] = "1"
        response = client.post("/api/register", json={
            "email": name + "@example.invalid", "nickname": name, "password": secrets.token_urlsafe(24)
        })
        self.assertEqual(response.status_code, 200)
        client.environ_base["HTTP_X_FOREST_USER"] = response.json["user"]["id"]
        return client

    def tables(self, client, **fields):
        response = (client.post("/api/forest", json=fields) if fields else client.get("/api/forest"))
        self.assertEqual(response.status_code, 200)
        return response.json["data"]["meals"]

    def reopen(self):
        self.app = create_app(self.path)
        client = self.app.test_client()
        client.set_cookie("forest_session", self.host.get_cookie("forest_session").value)
        client.environ_base.update(self.host.environ_base)
        self.host = client

    def test_host_is_pseudonymous_and_independent_of_seats(self):
        other = self.register("willow")
        guest_id = other.environ_base["HTTP_X_FOREST_USER"]
        own, = self.tables(self.host, **self.meal, host="假名", mine=False, owner=guest_id, description="交流書單")
        self.assertRegex(own["host"], r"^旅人 \d{3,}$")
        self.assertIs(own["mine"], True)
        self.assertIs(own["joined"], True)
        self.assertEqual(own["others"], 0)
        guest, = self.tables(other)
        self.assertEqual(guest, {**own, "mine": False, "joined": False, "others": 1})
        for private in ("juniper", "@example.invalid", self.host.environ_base["HTTP_X_FOREST_USER"], guest_id):
            self.assertNotIn(private, str(guest))

        left = {**own, "joined": False}
        for _ in range(2):
            self.assertEqual(self.tables(self.host, action="leave", id=own["id"]), [left])
        self.assertEqual(self.tables(other, action="join", id=own["id"]), [{**guest, "joined": True, "others": 0}])
        self.assertEqual(self.tables(self.host), [{**left, "others": 1}])
        new, first = self.tables(other, **{**self.meal, "id": str(uuid4())})
        self.assertNotEqual(new["host"], first["host"])
        self.assertIs(first["mine"], False)

    def test_upgrade_and_restart_preserve_seats_descriptions_and_order(self):
        original, = self.tables(self.host, **self.meal)
        self.assertEqual(original["description"], "")
        # Reproduce the previous schema with an existing meal and its seat.
        with closing(sqlite3.connect(self.path)) as db:
            db.execute("DROP TABLE meal_descriptions")
            db.execute("DROP TABLE meal_hosts")
        self.reopen()
        self.assertEqual(self.tables(self.host), [original])
        blank, _ = self.tables(self.host, **{**self.meal, "id": str(uuid4()), "description": " \n "})
        self.assertEqual(blank["description"], "")
        note = "午休交流" * 40
        latest, second, first = self.tables(self.host, **{
            **self.meal, "id": str(uuid4()), "kind": "固定午餐桌", "capacity": 20, "description": " " + note + "\n"
        })
        self.assertEqual(latest["description"], note)
        self.assertEqual(latest["host"], original["host"])
        self.assertEqual([second, first], [blank, original])
        self.reopen()
        self.assertEqual(self.tables(self.host), [latest, blank, original])

    def test_invalid_meals_leave_no_partial_records(self):
        invalid = [{"description": value} for value in (None, False, 10, [], {}, "字" * 161)]
        invalid += [{"capacity": value} for value in (1, 21, 2.5, "2", True)]
        invalid += [{"title": "  "}, {"where": ""}, {"time": "30:00"}, {"kind": "其他"}, {"date": ""}]
        for fields in invalid:
            with self.subTest(fields=fields):
                response = self.host.post("/api/forest", json={**self.meal, **fields})
                self.assertEqual(response.status_code, 400)
        self.assertEqual(self.tables(self.host), [])
        self.assertEqual(len(self.tables(self.host, **self.meal)), 1)

    def test_last_seat_is_atomic_and_cannot_be_counted_twice(self):
        self.tables(self.host, **self.meal)
        join = {"action": "join", "id": self.meal["id"]}
        self.assertEqual(self.host.post("/api/forest", json=join).status_code, 409)
        guests = [self.register("willow"), self.register("maple")]
        start = Barrier(2, timeout=5)

        def request_seat(client):
            start.wait()
            return client.post("/api/forest", json=join).status_code

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(request_seat, guests))
        self.assertCountEqual(results, [200, 409])
        winner, loser = guests[results.index(200)], guests[results.index(409)]
        self.assertEqual(self.tables(winner)[0]["others"], 1)
        self.assertEqual(self.tables(loser)[0]["others"], 2)
        for _ in range(2):
            self.assertEqual(self.tables(winner, action="leave", id=join["id"])[0]["others"], 1)
        self.assertIs(self.tables(loser, **join)[0]["joined"], True)
        self.assertEqual(self.tables(self.host)[0]["others"], 1)

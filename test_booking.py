"""Appointment notes use a temporary database and fictitious accounts."""
import secrets
import sqlite3
import tempfile
import unittest
from contextlib import closing
from datetime import date
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from forest_store import MENTORS, SLOTS
from school_store import change_school_role
from server import create_app


class BookingNotesTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "forest.sqlite3"
        self.app = create_app(self.path)
        self.student = self.register("juniper")
        clock = patch("forest_store.today", return_value=date(2026, 12, 17))
        clock.start()
        self.addCleanup(clock.stop)
        self.slot = {"mentor": MENTORS[0], "date": "2026-12-18", "time": SLOTS[0]}

    def register(self, name):
        client = self.app.test_client()
        client.environ_base["HTTP_X_FOREST_REQUEST"] = "1"
        response = client.post("/api/register", json={
            "email": name + "@example.invalid", "nickname": name, "password": secrets.token_urlsafe(24)
        })
        self.assertEqual(response.status_code, 200)
        client.environ_base["HTTP_X_FOREST_USER"] = response.json["user"]["id"]
        return client

    def book(self, client, **fields):
        return client.post("/api/forest", json={"action": "book", "id": str(uuid4()), **self.slot, **fields})

    def reopen(self):
        fresh = create_app(self.path).test_client()
        fresh.set_cookie("forest_session", self.student.get_cookie("forest_session").value)
        fresh.environ_base.update(self.student.environ_base)
        self.student = fresh

    def test_existing_bookings_and_optional_notes_survive_upgrade_and_restart(self):
        self.assertEqual(self.book(self.student).status_code, 200)
        with closing(sqlite3.connect(self.path)) as db:
            db.execute("DROP TABLE booking_notes")
        self.reopen()
        before = {**self.slot, "mine": True}
        self.assertEqual(self.student.get("/api/forest").json["data"]["booking"], [before])
        self.assertEqual(self.book(self.student, time=SLOTS[1], summary="  \n ").status_code, 200)
        note = "討論課表" * 30
        result = self.book(self.student, time=SLOTS[2], summary="  " + note + "\n")
        expected = [{**before, "time": SLOTS[2], "summary": note}, {**before, "time": SLOTS[1]}, before]
        self.assertEqual(result.json["data"]["booking"], expected)
        self.reopen()
        self.assertEqual(self.student.get("/api/forest").json["data"]["booking"], expected)

    def test_notes_are_private_even_for_school_staff(self):
        other = self.register("willow")
        note = "想一起整理社團時間表"
        self.assertEqual(self.book(self.student, summary=note).status_code, 200)
        public = [{**self.slot, "mine": False}]
        self.assertEqual(other.get("/api/forest").json["data"]["booking"], public)
        with closing(sqlite3.connect(self.path)) as db, db:
            change_school_role(db, "willow@example.invalid", True)
        self.assertEqual(other.get("/api/forest").json["data"]["booking"], public)
        staff = other.get("/api/school").json
        self.assertEqual(staff["booking"], [self.slot])
        self.assertNotIn(note, str(staff))
        self.assertEqual(self.student.get("/api/forest").json["data"]["booking"],
                         [{**self.slot, "mine": True, "summary": note}])

    def test_bad_summary_and_occupied_slot_leave_no_extra_records(self):
        for invalid in [None, False, 10, [], {}, "事" * 121]:
            with self.subTest(summary=invalid):
                self.assertEqual(self.book(self.student, summary=invalid).status_code, 400)
        self.assertEqual(self.student.get("/api/forest").json["data"]["booking"], [])
        self.assertEqual(self.book(self.student, summary="預約內容").status_code, 200)
        self.assertEqual(self.book(self.register("maple"), summary="另一筆").status_code, 409)
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM bookings").fetchone()[0], 1)
            self.assertEqual(db.execute("SELECT summary FROM booking_notes").fetchall(), [("預約內容",)])

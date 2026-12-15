"""Run with python -m unittest test_school. All records use a temporary SQLite file."""
import os
import secrets
import sqlite3
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, redirect_stderr, redirect_stdout
from datetime import date, datetime, timedelta
from io import StringIO
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from forest_store import MENTORS, SLOTS
from school_store import change_school_role
from server import create_app, main

ANNOUNCEMENT = {
    "action": "publish", "title": "圖書館延長開放", "text": "期末考週延長一小時。",
    "category": "服務", "pinned": False,
}


class SchoolTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "test.sqlite3"
        self.app = create_app(self.path)
        self.secret = secrets.token_urlsafe(24)
        self.staff, self.student = self.app.test_client(), self.app.test_client()
        self.register(self.staff, "staff")
        self.register(self.student, "student")
        with closing(sqlite3.connect(self.path)) as conn, conn:
            change_school_role(conn, "staff@example.invalid", True)
        # Keep the calendar deterministic, including the weekend and 14-day boundary.
        clock = patch("forest_store.today", return_value=date(2026, 12, 15))
        clock.start()
        self.addCleanup(clock.stop)

    def register(self, client, name):
        response = client.post("/api/register", headers={"X-Forest-Request": "1"}, json={
            "email": name + "@example.invalid", "nickname": name, "password": self.secret, "isSchool": True
        })
        self.assertEqual(response.status_code, 200)
        self.assertIs(response.json["user"]["isSchool"], False)
        client.environ_base["HTTP_X_FOREST_USER"] = response.json["user"]["id"]

    @staticmethod
    def post(client, path, body):
        return client.post("/api/" + path, json=body, headers={"X-Forest-Request": "1"})

    def school(self, body):
        return self.post(self.staff, "school", body)

    def student_action(self, action, **fields):
        return self.post(self.student, "forest", {"id": str(uuid4()), "action": action, **fields})

    def cli(self, flag, email):
        with (
            patch.dict(os.environ, FOREST_DB=str(self.path)),
            patch.object(sys, "argv", ["server.py", flag, email]),
            redirect_stdout(StringIO()),
            redirect_stderr(StringIO()),
        ):
            main()

    def test_authority_follows_verified_account_and_cli(self):
        guest = self.app.test_client()
        self.assertEqual(guest.get("/api/school").status_code, 401)
        self.assertEqual(self.post(guest, "school", ANNOUNCEMENT).status_code, 401)
        self.assertEqual(self.student.get("/api/school").status_code, 403)
        for action in ("publish", "edit", "withdraw", "feedback", "schedule", "send-letter"):
            self.assertEqual(self.post(self.student, "school", {"action": action}).status_code, 403)
        self.assertEqual(self.student_action("publish").status_code, 400)
        self.assertEqual(self.staff.post("/api/school", json=ANNOUNCEMENT).status_code, 403)
        self.assertEqual(self.staff.get("/api/school", headers={"X-Forest-User": "wrong"}).status_code, 412)
        profile = self.post(self.student, "profile", {"nickname": "新暱稱", "mood": "平靜", "isSchool": True})
        self.assertIs(profile.json["user"]["isSchool"], False)
        with self.assertRaises(SystemExit):
            self.cli("--grant-school", "unregistered@example.invalid")
        self.cli("--grant-school", "STUDENT@example.invalid")
        self.assertIs(self.student.get("/api/session").json["user"]["isSchool"], True)
        self.assertEqual(self.student.get("/api/school").status_code, 200)
        self.cli("--revoke-school", "student@example.invalid")
        self.assertIs(self.student.get("/api/session").json["user"]["isSchool"], False)
        self.assertEqual(self.post(self.student, "school", ANNOUNCEMENT).status_code, 403)
        self.assertEqual(guest.get("/api/notices").json, {"notices": []})

    def test_anonymous_mail_and_public_responses(self):
        self.student_action("diary-add", date="2026-12-15", text="測試用私人日記", mood="平靜")
        self.student_action("star", text="測試用星星", mood="平靜")
        self.student_action("idea", text="第一封來信")
        idea = str(uuid4())
        self.student_action("idea", id=idea, text="希望增加路燈", status="已完成", reply="忽略")
        self.student_action("vote", id=idea)
        view = self.staff.get("/api/school").json
        self.assertEqual(set(view), {"ideas", "notices", "booking", "availability", "sent"})
        self.assertEqual(view["ideas"][0], {
            "id": idea, "text": "希望增加路燈", "votes": 1, "status": "待處理", "reply": ""
        })
        self.assertNotIn("student", str(view))
        self.assertNotIn(self.student.environ_base["HTTP_X_FOREST_USER"], str(view))
        self.assertNotIn("測試用", str(view))
        answer = {"action": "feedback", "id": idea, "status": "處理中", "reply": "  已通知總務處。  "}
        for change in ({"status": "錯誤狀態"}, {"reply": "字" * 401}, {"reply": 1}):
            self.assertEqual(self.school({**answer, **change}).status_code, 400)
        self.assertEqual(self.school({**answer, "id": str(uuid4())}).status_code, 404)
        self.assertEqual(self.school(answer).json["ideas"][0]["reply"], "已通知總務處。")
        answer.update(status="已完成", reply="已加裝。")
        response = self.school(answer).json["ideas"][0]
        student_view = self.student.get("/api/forest").json["data"]["ideas"]
        self.assertEqual(student_view[0], {**response, "voted": True})
        self.assertEqual(student_view[0]["status"], "已完成")
        self.assertEqual(student_view[1]["status"], "待處理")

    def test_notices_persist_and_are_read_only_for_guests(self):
        board = self.app.test_client()
        first = self.school({**ANNOUNCEMENT, "pinned": True}).json["notices"][0]
        self.assertEqual(set(first), {"id", "title", "text", "category", "pinned", "at"})
        self.assertEqual(datetime.fromisoformat(first["at"]).utcoffset(), timedelta())
        response = board.post("/api/notices", json=ANNOUNCEMENT, headers={"X-Forest-Request": "1"})
        self.assertEqual(response.status_code, 405)
        second = self.school({**ANNOUNCEMENT, "title": "運動會"}).json["notices"][1]
        self.assertEqual(board.get("/api/notices").json["notices"], [first, second])
        edited = {**ANNOUNCEMENT, "id": first["id"], "action": "edit", "category": "校務"}
        self.assertEqual(self.school(edited).json["notices"], [second, {**first, "pinned": False, "category": "校務"}])
        fresh = create_app(self.path).test_client()
        profile = self.post(fresh, "login", {"email": "staff@example.invalid", "password": self.secret}).json["user"]
        self.assertIs(profile["isSchool"], True)
        self.assertEqual(fresh.get("/api/notices").json, board.get("/api/notices").json)
        self.assertEqual(self.school({"action": "withdraw", "id": first["id"]}).json["notices"], [second])
        self.assertEqual(self.school(edited).status_code, 404)
        self.assertEqual(board.get("/api/notices").json, {"notices": [second]})

    def test_reject_invalid_notices(self):
        for change in ({"title": "  "}, {"text": ""}, {"title": "字"*61}, {"text": "字"*1201},
                       {"pinned": 1}, {"category": "其他"}, {"action": "grant-school"}):
            self.assertEqual(self.school({**ANNOUNCEMENT, **change}).status_code, 400)
        self.assertEqual(self.staff.get("/api/notices").json, {"notices": []})

    def test_letters_are_private_to_the_sender_and_recipient(self):
        other = self.app.test_client()
        self.register(other, "other")
        self.cli("--grant-school", "other@example.invalid")
        command = {"action": "send-letter", "email": "STUDENT@example.invalid", "title": "約談通知",
                   "text": "虛構的個別提醒", "sender": "忽略", "read": True}
        sent = self.school(command).json["sent"][0]
        self.assertEqual(set(sent), {"id", "title", "text", "email", "at", "read"})
        self.assertEqual(sent["email"], "student@example.invalid")
        self.assertIs(sent["read"], False)
        self.post(self.staff, "profile", {"nickname": "新名稱", "mood": "平靜"})
        inbox = self.student.get("/api/forest").json["data"]["letters"]
        received = {key: value for key, value in sent.items() if key != "email"}
        self.assertEqual(inbox, [{**received, "sender": "staff"}])
        self.assertEqual(other.get("/api/school").json["sent"], [])
        self.assertEqual(self.app.test_client().get("/api/notices").json["notices"], [])
        read = {"action": "read-letter", "id": sent["id"]}
        for stranger in (other, self.staff):
            self.assertEqual(stranger.get("/api/forest").json["data"]["letters"], [])
            self.assertEqual(self.post(stranger, "forest", read).status_code, 404)
        self.assertIs(self.staff.get("/api/school").json["sent"][0]["read"], False)
        self.assertIs(self.post(self.student, "forest", read).json["data"]["letters"][0]["read"], True)
        sent_again = self.school({**command, "title": "第二封"}).json["sent"]
        self.assertEqual(sent_again[1], {**sent, "read": True})
        fresh = create_app(self.path).test_client()
        fresh.set_cookie("forest_session", self.student.get_cookie("forest_session").value)
        fresh.environ_base.update(self.student.environ_base)
        mail = fresh.get("/api/forest").json["data"]["letters"]
        self.assertEqual([letter["sender"] for letter in mail], ["新名稱", "staff"])
        self.assertEqual([letter["read"] for letter in mail], [False, True])

    def test_invalid_letters_do_not_create_mail(self):
        command = {"action": "send-letter", "email": "student@example.invalid", "title": "提醒", "text": "提醒事項"}
        for change in ({"title": "字" * 61}, {"text": "字" * 1201}, {"title": ""}, {"text": " "}, {"email": ""}):
            self.assertEqual(self.school({**command, **change}).status_code, 400)
        self.assertEqual(self.school({**command, "email": "unknown@example.invalid"}).status_code, 404)
        self.assertEqual(self.staff.get("/api/school").json["sent"], [])
        self.assertEqual(self.student.get("/api/forest").json["data"]["letters"], [])

    def test_calendar_overrides_and_reservations(self):
        saturday = {"mentor": MENTORS[0], "date": "2026-12-19"}
        weekday = {"mentor": MENTORS[0], "date": "2026-12-16"}
        self.assertEqual(self.student_action("book", **saturday, time=SLOTS[0]).status_code, 409)
        close_day = {"action": "schedule", **weekday, "times": []}
        self.assertEqual(self.school(close_day).status_code, 200)
        self.assertEqual(self.student_action("book", **weekday, time=SLOTS[0]).status_code, 409)
        other = {**weekday, "mentor": MENTORS[1], "time": SLOTS[0]}
        self.assertEqual(self.student_action("book", **other).status_code, 200)
        schedule = {"action": "schedule", **saturday, "times": ["13:45", "09:15"]}
        upcoming = [{**weekday, "times": []}, {**saturday, "times": ["09:15", "13:45"]}]
        self.assertEqual(self.school(schedule).json["availability"], upcoming)
        reserved = {**saturday, "time": "13:45"}
        self.assertEqual(self.student_action("book", **reserved).json["data"]["availability"], upcoming)
        self.assertEqual(self.school({**schedule, "times": ["09:15"]}).status_code, 409)
        self.assertEqual(self.school({**schedule, "times": []}).status_code, 409)
        school = self.staff.get("/api/school").json
        self.assertEqual(school["booking"], [other, reserved])
        self.assertEqual(school["availability"], upcoming)
        self.assertEqual(self.school({**schedule, "times": ["13:45"]}).status_code, 200)
        self.assertEqual(self.student_action("book", **saturday, time="09:15").status_code, 409)
        self.assertEqual(self.student_action("book", **reserved).status_code, 409)
        with patch("forest_store.today", return_value=date(2026, 12, 19)):
            expired = self.staff.get("/api/school").json
            self.assertEqual(expired["availability"], [])
            self.assertEqual(expired["booking"], [])

    def test_schedule_validation_and_window(self):
        schedule = {"action": "schedule", "mentor": MENTORS[0], "date": "2026-12-29", "times": ["18:00"]}
        for times in (None, {}, True, "15:00", ["09:01", "09:01"], ["24:00"], ["10:60"], ["9:13"],
                      ["00:00", 0], [["09:30"]], [f"08:{i:02}" for i in range(25)]):
            self.assertEqual(self.school({**schedule, "times": times}).status_code, 400)
        for change in ({"mentor": "未知"}, {"date": "2026-12-30"}, {"date": "2026-12-15"}, {"date": "無效"}):
            self.assertEqual(self.school({**schedule, **change}).status_code, 400)
        self.assertEqual(self.school(schedule).status_code, 200)
        self.assertEqual(self.student_action("book", date="2026-12-29", mentor=MENTORS[0], time="18:00").status_code, 200)

    def test_simultaneous_booking_and_closure(self):
        slot = {"mentor": MENTORS[0], "date": "2026-12-16"}
        with ThreadPoolExecutor(max_workers=2) as pool:
            booking = pool.submit(self.student_action, "book", **slot, time=SLOTS[0])
            closure = pool.submit(self.school, {"action": "schedule", **slot, "times": []})
            self.assertEqual(sorted([booking.result().status_code, closure.result().status_code]), [200, 409])
        state = self.staff.get("/api/school").json
        self.assertNotEqual(bool(state["booking"]), bool(state["availability"]))

    def test_previous_database_keeps_mail_and_users(self):
        legacy = self.path.parent / "legacy.sqlite3"
        owner, idea = str(uuid4()), str(uuid4())
        with closing(sqlite3.connect(legacy)) as conn, conn:
            conn.executescript("""
                CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT UNIQUE, password_hash TEXT, nickname TEXT, mood TEXT);
                CREATE TABLE ideas (id TEXT PRIMARY KEY, owner TEXT, text TEXT);
            """)
            conn.execute("INSERT INTO users VALUES(?,?,?,?,?)", (owner, "legacy@example.invalid", "", "虛構", "平靜"))
            conn.execute("INSERT INTO ideas VALUES(?,?,?)", (idea, owner, "舊版提案"))
        app = create_app(legacy)
        client = app.test_client()
        self.register(client, "new")
        profile = client.get("/api/session").json["user"]
        self.assertIs(profile["isSchool"], False)
        mail = client.get("/api/forest").json["data"]["ideas"][0]
        self.assertEqual((mail["id"], mail["status"], mail["reply"]), (idea, "待處理", ""))

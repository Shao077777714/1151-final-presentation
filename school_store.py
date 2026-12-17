"""School-only operations. Role grants are available to the server operator via CLI."""
import json
import re
from datetime import datetime, timezone
from uuid import uuid4

from forest_store import (
    Problem,
    anonymous_ideas,
    availability,
    booking_window,
    choice,
    field,
    identifier,
    requested_day,
)

STATUSES = ("待處理", "討論中", "處理中", "已完成")
CATEGORIES = ("校務", "活動", "課程", "服務")
CLOCK = re.compile(r"(?:[01][0-9]|2[0-3]):[0-5][0-9]")


def change_school_role(db, email, grant):
    user = db.execute("SELECT id FROM users WHERE email=?", (email.strip().lower(),)).fetchone()
    if not user:
        raise Problem("找不到此帳號。請先註冊並確認信箱與帳號持有人。")
    if grant:
        db.execute("INSERT OR IGNORE INTO school_staff(user_id) VALUES(?)", (user[0],))
    else:
        db.execute("DELETE FROM school_staff WHERE user_id=?", (user[0],))


def notices(db):
    entries = db.execute("""
        SELECT id,title,text,category,at,pinned FROM notices ORDER BY pinned DESC,rowid DESC
    """)
    return [{**row, "pinned": bool(row["pinned"])} for row in entries]


def school_view(db, uid):
    bookings = db.execute("""
        SELECT mentor,date,time FROM bookings WHERE date BETWEEN ? AND ? ORDER BY date,time,mentor
    """, booking_window())
    sent = db.execute("""
        SELECT l.id,l.title,l.text,u.email,l.at,l.is_read AS read
        FROM school_letters l JOIN users u ON l.recipient_id=u.id
        WHERE l.sender_id=? ORDER BY l.rowid DESC
    """, (uid,))
    return {
        "ideas": anonymous_ideas(db),
        "notices": notices(db),
        "availability": availability(db),
        "booking": [dict(row) for row in bookings],
        "sent": [{**row, "read": bool(row["read"])} for row in sent],
    }


def save_schedule(db, obj):
    mentor, day = requested_day(obj)
    times = obj.get("times")
    if (not isinstance(times, list) or len(times) > 24
            or any(not isinstance(t, str) or not CLOCK.fullmatch(t) for t in times)
            or len(set(times)) != len(times)):
        raise Problem("請填寫最多 24 個不重複的 24 小時制時段，例如 09:30。")
    # Both schedule changes and student bookings take a write lock before checking.
    reserved = db.execute("SELECT time FROM bookings WHERE mentor=? AND date=?", (mentor, day))
    if any(row["time"] not in times for row in reserved):
        raise Problem("已預約的時段不能移除，請重新整理並保留這些時段。", 409)
    db.execute("""
        INSERT INTO mentor_days(mentor,date,times) VALUES(?,?,?)
        ON CONFLICT(mentor,date) DO UPDATE SET times=excluded.times
    """, (mentor, day, json.dumps(sorted(times))))


def save_feedback(db, obj):
    idea = identifier(obj)
    status = choice(obj.get("status"), STATUSES)
    reply = obj.get("reply", "")
    if not isinstance(reply, str) or len(reply.strip()) > 400:
        raise Problem("校方回覆請勿超過 400 字。")
    if not db.execute("SELECT 1 FROM ideas WHERE id=?", (idea,)).fetchone():
        raise Problem("找不到這封提議。", 404)
    db.execute("""
        INSERT INTO idea_feedback(idea_id,status,reply) VALUES(?,?,?)
        ON CONFLICT(idea_id) DO UPDATE SET status=excluded.status,reply=excluded.reply
    """, (idea, status, reply.strip()))


def send_letter(db, user, obj):
    title, text = field(obj, "title", 60), field(obj, "text", 1200)
    email = field(obj, "email", 254).lower()
    recipient = db.execute("SELECT id FROM users WHERE email=?", (email,)).fetchone()
    if not recipient:
        raise Problem("查無此收件帳號，請確認學生的註冊信箱。", 404)
    # Keep the teacher's name as it appeared on the day of sending.
    db.execute("""
        INSERT INTO school_letters(id,sender_id,recipient_id,sender,title,text,at) VALUES(?,?,?,?,?,?,?)
    """, (str(uuid4()), user["id"], recipient["id"], user["nickname"], title, text,
          datetime.now(timezone.utc).isoformat()))


def school_mutate(db, user, obj):
    action = obj.get("action")
    if action == "schedule":
        save_schedule(db, obj)
    elif action == "feedback":
        save_feedback(db, obj)
    elif action == "send-letter":
        send_letter(db, user, obj)
    elif action == "withdraw":
        if not db.execute("DELETE FROM notices WHERE id=?", (identifier(obj),)).rowcount:
            raise Problem("找不到這則公告。", 404)
    elif action in ("publish", "edit"):
        pinned = obj.get("pinned")
        if not isinstance(pinned, bool):
            raise Problem("請確認公告的置頂設定。")
        values = (field(obj, "title", 60), field(obj, "text", 1200),
                  choice(obj.get("category"), CATEGORIES), pinned)
        if action == "publish":
            db.execute("""
                INSERT INTO notices(id,title,text,category,pinned,at) VALUES(?,?,?,?,?,?)
            """, (str(uuid4()), *values, datetime.now(timezone.utc).isoformat()))
        else:
            changed = db.execute("""
                UPDATE notices SET title=?,text=?,category=?,pinned=? WHERE id=?
            """, (*values, identifier(obj))).rowcount
            if not changed:
                raise Problem("找不到這則公告。", 404)
    else:
        raise Problem("不支援這項校方操作。")

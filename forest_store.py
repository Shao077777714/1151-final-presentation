"""Account-owned records and the shared forest, persisted in SQLite."""
import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from uuid import UUID

MOODS = ("平靜", "開心", "期待", "低落", "疲倦")
MENTORS = ("榆木導師", "杉葉輔導員")
SLOTS = ("10:00", "13:30", "15:00")
REPLY_REWARD = 5
DEFAULT_ITEMS = {"background": "midnight", "outfit": "traveler", "decor": "none",
                 "accessory": "bare", "effect": "quiet"}
SITE = Path(__file__).resolve().parent / "site"
CATALOG = {item["id"]: item for item in json.loads((SITE / "wardrobe-catalog.json").read_text(encoding="utf-8"))}
DECOR_LAYOUT = json.loads((SITE / "decor-layout.json").read_text(encoding="utf-8"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
 nickname TEXT NOT NULL, mood TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_attempts (bucket TEXT NOT NULL, timestamp INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS attempts_by_bucket ON auth_attempts(bucket, timestamp);
CREATE TABLE IF NOT EXISTS diary (
 owner TEXT NOT NULL REFERENCES users(id), id TEXT NOT NULL, date TEXT NOT NULL,
 mood TEXT NOT NULL, text TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY(owner,id)
);
CREATE TABLE IF NOT EXISTS stars (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id), mood TEXT NOT NULL,
 text TEXT NOT NULL, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS star_replies (
 id TEXT PRIMARY KEY, star_id TEXT NOT NULL REFERENCES stars(id), owner TEXT NOT NULL REFERENCES users(id),
 text TEXT NOT NULL, at TEXT NOT NULL, reward INTEGER NOT NULL CHECK(reward >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS first_star_reward ON star_replies(owner,star_id) WHERE reward > 0;
CREATE TABLE IF NOT EXISTS wardrobe_purchases (
 owner TEXT NOT NULL REFERENCES users(id), item TEXT NOT NULL, paid INTEGER NOT NULL CHECK(paid >= 0),
 PRIMARY KEY(owner,item)
);
CREATE TABLE IF NOT EXISTS wardrobe_equipped (
 owner TEXT NOT NULL REFERENCES users(id), category TEXT NOT NULL, item TEXT NOT NULL,
 PRIMARY KEY(owner,category)
);
CREATE TABLE IF NOT EXISTS decor_positions (
 owner TEXT NOT NULL, item TEXT NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL,
 PRIMARY KEY(owner,item), FOREIGN KEY(owner,item) REFERENCES wardrobe_purchases(owner,item)
);
CREATE TABLE IF NOT EXISTS meals (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id), title TEXT NOT NULL,
 kind TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL, place TEXT NOT NULL, capacity INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS meal_hosts (
 number INTEGER PRIMARY KEY, owner TEXT UNIQUE NOT NULL REFERENCES users(id)
);
INSERT OR IGNORE INTO meal_hosts(owner) SELECT owner FROM meals GROUP BY owner ORDER BY MIN(rowid);
CREATE TABLE IF NOT EXISTS meal_descriptions (
 meal_id TEXT PRIMARY KEY REFERENCES meals(id) ON DELETE CASCADE, description TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS seats (
 meal_id TEXT NOT NULL REFERENCES meals(id), user_id TEXT NOT NULL REFERENCES users(id),
 PRIMARY KEY(meal_id,user_id)
);
CREATE TABLE IF NOT EXISTS ideas (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id), text TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS votes (
 idea_id TEXT NOT NULL REFERENCES ideas(id), user_id TEXT NOT NULL REFERENCES users(id),
 PRIMARY KEY(idea_id,user_id)
);
CREATE TABLE IF NOT EXISTS school_staff (
 user_id TEXT PRIMARY KEY REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS idea_feedback (
 idea_id TEXT PRIMARY KEY REFERENCES ideas(id), status TEXT NOT NULL, reply TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notices (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, text TEXT NOT NULL, category TEXT NOT NULL,
 at TEXT NOT NULL, pinned INTEGER NOT NULL CHECK(pinned IN (0, 1))
);
CREATE TABLE IF NOT EXISTS school_letters (
 id TEXT PRIMARY KEY, sender_id TEXT NOT NULL REFERENCES users(id),
 recipient_id TEXT NOT NULL REFERENCES users(id), sender TEXT NOT NULL,
 title TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL,
 is_read INTEGER NOT NULL DEFAULT 0 CHECK(is_read IN (0, 1))
);
CREATE INDEX IF NOT EXISTS letters_by_receiver ON school_letters(recipient_id);
CREATE INDEX IF NOT EXISTS letters_by_sender ON school_letters(sender_id);
CREATE TABLE IF NOT EXISTS bookings (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id), mentor TEXT NOT NULL,
 date TEXT NOT NULL, time TEXT NOT NULL, UNIQUE(mentor,date,time)
);
CREATE TABLE IF NOT EXISTS booking_notes (
 booking_id TEXT PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE,
 summary TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS mentor_days (
 mentor TEXT NOT NULL, date TEXT NOT NULL, times TEXT NOT NULL,
 PRIMARY KEY(mentor,date)
);
"""


class Problem(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def field(obj, key, limit):
    value = obj.get(key)
    if not isinstance(value, str) or not 0 < len(value.strip()) <= limit:
        raise Problem("請檢查必填欄位和字數。")
    return value.strip()


def choice(value, allowed):
    if value not in allowed:
        raise Problem("選項無效，請重新選擇。")
    return value


def iso_day(obj):
    try:
        return date.fromisoformat(field(obj, "date", 10)).isoformat()
    except ValueError:
        raise Problem("日期格式不正確。") from None


def identifier(obj, key="id"):
    try:
        return str(UUID(field(obj, key, 36)))
    except ValueError:
        raise Problem("資料識別碼不正確。") from None


def is_school_staff(db, uid):
    return db.execute("SELECT 1 FROM school_staff WHERE user_id=?", (uid,)).fetchone() is not None


def public_profile(db, row):
    return {"id": row["id"], "email": row["email"], "nickname": row["nickname"], "mood": row["mood"],
            "isSchool": is_school_staff(db, row["id"])}


def anonymous_ideas(db, uid=None):
    # Share the same public status and reply on both sides of the mailbox.
    # Only the student view needs a personal vote flag.
    ideas = []
    for row in db.execute("""
        SELECT i.id,i.text,COALESCE(f.status,'待處理') AS status,COALESCE(f.reply,'') AS reply,
               COUNT(v.user_id) AS votes,COUNT(CASE WHEN v.user_id=? THEN 1 END) AS voted
        FROM ideas i
        LEFT JOIN idea_feedback f ON f.idea_id=i.id
        LEFT JOIN votes v ON v.idea_id=i.id
        GROUP BY i.id ORDER BY i.rowid DESC
    """, (uid,)):
        item = dict(row)
        if uid is None:
            del item["voted"]
        else:
            item["voted"] = bool(item["voted"])
        ideas.append(item)
    return ideas


def coin_balance(db, uid):
    # Accepted replies and purchase receipts retain the value at the time of the transaction.
    return db.execute("""
        SELECT COALESCE((SELECT SUM(reward) FROM star_replies WHERE owner=? AND reward>0), 0)
             - COALESCE((SELECT SUM(paid) FROM wardrobe_purchases WHERE owner=?), 0)
    """, (uid, uid)).fetchone()[0]


def personal_space(db, uid):
    owned = list(DEFAULT_ITEMS.values())
    owned.extend(row["item"] for row in db.execute(
        "SELECT item FROM wardrobe_purchases WHERE owner=? ORDER BY rowid", (uid,)))
    equipped = DEFAULT_ITEMS.copy()
    equipped.update(dict(db.execute(
        "SELECT category,item FROM wardrobe_equipped WHERE owner=?", (uid,))))
    positions = {item: {"x": x, "y": y} for item, x, y in db.execute(
        "SELECT item,x,y FROM decor_positions WHERE owner=?", (uid,))}
    return {"coins": coin_balance(db, uid), "owned": owned, "equipped": equipped, "decorPositions": positions}


def equip(db, uid, item_id):
    item = CATALOG.get(item_id)
    if not item:
        raise Problem("找不到這件裝扮。", 404)
    price, category = item["price"], item["category"]
    if item_id != DEFAULT_ITEMS[category] and not db.execute(
        "SELECT 1 FROM wardrobe_purchases WHERE owner=? AND item=?", (uid, item_id)
    ).fetchone():
        if coin_balance(db, uid) < price:
            raise Problem("金幣不足，回覆其他旅人的星星可以賺取金幣。", 409)
        db.execute("INSERT INTO wardrobe_purchases(owner,item,paid) VALUES(?,?,?)", (uid, item_id, price))
    db.execute("""
        INSERT INTO wardrobe_equipped(owner,category,item) VALUES(?,?,?)
        ON CONFLICT(owner,category) DO UPDATE SET item=excluded.item
    """, (uid, category, item_id))


def move_decor(db, uid, obj):
    item = field(obj, "item", 64)
    if item == DEFAULT_ITEMS["decor"] or not db.execute(
        "SELECT 1 FROM wardrobe_equipped WHERE owner=? AND category='decor' AND item=?", (uid, item)
    ).fetchone():
        raise Problem("使用中的裝飾已變更，請重新選擇。", 409)
    x, y = obj.get("x"), obj.get("y")
    if type(x) is not int or type(y) is not int:
        raise Problem("請選擇有效的裝飾位置。")

    # Match inside() in paths.js. The anchor rests on the ground, but the entire
    # sprite must clear each landmark, including its upper edge and sign.
    ground = DECOR_LAYOUT["ground"]
    inside = False
    for i, (ax, ay) in enumerate(ground):
        bx, by = ground[i - 1]
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
            inside = not inside
    if not inside:
        raise Problem("請將裝飾放在森林空地上。")
    size = DECOR_LAYOUT["size"]
    top = y - DECOR_LAYOUT["anchor"]
    for left, upper, right, lower in DECOR_LAYOUT["blocked"].values():
        if x + size / 2 > left and x - size / 2 < right and top < lower and top + size > upper:
            raise Problem("裝飾與地標重疊，請換個位置。")
    db.execute("""
        INSERT INTO decor_positions(owner,item,x,y) VALUES(?,?,?,?)
        ON CONFLICT(owner,item) DO UPDATE SET x=excluded.x,y=excluded.y
    """, (uid, item, x, y))


def reply_to_star(db, uid, obj, reply_id):
    star_id, text = identifier(obj, "starId"), field(obj, "text", 180)
    previous = db.execute("SELECT owner,star_id,text FROM star_replies WHERE id=?", (reply_id,)).fetchone()
    if previous:
        if tuple(previous) != (uid, star_id, text):
            raise Problem("回覆識別碼已使用，請重新送出。", 409)
        return
    star = db.execute("SELECT owner FROM stars WHERE id=?", (star_id,)).fetchone()
    if not star:
        raise Problem("找不到這顆星星。", 404)
    reward = 0
    if star["owner"] != uid and not db.execute(
        "SELECT 1 FROM star_replies WHERE owner=? AND star_id=? AND reward>0", (uid, star_id)
    ).fetchone():
        reward = REPLY_REWARD
    db.execute("""
        INSERT INTO star_replies(id,star_id,owner,text,at,reward) VALUES(?,?,?,?,?,?)
    """, (reply_id, star_id, uid, text, datetime.now(timezone.utc).isoformat(), reward))


def forest(db, uid):
    def rows(sql, args=()):
        return [dict(row) for row in db.execute(sql, args)]
    # Public projections deliberately omit the author's account identifier.
    stars = rows("SELECT id,text,mood,at,'匿名旅人' AS author,owner=? AS mine FROM stars ORDER BY rowid DESC", (uid,))
    stars_by_id = {star["id"]: star for star in stars}
    for star in stars:
        star["mine"] = bool(star["mine"])
        star["replies"] = []
    for reply in rows("SELECT id,star_id,text,at,owner=? AS mine FROM star_replies ORDER BY rowid", (uid,)):
        reply["mine"] = bool(reply["mine"])
        stars_by_id[reply.pop("star_id")]["replies"].append(reply)
    diary = rows("SELECT id,date,mood,text,revision FROM diary WHERE owner=? ORDER BY rowid DESC", (uid,))
    meals = rows("""
        SELECT m.id,m.title,m.kind,m.date,m.time,m.place AS "where",m.capacity,
        printf('旅人 %03d',h.number) AS host,m.owner=:viewer AS mine,COALESCE(d.description,'') AS description,
        COUNT(s.user_id) AS occupied, COUNT(CASE WHEN s.user_id=:viewer THEN 1 END) AS joined
        FROM meals m JOIN meal_hosts h ON h.owner=m.owner
        LEFT JOIN meal_descriptions d ON d.meal_id=m.id
        LEFT JOIN seats s ON s.meal_id=m.id GROUP BY m.id ORDER BY m.rowid DESC
    """, {"viewer": uid})
    for meal in meals:
        meal["mine"] = bool(meal["mine"])
        meal["others"] = meal.pop("occupied") - meal["joined"]
        meal["joined"] = bool(meal["joined"])
    ideas = anonymous_ideas(db, uid)
    letters = rows("""
        SELECT id,title,text,sender,at,is_read AS read FROM school_letters
        WHERE recipient_id=? ORDER BY rowid DESC
    """, (uid,))
    for letter in letters:
        letter["read"] = bool(letter["read"])
    # Only join the viewer's private notes. Others' upcoming bookings indicate occupancy.
    booking = rows("""
        SELECT b.mentor,b.date,b.time,b.owner=:viewer AS mine,n.summary
        FROM bookings b
        LEFT JOIN booking_notes n ON b.owner=:viewer AND n.booking_id=b.id
        WHERE b.owner=:viewer OR b.date>=:today ORDER BY b.rowid DESC
    """, {"viewer": uid, "today": today().isoformat()})
    for item in booking:
        item["mine"] = bool(item["mine"])
        if item["summary"] is None:
            del item["summary"]
    return {
        "stars": stars, "diary": diary, "meals": meals, "ideas": ideas, "letters": letters,
        "booking": booking, "availability": availability(db), "personal": personal_space(db, uid),
    }


def today():
    return datetime.now(timezone(timedelta(hours=8))).date()


def booking_window():
    start = today()
    return (start + timedelta(days=1)).isoformat(), (start + timedelta(days=14)).isoformat()


def requested_day(obj):
    day = iso_day(obj)
    first, last = booking_window()
    if not first <= day <= last:
        raise Problem("請選擇明天起 14 天內的日期。")
    return choice(obj.get("mentor"), MENTORS), day


def availability(db):
    return [
        {"mentor": row["mentor"], "date": row["date"], "times": json.loads(row["times"])}
        for row in db.execute("""
            SELECT mentor,date,times FROM mentor_days WHERE date BETWEEN ? AND ? ORDER BY date,mentor
        """, booking_window())
    ]


def open_slots(db, mentor, day):
    # A stored empty list closes the day. A missing row keeps the weekday defaults.
    row = db.execute("SELECT times FROM mentor_days WHERE mentor=? AND date=?", (mentor, day)).fetchone()
    if row is not None:
        return json.loads(row["times"])
    return SLOTS if date.fromisoformat(day).weekday() < 5 else ()


def mutate(db, uid, obj):
    action = obj.get("action")
    if action == "equip":
        equip(db, uid, field(obj, "item", 64))
        return
    if action == "move-decor":
        move_decor(db, uid, obj)
        return
    rid = identifier(obj)
    if action == "reply":
        reply_to_star(db, uid, obj, rid)
    elif action == "read-letter":
        if not db.execute("UPDATE school_letters SET is_read=1 WHERE id=? AND recipient_id=?", (rid, uid)).rowcount:
            raise Problem("找不到這封通知。", 404)
    elif action == "star":
        db.execute("INSERT INTO stars VALUES(?,?,?,?,?)", (rid, uid, choice(obj.get("mood"), MOODS),
                   field(obj, "text", 280), datetime.now(timezone.utc).isoformat()))
    elif action in ("diary-add", "diary-edit", "diary-delete"):
        if action != "diary-add" and type(obj.get("revision")) is not int:
            raise Problem("請重新開啟日記後再編輯。", 409)
        if action == "diary-delete":
            changed = db.execute("DELETE FROM diary WHERE owner=? AND id=? AND revision=?",
                                 (uid, rid, obj.get("revision"))).rowcount
        else:
            values = (iso_day(obj), choice(obj.get("mood"), MOODS), field(obj, "text", 1500))
            if action == "diary-add":
                db.execute("INSERT INTO diary(owner,id,date,mood,text) VALUES(?,?,?,?,?)",
                           (uid, rid, *values))
                return
            changed = db.execute("""UPDATE diary SET date=?,mood=?,text=?,revision=revision+1
                                  WHERE owner=? AND id=? AND revision=?""", (*values, uid, rid, obj.get("revision"))).rowcount
        if not changed:
            raise Problem("這篇日記已變更或無法使用，請重新開啟。", 409)
    elif action == "meal":
        capacity = obj.get("capacity")
        if type(capacity) is not int or not 2 <= capacity <= 20:
            raise Problem("請選擇 2 至 20 個座位。")
        description = obj.get("description", "")
        if not isinstance(description, str) or len(description.strip()) > 160:
            raise Problem("飯局簡介限 160 字以內，也可以留空。")
        description = description.strip()
        when = iso_day(obj)
        clock = field(obj, "time", 5)
        try:
            datetime.strptime(clock, "%H:%M")
        except ValueError:
            raise Problem("用餐時間無效。") from None
        if when < today().isoformat():
            raise Problem("請選擇今天或之後的用餐日期。")
        db.execute("INSERT INTO meals VALUES(?,?,?,?,?,?,?,?)", (rid, uid, field(obj, "title", 40),
                   choice(obj.get("kind"), ("臨時飯局", "固定午餐桌")), when, clock, field(obj, "where", 60), capacity))
        # A stable, meal-only alias separate from account identifiers and seat membership.
        db.execute("INSERT OR IGNORE INTO meal_hosts(owner) VALUES(?)", (uid,))
        if description:
            db.execute("INSERT INTO meal_descriptions(meal_id,description) VALUES(?,?)", (rid, description))
        db.execute("INSERT INTO seats VALUES(?,?)", (rid, uid))
    elif action == "join":
        available = db.execute("""SELECT capacity-(SELECT COUNT(*) FROM seats WHERE meal_id=?) AS free
                                FROM meals WHERE id=?""", (rid, rid)).fetchone()
        if not available or available["free"] < 1:
            raise Problem("這桌已額滿或無法加入。", 409)
        db.execute("INSERT INTO seats VALUES(?,?)", (rid, uid))
    elif action == "leave":
        db.execute("DELETE FROM seats WHERE meal_id=? AND user_id=?", (rid, uid))
    elif action == "idea":
        db.execute("INSERT INTO ideas VALUES(?,?,?)", (rid, uid, field(obj, "text", 400)))
    elif action == "vote":
        db.execute("INSERT INTO votes VALUES(?,?)", (rid, uid))
    elif action == "book":
        mentor, day = requested_day(obj)
        clock = field(obj, "time", 5)
        summary = obj.get("summary", "")
        if not isinstance(summary, str) or len(summary.strip()) > 120:
            raise Problem("請用 120 字以內簡述想談的事，也可以留空。")
        summary = summary.strip()
        if clock not in open_slots(db, mentor, day):
            raise Problem("這個時段未開放，請重新選擇。", 409)
        db.execute("INSERT INTO bookings VALUES(?,?,?,?,?)", (rid, uid, mentor, day, clock))
        if summary:
            db.execute("INSERT INTO booking_notes(booking_id,summary) VALUES(?,?)", (rid, summary))
    else:
        raise Problem("不支援這項操作。")

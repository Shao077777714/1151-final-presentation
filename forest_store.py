"""Account-owned records and the shared forest, persisted in SQLite."""
from datetime import date, datetime, timedelta, timezone
from uuid import UUID

MOODS = ("平靜", "開心", "期待", "低落", "疲倦")
MENTORS = ("榆木導師", "杉葉輔導員")
SLOTS = ("10:00", "13:30", "15:00")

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
CREATE TABLE IF NOT EXISTS meals (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id), title TEXT NOT NULL,
 kind TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL, place TEXT NOT NULL, capacity INTEGER NOT NULL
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
CREATE TABLE IF NOT EXISTS bookings (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id), mentor TEXT NOT NULL,
 date TEXT NOT NULL, time TEXT NOT NULL, UNIQUE(mentor,date,time)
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


def identifier(obj):
    try:
        return str(UUID(field(obj, "id", 36)))
    except ValueError:
        raise Problem("資料識別碼不正確。") from None


def public_profile(row):
    return {"id": row["id"], "email": row["email"], "nickname": row["nickname"], "mood": row["mood"]}


def forest(db, uid):
    def rows(sql, args=()):
        return [dict(row) for row in db.execute(sql, args)]
    # Public projections deliberately omit the author's account identifier.
    stars = rows("SELECT id,text,mood,at,'匿名旅人' AS author FROM stars ORDER BY rowid DESC")
    diary = rows("SELECT id,date,mood,text,revision FROM diary WHERE owner=? ORDER BY rowid DESC", (uid,))
    meals = rows("""
        SELECT m.id,m.title,m.kind,m.date,m.time,m.place AS "where",m.capacity,
        COUNT(s.user_id) AS occupied, COUNT(CASE WHEN s.user_id=? THEN 1 END) AS joined
        FROM meals m LEFT JOIN seats s ON s.meal_id=m.id GROUP BY m.id ORDER BY m.rowid DESC
    """, (uid,))
    for meal in meals:
        meal["others"] = meal.pop("occupied") - meal["joined"]
        meal["joined"] = bool(meal["joined"])
    ideas = rows("""
        SELECT i.id,i.text,'待討論' AS status,COUNT(v.user_id) AS votes,
        COUNT(CASE WHEN v.user_id=? THEN 1 END) AS voted FROM ideas i
        LEFT JOIN votes v ON v.idea_id=i.id GROUP BY i.id ORDER BY i.rowid DESC
    """, (uid,))
    for item in ideas:
        item["voted"] = bool(item["voted"])
    # Other users only need availability for upcoming slots, never booking identities.
    booking = rows("""SELECT mentor,date,time,owner=? AS mine FROM bookings
                      WHERE owner=? OR date>=? ORDER BY rowid DESC""", (uid, uid, today().isoformat()))
    for item in booking:
        item["mine"] = bool(item["mine"])
    return dict(stars=stars, diary=diary, meals=meals, ideas=ideas, booking=booking)


def today():
    return datetime.now(timezone(timedelta(hours=8))).date()


def mutate(db, uid, obj):
    action = obj.get("action")
    rid = identifier(obj)
    if action == "star":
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
        when = date.fromisoformat(iso_day(obj))
        if not 1 <= (when-today()).days <= 14 or when.weekday() >= 5:
            raise Problem("請選擇未來兩週可預約的平日。")
        db.execute("INSERT INTO bookings VALUES(?,?,?,?,?)", (rid, uid, choice(obj.get("mentor"), MENTORS),
                   when.isoformat(), choice(obj.get("time"), SLOTS)))
    else:
        raise Problem("不支援這項操作。")

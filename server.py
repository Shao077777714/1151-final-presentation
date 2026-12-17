"""Serve the forest and its same-origin account API."""
import hashlib
import os
import re
import secrets
import sqlite3
import time
from contextlib import closing
from pathlib import Path
from uuid import uuid4

from flask import Flask, g, jsonify, request, send_from_directory
from werkzeug.security import check_password_hash, generate_password_hash

from chirpy import Chirpy
from forest_store import (
    MOODS,
    SCHEMA,
    Problem,
    choice,
    field,
    forest,
    is_school_staff,
    mutate,
    public_profile,
)
from school_store import change_school_role, notices, school_mutate, school_view

ROOT = Path(__file__).resolve().parent
COOKIE = "forest_session"
LIFETIME = 30 * 24 * 3600
DUMMY_HASH = generate_password_hash(secrets.token_urlsafe(32))


def initialize_database(database=None):
    path = Path(database or os.environ.get("FOREST_DB", ROOT/"instance"/"forest.sqlite3")).resolve()
    if path.is_relative_to(ROOT/"site"):
        raise ValueError("Keep the database outside the static site directory.")
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as conn:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.executescript(SCHEMA)
    return path


def create_app(database=None):
    app = Flask(__name__, static_folder=None)
    app.config["MAX_CONTENT_LENGTH"] = 32 * 1024
    path = initialize_database(database)
    chirpy = Chirpy()

    def db():
        if "db" not in g:
            g.db = sqlite3.connect(path, timeout=10)
            g.db.row_factory = sqlite3.Row
            g.db.execute("PRAGMA foreign_keys=ON")
        return g.db

    @app.teardown_appcontext
    def close_db(_error):
        if "db" in g:
            g.db.close()

    @app.before_request
    def protect_writes():
        if request.path.startswith("/api/") and request.method == "POST":
            # A foreign origin cannot send this header without an allowed CORS preflight.
            if not request.is_json or request.headers.get("X-Forest-Request") != "1":
                raise Problem("請從網站視窗送出操作。", 403)
            if request.headers.get("Sec-Fetch-Site") == "cross-site":
                raise Problem("請從網站視窗送出操作。", 403)
            if not isinstance(request.get_json(silent=True), dict):
                raise Problem("資料格式無效。")

    @app.after_request
    def headers(response):
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
            response.vary.add("Cookie")
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "SAMEORIGIN"
        response.headers["Referrer-Policy"] = "same-origin"
        return response

    @app.errorhandler(Problem)
    def problem(err):
        return jsonify(error=str(err)), err.status

    @app.errorhandler(sqlite3.IntegrityError)
    def conflict(_err):
        return jsonify(error="資料已變更或這項操作已完成，請重新查看。"), 409

    def token_hash():
        token = request.cookies.get(COOKIE, "")
        return hashlib.sha256(token.encode()).hexdigest()

    def active_user(required=True):
        row = db().execute("""SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id
                            WHERE s.token_hash=? AND s.expires>?""", (token_hash(), int(time.time()))).fetchone()
        if required and not row:
            raise Problem("登入已過期，請重新登入。", 401)
        if required and request.headers.get("X-Forest-User") != row["id"]:
            raise Problem("登入帳號已變更，請重新開啟視窗。", 412)
        return row

    def email_of(obj):
        email = field(obj, "email", 254).lower()
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            raise Problem("請輸入有效的電子信箱。")
        return email

    def throttle(kind, email):
        now = int(time.time())
        ip = request.remote_addr or ""
        buckets = [(kind+"-ip:"+ip, 60 if kind == "login" else 20)]
        if kind == "login":
            buckets.append((kind+"-email:"+hashlib.sha256(email.encode()).hexdigest(), 12))
        with db():
            db().execute("BEGIN IMMEDIATE")
            db().execute("DELETE FROM auth_attempts WHERE timestamp<?", (now-900,))
            for key, limit in buckets:
                count = db().execute(
                    "SELECT COUNT(*) FROM auth_attempts WHERE bucket=?", (key,)).fetchone()[0]
                if count >= limit:
                    raise Problem("嘗試次數較多，請稍後再試。", 429)
                db().execute("INSERT INTO auth_attempts VALUES(?,?)", (key, now))

    def signed_in(user):
        token = secrets.token_urlsafe(32)
        now = int(time.time())
        db().execute("DELETE FROM sessions WHERE token_hash=? OR expires<=?", (token_hash(), now))
        db().execute("INSERT INTO sessions VALUES(?,?,?)",
                     (hashlib.sha256(token.encode()).hexdigest(), user["id"], now+LIFETIME))
        response = jsonify(user=public_profile(db(), user))
        response.set_cookie(COOKIE, token, max_age=LIFETIME, httponly=True, samesite="Lax",
                            secure=request.is_secure or os.environ.get("FOREST_HTTPS") == "1", path="/")
        return response

    @app.get("/api/session")
    def session():
        user = active_user(False)
        return jsonify(user=public_profile(db(), user) if user else None)

    @app.post("/api/register")
    def register():
        obj = request.get_json()
        email = email_of(obj)
        nickname = field(obj, "nickname", 24)
        password = obj.get("password")
        if not isinstance(password, str) or not 12 <= len(password) <= 128:
            raise Problem("密碼長度請設為 12 至 128 個字元。")
        throttle("register", email)
        hashed = generate_password_hash(password)
        uid = str(uuid4())
        with db():
            try:
                db().execute("INSERT INTO users VALUES(?,?,?,?,?)",
                             (uid, email, hashed, nickname, MOODS[0]))
            except sqlite3.IntegrityError:
                raise Problem("無法用這個信箱建立帳號。若已註冊，請改用登入。", 409) from None
            return signed_in(db().execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone())

    @app.post("/api/login")
    def login():
        obj = request.get_json()
        email = email_of(obj)
        password = obj.get("password")
        if not isinstance(password, str) or len(password) > 128:
            raise Problem("信箱或密碼不正確。", 400)
        throttle("login", email)
        user = db().execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
        valid = check_password_hash(user["password_hash"] if user else DUMMY_HASH, password)
        if not valid or not user:
            raise Problem("信箱或密碼不正確。", 400)
        with db():
            db().execute("DELETE FROM auth_attempts WHERE bucket=?",
                         ("login-email:"+hashlib.sha256(email.encode()).hexdigest(),))
            return signed_in(user)

    @app.post("/api/logout")
    def logout():
        with db():
            active_user()
            db().execute("DELETE FROM sessions WHERE token_hash=?", (token_hash(),))
        response = jsonify(user=None)
        response.delete_cookie(COOKIE, path="/", samesite="Lax")
        return response

    @app.post("/api/profile")
    def profile():
        obj = request.get_json()
        with db():
            user = active_user()
            db().execute("UPDATE users SET nickname=?,mood=? WHERE id=?",
                         (field(obj, "nickname", 24), choice(obj.get("mood"), MOODS), user["id"]))
            return jsonify(user=public_profile(db(), active_user()))

    @app.post("/api/diary/import")
    def import_page():
        entry = request.get_json()
        with db():
            db().execute("BEGIN IMMEDIATE")
            uid = active_user()["id"]
            # Use the original UUID so retries cannot duplicate or overwrite a page.
            if not db().execute("SELECT 1 FROM diary WHERE owner=? AND id=?", (uid, field(entry, "id", 36))).fetchone():
                mutate(db(), uid, {**entry, "action": "diary-add"})
        return jsonify(saved=True)

    @app.route("/api/forest", methods=["GET", "POST"])
    def account_forest():
        with db():
            db().execute("BEGIN IMMEDIATE" if request.method == "POST" else "BEGIN")
            user = active_user()
            if request.method == "POST":
                mutate(db(), user["id"], request.get_json())
            return jsonify(data=forest(db(), user["id"]))

    @app.get("/api/notices")
    def campus_notices():
        return jsonify(notices=notices(db()))

    @app.get("/api/chirpy")
    def campus_events():
        return jsonify(chirpy.get(request.args.get("feed", "latest")))

    @app.route("/api/school", methods=["GET", "POST"])
    def school():
        with db():
            db().execute("BEGIN IMMEDIATE" if request.method == "POST" else "BEGIN")
            user = active_user()
            if not is_school_staff(db(), user["id"]):
                raise Problem("此帳號沒有校方管理權限。", 403)
            if request.method == "POST":
                school_mutate(db(), user, request.get_json())
            return jsonify(school_view(db(), user["id"]))

    @app.get("/")
    @app.get("/<path:asset>")
    def site(asset="index.html"):
        return send_from_directory(ROOT/"site", asset)

    return app


def main():
    import argparse

    from waitress import serve
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4173)
    parser.add_argument("--host", default="127.0.0.1")
    roles = parser.add_mutually_exclusive_group()
    roles.add_argument("--grant-school", metavar="EMAIL", help="授予已確認的帳號校方管理權限")
    roles.add_argument("--revoke-school", metavar="EMAIL", help="撤銷校方管理權限")
    args = parser.parse_args()
    if args.grant_school is not None or args.revoke_school is not None:
        grant = args.grant_school is not None
        try:
            with closing(sqlite3.connect(initialize_database(), timeout=10)) as conn, conn:
                conn.execute("PRAGMA foreign_keys=ON")
                conn.execute("BEGIN IMMEDIATE")
                change_school_role(conn, args.grant_school if grant else args.revoke_school, grant)
        except Problem as err:
            parser.error(str(err))
        print("已授予校方管理權限。" if grant else "已撤銷校方管理權限。")
        return
    serve(create_app(), host=args.host, port=args.port)


if __name__ == "__main__":
    main()

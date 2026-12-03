"""Authentication endpoints under /api/auth: sign-up, login, logout, and the
current user (/me).

Sign-up creates the account but does not log the user in. Sessions are handled
by the shared helpers in access.py.
"""

from functools import cache
import re
from zoneinfo import available_timezones

from flask import Blueprint, g, request
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from access import login_required, login_user, logout_user
from models import User, db
from rate_limits import limiter, login_rate_limit_key

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

INVALID_CREDENTIALS = ({"error": "Invalid username or password"}, 401)
USERNAME_MIN_LENGTH = 3
USERNAME_MAX_LENGTH = 30
USERNAME_PATTERN = re.compile(rf"[A-Za-z0-9_]{{{USERNAME_MIN_LENGTH},{USERNAME_MAX_LENGTH}}}")
PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 64

USERNAME_ERROR = (
    f"Username must be {USERNAME_MIN_LENGTH}-{USERNAME_MAX_LENGTH} "
    "letters, numbers, or underscores"
)
PASSWORD_ERROR = f"Password must be {PASSWORD_MIN_LENGTH}-{PASSWORD_MAX_LENGTH} characters"
TIMEZONE_ERROR = "Timezone must be a valid IANA time zone name, such as Asia/Bangkok"
USERNAME_TAKEN = ({"error": "Username is already taken"}, 409)


@cache
def _valid_timezones() -> frozenset[str]:
    # Exact IANA names only (e.g. "UTC", "Asia/Bangkok"), so "utc" or
    # "asia/bangkok" are rejected rather than stored with odd spelling.
    return frozenset(available_timezones())


@cache
def _dummy_hash() -> str:
    # Checked against when the username doesn't exist, so an unknown username
    # takes as long to reject as a wrong password and can't be detected by timing.
    return generate_password_hash("not-a-real-password-used-for-timing")


@bp.post("/signup")
def signup():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return {"error": "Request body must be JSON"}, 400

    username = data.get("username")
    password = data.get("password")
    timezone_name = data.get("timezone")

    if not isinstance(username, str) or not USERNAME_PATTERN.fullmatch(username):
        return {"error": USERNAME_ERROR}, 400
    if (
        not isinstance(password, str)
        or not PASSWORD_MIN_LENGTH <= len(password) <= PASSWORD_MAX_LENGTH
    ):
        return {"error": PASSWORD_ERROR}, 400
    if not isinstance(timezone_name, str) or timezone_name not in _valid_timezones():
        return {"error": TIMEZONE_ERROR}, 400

    if db.session.execute(db.select(User).filter_by(username=username)).scalar_one_or_none():
        return USERNAME_TAKEN

    user = User(username=username, timezone=timezone_name)
    user.set_password(password)
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return USERNAME_TAKEN

    return user.to_dict(), 201


@bp.post("/login")
@limiter.limit("5 per minute", key_func=login_rate_limit_key)
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return {"error": "Request body must be JSON"}, 400

    username, password = data.get("username"), data.get("password")
    if not isinstance(username, str) or not isinstance(password, str) or not username or not password:
        return {"error": "Username and password are required"}, 400

    # Usernames are case-sensitive, so this is an exact match.
    user = db.session.execute(
        db.select(User).filter_by(username=username)
    ).scalar_one_or_none()
    if user is None:
        check_password_hash(_dummy_hash(), password)
        return INVALID_CREDENTIALS
    if not user.check_password(password):
        return INVALID_CREDENTIALS

    login_user(user)
    return user.to_dict(), 200


@bp.post("/logout")
def logout():
    # Public on purpose: logging out always succeeds, even with an expired session.
    logout_user()
    return "", 204


@bp.get("/me")
@login_required
def me():
    return g.user.to_dict(), 200

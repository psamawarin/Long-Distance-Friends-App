"""Authentication endpoints under /api/auth.

Login, logout, and the current-user endpoint live here. The sign-up endpoint
(registration and password hashing) is added to this same blueprint separately.
"""

from functools import cache

from flask import Blueprint, g, request
from werkzeug.security import check_password_hash, generate_password_hash

from access import login_required, login_user, logout_user
from models import User, db

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

INVALID_CREDENTIALS = ({"error": "Invalid username or password"}, 401)


@cache
def _dummy_hash() -> str:
    # Checked against when the username doesn't exist, so an unknown username
    # takes as long to reject as a wrong password and can't be detected by timing.
    return generate_password_hash("not-a-real-password-used-for-timing")


@bp.post("/login")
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

from flask import g, request
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address


def user_rate_limit_key() -> str:
    user = getattr(g, "user", None)
    if user is not None:
        return f"user:{user.id}"
    return f"ip:{get_remote_address()}"


def login_rate_limit_key() -> str:
    data = request.get_json(silent=True)
    username = data.get("username", "") if isinstance(data, dict) else ""
    if not isinstance(username, str):
        username = ""
    return f"login:{get_remote_address()}:{username}"


limiter = Limiter(
    key_func=user_rate_limit_key,
    storage_uri="memory://",
)

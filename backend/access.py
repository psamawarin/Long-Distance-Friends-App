"""Shared authentication helpers used by every protected route.

Sessions are Flask's signed cookie sessions and hold only the user's id.
Routes should use these helpers rather than touching ``session`` directly, so
login, logout, and the authenticated-user lookup behave the same everywhere.
"""

from functools import wraps
from typing import Any, Callable, TypeVar

from flask import g, session

from models import User, db

SESSION_USER_KEY = "user_id"
UNAUTHENTICATED_RESPONSE = ({"error": "authentication required"}, 401)

F = TypeVar("F", bound=Callable[..., Any])


def login_user(user: User) -> None:
    """Start a fresh session for ``user``.

    The session is cleared first so no data from before login (for example a
    session planted by someone else) carries over into the authenticated one.
    """
    session.clear()
    session[SESSION_USER_KEY] = user.id


def logout_user() -> None:
    """End the current session; safe to call when nobody is logged in."""
    session.clear()


def current_user() -> User | None:
    """Return the logged-in user, or ``None``.

    A session that points at a user who no longer exists is cleared. The result
    is deliberately not cached on ``g``: ``g`` belongs to the app context, which
    can outlive a single request (e.g. in tests), and a stale cached user would
    bypass logout. Repeat lookups hit SQLAlchemy's identity map.
    """
    user = None
    user_id = session.get(SESSION_USER_KEY)
    if isinstance(user_id, int):
        user = db.session.get(User, user_id)
    if user is None and SESSION_USER_KEY in session:
        session.clear()
    return user


def login_required(view: F) -> F:
    """Reject the request with 401 unless a user is logged in.

    Inside the view, the authenticated user is available as ``g.user``.
    """

    @wraps(view)
    def wrapped(*args: Any, **kwargs: Any) -> Any:
        user = current_user()
        if user is None:
            return UNAUTHENTICATED_RESPONSE
        g.user = user
        return view(*args, **kwargs)

    wrapped.login_required = True  # type: ignore[attr-defined]
    return wrapped  # type: ignore[return-value]

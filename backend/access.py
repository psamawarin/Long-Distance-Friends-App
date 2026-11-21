"""Shared authentication and authorization helpers used by every protected route.

Sessions are Flask's signed cookie sessions and hold only the user's id.
Routes should use these helpers rather than touching ``session`` directly, so
login, logout, and the authenticated-user lookup behave the same everywhere.

Connection and update checks (``get_connection_for_member``,
``get_own_update``) also live here, so every route applies the same rules:
only the two users in an accepted connection can see its updates, and only an
update's author can change it.
"""

from functools import wraps
from typing import Any, Callable, TypeVar

from flask import abort, g, session

from models import Connection, Update, User, db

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


CONNECTION_NOT_FOUND = "Connection not found"
NOT_IN_CONNECTION = "You are not part of this connection"
CONNECTION_NOT_ACTIVE = "This connection is not active"
UPDATE_NOT_FOUND = "Update not found"
NOT_UPDATE_AUTHOR = "You can only change your own updates"


def get_connection_for_member(connection_id: int) -> Connection:
    """Return the connection if the logged-in user may use it; otherwise abort.

    Call only inside a ``@login_required`` view (it reads ``g.user``).

    - 404 if the connection does not exist.
    - 403 if the user is not one of its two users.
    - 403 if it is not accepted (pending, declined, or removed). Updates in a
      removed connection are kept but can no longer be read or changed.

    Membership is checked before status, so an outsider cannot learn whether
    someone else's connection is pending or removed.
    """
    connection = db.session.get(Connection, connection_id)
    if connection is None:
        abort(404, CONNECTION_NOT_FOUND)
    if not connection.includes(g.user.id):
        abort(403, NOT_IN_CONNECTION)
    if connection.status != "accepted":
        abort(403, CONNECTION_NOT_ACTIVE)
    return connection


def get_own_update(update_id: int) -> Update:
    """Return the update if the logged-in user may edit or delete it; otherwise abort.

    Call only inside a ``@login_required`` view (it reads ``g.user``).

    - 404 if the update does not exist.
    - 403 if the user is not its author.
    - 403 if its connection is no longer accepted.

    For reading updates, use ``get_connection_for_member`` on the connection.
    """
    update = db.session.get(Update, update_id)
    if update is None:
        abort(404, UPDATE_NOT_FOUND)
    if update.author_id != g.user.id:
        abort(403, NOT_UPDATE_AUTHOR)
    if update.connection.status != "accepted":
        abort(403, CONNECTION_NOT_ACTIVE)
    return update

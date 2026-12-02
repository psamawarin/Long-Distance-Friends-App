# Backend

Flask API for the Long-Distance Friends App. It uses PostgreSQL 16 through
Flask-SQLAlchemy. For the product scope, see the [root README](../README.md).
For progress and phases, see [PLAN.md](../PLAN.md).

## Requirements
- Python 3.11 or newer
- Docker Desktop, to run PostgreSQL from `../docker-compose.yml`

## Setup
Start from the repository root:

```powershell
docker compose up -d                 # starts PostgreSQL on localhost:5432
py -3 -m venv .venv                  # macOS/Linux: python3 -m venv .venv
.\.venv\Scripts\Activate.ps1         # macOS/Linux: source .venv/bin/activate
cd backend
python -m pip install -r requirements.txt
Copy-Item .env.example .env          # macOS/Linux: cp .env.example .env
flask --app app init-db              # creates tables that do not exist yet
```

`init-db` only creates tables that are missing. It does not change existing ones.
If you change a model during development, reset the database with
`docker compose down -v`, then run `docker compose up -d` and `flask --app app init-db`.

## Configuration
The Flask CLI reads settings from `backend/.env` (loaded by `python-dotenv`).
`config.py` uses them like this:

| Variable | Purpose | Default |
|---|---|---|
| `DATABASE_URL` | SQLAlchemy connection string | the Docker Compose database |
| `SECRET_KEY` | Signs session cookies. Changing it logs everyone out. | `local-development-only` |
| `FLASK_DEBUG` | Debug mode and auto-reload | off |

Never commit `.env`. It is already listed in `.gitignore`. Use `.env.example` as the template.

## Run
Activate the virtual environment first (`.\.venv\Scripts\Activate.ps1` from the
repository root), then in `backend/`:

```powershell
flask --app app run --debug --port 5001
```

The API runs at http://localhost:5001. In development, the frontend reaches it
through the Vite proxy at `/api`, so session cookies stay same-origin.

To check that the API is up, call `GET /api/health`. It returns
`{"status": "ok", "database": "ok"}`, or a 503 if it can't reach PostgreSQL.

## Project layout
| Path | Contents |
|---|---|
| `app.py` | `create_app()`: config, database setup, JSON error handlers, the `init-db` command, the health route |
| `config.py` | Settings read from environment variables, plus session cookie settings |
| `models.py` | `db`, `User`, `Connection`, `Update`, and database constraints |
| `access.py` | Shared session helpers, `@login_required`, and the connection and update access checks |
| `routes/auth.py` | Sign-up, login, logout, and current-user endpoints |
| `routes/connections.py` | Send, accept, decline, list, and remove connections |
| `routes/updates.py` | Post, list, edit, and delete updates |
| `tests/` | pytest suite |

## Data model
- **User:** a unique `username`, a `password_hash` (never the plain password), an
  IANA `timezone` such as `Asia/Bangkok`, and `created_at`.
- **Connection:** exactly two users, `requester` and `recipient`.
  - `status` is one of `pending`, `accepted`, `declined` or `removed`.
  - Removing a connection changes its status and keeps the row.
  - The database rejects a connection between a user and themselves.
- **Update:** a 1–100 character `body`, belonging to an author and a connection.
  Timestamps are stored in UTC, and the frontend converts them to each user's time zone.

## Auth endpoints
| Method and path | Success | Errors |
|---|---|---|
| `POST /api/auth/login` | 200 + user | 400 body isn't JSON or fields missing; 401 `Invalid username or password` |
| `POST /api/auth/logout` | 204 | none; public, so it works even after a session has expired |
| `GET /api/auth/me` | 200 + user | 401 not logged in |
| `POST /api/auth/signup` | 201 + user (does not log in) | 400 invalid or missing username, password, or time zone; 409 username taken |

Sign-up rules: usernames are 3–30 letters, numbers, or `_` and case-sensitive;
passwords are 8–64 characters; the time zone is required and must be an exact
IANA name such as `Asia/Bangkok`.

- The user object is `{id, username, timezone, created_at}`, with `created_at` in UTC
  (ISO 8601). It never includes the password hash.
- Login matches usernames exactly, because usernames are case-sensitive.
- A wrong password and an unknown username get the same message and take the same
  time to answer, so login doesn't reveal which usernames exist.
- A login lasts until the browser is closed (Flask's default session cookie).
- In production, set `SESSION_COOKIE_SECURE=True` so the cookie is only sent over
  HTTPS. Leave it off locally, because the dev servers use plain HTTP.

## Connection endpoints
All connection endpoints need a login (401 otherwise).

| Method and path | Success | Errors |
|---|---|---|
| `GET /api/connections` | 200 + `{pending_received, pending_sent, accepted}` | none |
| `POST /api/connections` | 201 + connection (`pending`) | 400 body isn't JSON, recipient missing, or inviting yourself; 404 `User not found`; 409 `Invitation already pending` or `Already connected` |
| `POST /api/connections/<id>/accept` | 200 + connection (`accepted`) | 403 not the invited user; 404 not found; 409 `Invitation is not pending` |
| `POST /api/connections/<id>/decline` | 200 + connection (`declined`) | 403 not the invited user; 404 not found; 409 `Invitation is not pending` |
| `DELETE /api/connections/<id>` | 200 + connection (`removed`) | 403 not part of the connection; 404 not found; 409 `Only accepted connections can be removed` |

- The invite body is `{"recipient_username": "..."}`. `username` or a numeric
  `recipient_id` also work.
- A pending or accepted connection blocks a new invite in either direction. After a
  decline or removal, either user can invite again.
- The connection returned by invite, accept, decline and remove is
  `{id, requester_id, recipient_id, status}`.
- Each list item also includes the `requester` and `recipient` user objects,
  `created_at`, and `last_update_at` (UTC, or `null` with no updates).
- Pending lists are newest invite first. `accepted` is sorted by the newest update,
  falling back to when the connection was created. Editing an update doesn't move
  a connection up. Declined and removed connections aren't listed.

## Update endpoints
All update endpoints need a login (401 otherwise). Access is checked with the
helpers in [Access control](#access-control).

| Method and path | Success | Errors |
|---|---|---|
| `GET /api/connections/<id>/updates` | 200 + list of updates, newest first | 403 not a member or connection not active; 404 connection not found |
| `POST /api/connections/<id>/updates` | 201 + update | 400 invalid body; 403 not a member or connection not active; 404 connection not found |
| `PUT /api/updates/<id>` | 200 + update | 400 invalid body; 403 not your update or connection not active; 404 update not found |
| `DELETE /api/updates/<id>` | 204 | 403 not your update or connection not active; 404 update not found |

- The request body is `{"body": "..."}`. Whitespace at the start and end is trimmed,
  and the result must be 1–100 characters.
- The update object is `{id, connection_id, author_id, author, body, created_at, updated_at}`,
  with `author` as a user object and timestamps in UTC (ISO 8601).
- Updates with the same `created_at` are ordered by `id`, newest first.

## Authentication
Sessions use Flask's signed cookie, which holds only the user's id. The cookie is
`HttpOnly` with `SameSite=Lax`. Use the helpers in `access.py` rather than
reading or writing `session` directly:

```python
from flask import g
from access import login_required, login_user, logout_user

@bp.post("/login")
def login():
    ...                      # check the username and password first
    login_user(user)         # clears any earlier session, then stores user.id

@bp.post("/logout")
def logout():
    logout_user()            # safe to call when nobody is logged in
    return "", 204

@bp.get("/me")
@login_required              # returns 401 {"error": "authentication required"} without a login
def me():
    return {"username": g.user.username}
```

`current_user()` returns the logged-in user, or `None`. If the session points to a
user who no longer exists, it clears that session.

**Every `/api` route must use `@login_required` unless it is deliberately public.**
`tests/test_access.py::test_api_routes_require_login` sends an anonymous request
to every registered `/api` route and fails if any of them doesn't return 401.
Only the endpoints in its `PUBLIC_ENDPOINTS` set are skipped: `health`,
`auth.signup`, `auth.login` and `auth.logout`. Logout is public, so it also
works after a session has expired.

## Access control
Two rules must always hold:
- Only the two users in an accepted connection can see its updates.
- Only the author of an update can edit or delete it.

`access.py` enforces both through two helpers. Every connection and update route
should use them instead of checking permissions itself:

```python
from access import get_connection_for_member, get_own_update, login_required

@bp.get("/api/connections/<int:connection_id>/updates")
@login_required
def list_updates(connection_id):
    connection = get_connection_for_member(connection_id)
    ...

@bp.patch("/api/updates/<int:update_id>")
@login_required
def edit_update(update_id):
    update = get_own_update(update_id)
    ...
```

Both helpers return the object, or stop the request with an error. They read
`g.user`, so call them only inside `@login_required` routes. The checks run in
this order:

| Helper | 404 | 403 | 403 |
|---|---|---|---|
| `get_connection_for_member(id)` | `Connection not found` | `You are not part of this connection` | `This connection is not active` (pending, declined or removed) |
| `get_own_update(id)` | `Update not found` | `You can only change your own updates` | `This connection is not active` |

- Use `get_connection_for_member` to read or post updates, and `get_own_update`
  to edit or delete one.
- The "not part of this connection" check runs before the status check, so
  outsiders can't tell whether someone else's connection is pending or removed.
- When a connection is removed, its updates are kept, but neither user can read
  or change them any more.
- Use `<int:...>` in the URL, so a non-numeric id gets 404 before the helper runs.
- The messages are constants in `access.py` (for example `NOT_IN_CONNECTION`),
  so tests can check them.

## Errors
Every API error is JSON: `{"error": "message"}`. `app.py` registers handlers for
400, 403, 404, 405 and 409.
- `abort(409, "Already connected")` sends that message.
- A bare `abort(404)`, an unknown URL or a wrong method gets a short default,
  such as `"not found"` or `"method not allowed"`.
- The 401 from `@login_required` uses the same format.

## Tests
```powershell
pytest
```

Tests use in-memory SQLite, so they don't need Docker. The fixtures in
`tests/conftest.py` provide a fresh `app` and `client` for each test. Each
`app.test_client()` keeps its own cookies, so use one client per simulated user.
Use non-sensitive test data such as `test_alice` or `test_bob`.

| File | Covers |
|---|---|
| `test_app.py` | health check, models and constraints, JSON error handlers |
| `test_access.py` | sessions, `@login_required`, and the guard that every `/api` route needs a login |
| `test_access_connections.py` | `get_connection_for_member` and `get_own_update` |
| `test_auth.py`, `test_signup_extra.py` | sign-up, login, logout and `/me` |
| `test_connections.py` | sending invitations (including duplicate and self-invite checks), accept, decline, remove, and the connection list (pending vs. accepted, newest-update ordering, declined and removed hidden) |
| `test_updates.py` | posting and listing updates (newest first), body validation and the 100-character limit, editing and deleting only your own updates, and 401/403/404 on every update route |

The access tests create users, connections and updates directly in the
database, and call the helpers through a small test-only blueprint. They don't
depend on the invitation or update endpoints.

SQLite doesn't behave exactly like PostgreSQL. For example, SQLite drops the
time zone from stored timestamps, while PostgreSQL keeps them in UTC. Check
database-specific behaviour manually against the Docker database.

## Known limitations
- Logout clears the browser's cookie, but a copy of an old cookie stays valid
  until `SECRET_KEY` changes, because the server keeps no list of sessions.
- There is no rate limiting on login.
- A logged-in user who asks for someone else's connection or update gets 403,
  not 404, so they can tell that the id exists. They learn nothing else about it.
- There are no migrations yet: `init-db` only creates missing tables.

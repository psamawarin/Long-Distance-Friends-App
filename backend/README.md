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
| `routes/` (planned) | `connections.py`, `updates.py` |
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
400, 403, 404, 405, 409 and 429.
- `abort(409, "Already connected")` sends that message.
- A bare `abort(404)`, an unknown URL or a wrong method gets a short default,
  such as `"not found"` or `"method not allowed"`.
- The 401 from `@login_required` uses the same format.
- Rate-limit errors return `{"error": "Too many requests, try again later"}`.

## Rate limits
Authenticated write routes are limited per user id: sending invitations is
limited to 10 per hour; posting updates is limited to 5 per minute and 30 per
hour; editing updates is limited to 30 per hour. Login is limited to 5 attempts
per minute for each IP-address-and-username pair. Read/list routes are not
rate-limited so the frontend's polling continues to work.

Limits use in-memory storage. They reset when the server restarts and are not
shared between worker processes, which is acceptable for this project's current
single-process development setup.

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

The access tests create users, connections and updates directly in the
database, and call the helpers through a small test-only blueprint. They don't
depend on the invitation or update endpoints.

SQLite doesn't behave exactly like PostgreSQL. For example, SQLite drops the
time zone from stored timestamps, while PostgreSQL keeps them in UTC. Check
database-specific behaviour manually against the Docker database.

## Known limitations
- Logout clears the browser's cookie, but a copy of an old cookie stays valid
  until `SECRET_KEY` changes, because the server keeps no list of sessions.
- In-memory rate limits reset on server restart and are not shared across workers.
- A logged-in user who asks for someone else's connection or update gets 403,
  not 404, so they can tell that the id exists. They learn nothing else about it.
- There are no migrations yet: `init-db` only creates missing tables.

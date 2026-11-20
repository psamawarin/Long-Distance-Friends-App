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
| `app.py` | `create_app()`: config, database setup, the `init-db` command, the health route |
| `config.py` | Settings read from environment variables, plus session cookie settings |
| `models.py` | `db`, `User`, `Connection`, `Update`, and database constraints |
| `access.py` | Shared session helpers and the `@login_required` decorator |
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

Access control is planned for step 6 of [PLAN.md](../PLAN.md). Once it's built,
two rules must hold:
- Only the two users in an accepted connection can see its updates.
- Only the author of an update can edit or delete it.

## Tests
```powershell
pytest
```

Tests use in-memory SQLite, so they don't need Docker. The fixtures in
`tests/conftest.py` provide a fresh `app` and `client` for each test. Each
`app.test_client()` keeps its own cookies, so use one client per simulated user.
Use non-sensitive test data such as `test_alice` or `test_bob`.

SQLite doesn't behave exactly like PostgreSQL. For example, SQLite drops the
time zone from stored timestamps, while PostgreSQL keeps them in UTC. Check
database-specific behaviour manually against the Docker database.

## Known limitations
- Logout clears the browser's cookie, but a copy of an old cookie stays valid
  until `SECRET_KEY` changes, because the server keeps no list of sessions.
- There is no rate limiting on login.
- There are no migrations yet: `init-db` only creates missing tables.

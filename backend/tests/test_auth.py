"""Integration tests for the auth endpoints (sign-up, login, logout, me).

Written against the agreed API contract. Each test is skipped until the
endpoints it uses exist. Login and session tests create their users directly
in the database, so they don't depend on the sign-up endpoint.

Agreed contract:
- POST /api/auth/signup -> 201 + user object; does NOT log the user in
- POST /api/auth/login  -> 200 + user object
- POST /api/auth/logout -> 204; public, so it also works without a session
- GET  /api/auth/me     -> 200 + user object, 401 without a login
- Errors: 400 invalid input, 401 bad credentials, 409 username taken,
  all as {"error": "..."}
- Usernames are 3-30 characters of letters, digits, and underscores, and are
  case-sensitive; passwords must be 8-64 characters
"""

import pytest
from werkzeug.security import generate_password_hash

from app import create_app
from models import User, db


def _registered_endpoints() -> set[str]:
    app = create_app({"TESTING": True, "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:"})
    return set(app.view_functions)


ENDPOINTS = _registered_endpoints()


def needs(*endpoints):
    missing = sorted(set(endpoints) - ENDPOINTS)
    return pytest.mark.skipif(bool(missing), reason=f"not implemented yet: {', '.join(missing)}")


needs_signup = needs("auth.signup")
needs_login = needs("auth.login", "auth.logout", "auth.me")
needs_signup_and_login = needs("auth.signup", "auth.login", "auth.me")

PASSWORD = "test-password-0001"
OTHER_PASSWORD = "test-password-0002"


def create_user(username, password=PASSWORD, timezone="Asia/Bangkok"):
    """Add a user straight to the database, bypassing the sign-up endpoint."""
    user = User(
        username=username, password_hash=generate_password_hash(password), timezone=timezone
    )
    db.session.add(user)
    db.session.commit()
    return user


def signup(client, username, password=PASSWORD, timezone="Asia/Bangkok"):
    return client.post(
        "/api/auth/signup",
        json={"username": username, "password": password, "timezone": timezone},
    )


def login(client, username, password=PASSWORD):
    return client.post("/api/auth/login", json={"username": username, "password": password})


def me(client):
    return client.get("/api/auth/me")


def assert_no_password_fields(body):
    assert not any("password" in key.lower() for key in body), body


@pytest.fixture()
def alice_client(app):
    create_user("test_alice")
    client = app.test_client()
    assert login(client, "test_alice").status_code == 200
    return client


@pytest.fixture()
def bob_client(app):
    create_user("test_bob", timezone="Europe/London")
    client = app.test_client()
    assert login(client, "test_bob").status_code == 200
    return client


# --- Sign-up -----------------------------------------------------------------


@needs_signup
def test_signup_creates_user(client):
    response = signup(client, "test_alice")

    assert response.status_code == 201
    assert response.json["username"] == "test_alice"
    assert response.json["timezone"] == "Asia/Bangkok"
    assert_no_password_fields(response.json)


@needs_signup_and_login
def test_signup_does_not_log_in(client):
    signup(client, "test_alice")

    assert me(client).status_code == 401


@needs_signup
def test_duplicate_username_is_rejected(client):
    signup(client, "test_alice")
    response = signup(client, "test_alice", password=OTHER_PASSWORD)

    assert response.status_code == 409
    assert "error" in response.json


@needs_signup_and_login
def test_usernames_are_case_sensitive(client):
    assert signup(client, "test_alice").status_code == 201
    assert signup(client, "Test_Alice", password=OTHER_PASSWORD).status_code == 201

    assert login(client, "Test_Alice", OTHER_PASSWORD).json["username"] == "Test_Alice"
    assert login(client, "test_alice", OTHER_PASSWORD).status_code == 401


@needs_signup
@pytest.mark.parametrize("username", ["abc", "a" * 30, "Test_User_9"])
def test_valid_usernames_are_accepted(client, username):
    assert signup(client, username).status_code == 201


@needs_signup
@pytest.mark.parametrize(
    "username",
    ["ab", "a" * 31, "test alice", "test-alice", "test.alice", "tést", ""],
    ids=["2-chars", "31-chars", "space", "hyphen", "dot", "non-ascii", "empty"],
)
def test_invalid_usernames_are_rejected(client, username):
    response = signup(client, username)

    assert response.status_code == 400
    assert "error" in response.json
    assert User.query.count() == 0


@needs_signup
@pytest.mark.parametrize("length", [8, 64])
def test_password_length_limits_are_inclusive(client, length):
    assert signup(client, "test_alice", password="x" * length).status_code == 201


@needs_signup
@pytest.mark.parametrize(
    "payload",
    [
        {"password": PASSWORD, "timezone": "UTC"},  # missing username
        {"username": "test_alice", "timezone": "UTC"},  # missing password
        {"username": "test_alice", "password": "x" * 7, "timezone": "UTC"},
        {"username": "test_alice", "password": "x" * 65, "timezone": "UTC"},
        {"username": "test_alice", "password": PASSWORD, "timezone": "Not/AZone"},
        {"username": "test_alice", "password": PASSWORD},  # time zone is required
    ],
    ids=[
        "missing-username",
        "missing-password",
        "7-char-password",
        "65-char-password",
        "invalid-timezone",
        "missing-timezone",
    ],
)
def test_invalid_signup_is_rejected(client, payload):
    response = client.post("/api/auth/signup", json=payload)

    assert response.status_code == 400
    assert "error" in response.json
    assert User.query.count() == 0


@needs_signup
def test_signup_without_json_body_is_rejected(client):
    response = client.post("/api/auth/signup", data="username=test_alice")

    assert response.status_code == 400


# --- Password security -------------------------------------------------------


@needs_signup
def test_password_is_not_stored_in_plain_text(client):
    signup(client, "test_alice")
    stored = db.session.execute(
        db.select(User.password_hash).filter_by(username="test_alice")
    ).scalar_one()

    assert PASSWORD not in stored


@needs_signup
def test_same_password_gives_different_hashes(client):
    signup(client, "test_alice")
    signup(client, "test_bob")
    hashes = db.session.execute(db.select(User.password_hash)).scalars().all()

    assert len(set(hashes)) == 2


@needs_signup_and_login
def test_auth_responses_never_include_passwords(client):
    responses = [signup(client, "test_alice"), login(client, "test_alice"), me(client)]

    for response in responses:
        assert response.status_code in (200, 201)
        assert_no_password_fields(response.json)


# --- Login -------------------------------------------------------------------


@needs_login
def test_login_with_correct_password(client):
    user = create_user("test_alice")
    response = login(client, "test_alice")

    assert response.status_code == 200
    assert response.json == {
        "id": user.id,
        "username": "test_alice",
        "timezone": "Asia/Bangkok",
        "created_at": response.json["created_at"],
    }
    assert response.json["created_at"].endswith("+00:00")
    assert me(client).json == response.json


@needs_login
def test_wrong_password_and_unknown_user_get_the_same_401(client):
    create_user("test_alice")
    wrong_password = login(client, "test_alice", OTHER_PASSWORD)
    unknown_user = login(client, "test_nobody")

    assert wrong_password.status_code == unknown_user.status_code == 401
    assert wrong_password.json == unknown_user.json == {"error": "Invalid username or password"}
    assert me(client).status_code == 401


@needs_login
def test_login_username_is_case_sensitive(client):
    create_user("test_alice")

    assert login(client, "Test_Alice").status_code == 401


@needs_login
@pytest.mark.parametrize(
    "payload",
    [{}, {"username": "test_alice"}, {"password": PASSWORD}, {"username": "", "password": ""},
     {"username": 123, "password": PASSWORD}],
    ids=["empty", "no-password", "no-username", "blank", "non-string"],
)
def test_login_with_missing_fields_is_rejected(client, payload):
    create_user("test_alice")
    response = client.post("/api/auth/login", json=payload)

    assert response.status_code == 400
    assert "error" in response.json


@needs_login
def test_login_without_json_body_is_rejected(client):
    create_user("test_alice")
    response = client.post("/api/auth/login", data="username=test_alice")

    assert response.status_code == 400
    assert "error" in response.json


@needs_login
def test_login_and_me_never_include_passwords(alice_client):
    assert_no_password_fields(login(alice_client, "test_alice").json)
    assert_no_password_fields(me(alice_client).json)


# --- Sessions and logout -----------------------------------------------------


@needs_login
def test_me_without_login_is_rejected(client):
    response = me(client)

    assert response.status_code == 401
    assert response.json == {"error": "authentication required"}


@needs_login
def test_session_persists_across_requests(alice_client):
    for _ in range(3):
        assert me(alice_client).json["username"] == "test_alice"


@needs_login
def test_two_accounts_have_separate_sessions(alice_client, bob_client):
    assert me(alice_client).json["username"] == "test_alice"
    assert me(bob_client).json["username"] == "test_bob"
    assert me(bob_client).json["timezone"] == "Europe/London"


@needs_login
def test_logout_ends_the_session(alice_client):
    assert alice_client.post("/api/auth/logout").status_code == 204

    assert me(alice_client).status_code == 401


@needs_login
def test_logout_does_not_affect_other_users(alice_client, bob_client):
    alice_client.post("/api/auth/logout")

    assert me(alice_client).status_code == 401
    assert me(bob_client).json["username"] == "test_bob"


@needs_login
def test_logout_without_session_is_allowed(client):
    assert client.post("/api/auth/logout").status_code == 204


@needs_login
def test_can_log_in_again_after_logout(alice_client):
    alice_client.post("/api/auth/logout")

    assert login(alice_client, "test_alice").status_code == 200
    assert me(alice_client).json["username"] == "test_alice"


@needs_login
def test_logging_in_as_another_user_switches_the_session(alice_client):
    create_user("test_bob")
    login(alice_client, "test_bob")

    assert me(alice_client).json["username"] == "test_bob"

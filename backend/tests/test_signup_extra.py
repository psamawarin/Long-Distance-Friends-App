"""Extra sign-up tests: edge cases the shared tests/test_auth.py doesn't cover."""

import pytest
from sqlalchemy.exc import IntegrityError

from models import User, db

PASSWORD = "test-password-0001"


def signup_raw(client, payload):
    return client.post("/api/auth/signup", json=payload)


def valid_payload(**overrides):
    payload = {"username": "test_alice", "password": PASSWORD, "timezone": "Asia/Bangkok"}
    payload.update(overrides)
    return payload


@pytest.mark.parametrize(
    "overrides",
    [
        {"username": 12345},
        {"password": 12345678},
        {"timezone": 123},
        {"username": None},
        {"password": ["x" * 16]},
    ],
    ids=["int-username", "int-password", "int-timezone", "null-username", "list-password"],
)
def test_non_string_values_get_400_not_a_crash(client, overrides):
    response = signup_raw(client, valid_payload(**overrides))

    assert response.status_code == 400
    assert "error" in response.json
    assert User.query.count() == 0


@pytest.mark.parametrize(
    "timezone", ["", "../etc/passwd", "Europe", "/UTC", "utc", "asia/bangkok", " UTC"]
)
def test_odd_timezone_strings_get_400_not_a_crash(client, timezone):
    response = signup_raw(client, valid_payload(timezone=timezone))

    assert response.status_code == 400
    assert "error" in response.json
    assert User.query.count() == 0


@pytest.mark.parametrize("timezone", ["UTC", "Asia/Bangkok", "America/Argentina/Buenos_Aires"])
def test_exact_iana_timezones_are_accepted_and_stored_as_sent(client, timezone):
    response = signup_raw(client, valid_payload(timezone=timezone))

    assert response.status_code == 201
    assert response.json["timezone"] == timezone


@pytest.mark.parametrize("body", [[], "just a string", 42])
def test_json_body_that_is_not_an_object_gets_400(client, body):
    assert client.post("/api/auth/signup", json=body).status_code == 400


def test_stored_hash_verifies_the_right_password_only(client):
    assert signup_raw(client, valid_payload()).status_code == 201
    user = db.session.execute(db.select(User).filter_by(username="test_alice")).scalar_one()

    assert user.check_password(PASSWORD)
    assert not user.check_password("test-password-9999")


def test_simultaneous_duplicate_signup_returns_409(client, monkeypatch):
    # Simulates losing the race: the username check passes, but the database
    # unique constraint rejects the INSERT when we commit.
    def commit_fails():
        raise IntegrityError("INSERT INTO users", {}, Exception("UNIQUE constraint failed"))

    monkeypatch.setattr(db.session, "commit", commit_fails)
    response = signup_raw(client, valid_payload())

    assert response.status_code == 409
    assert "error" in response.json
    assert User.query.count() == 0
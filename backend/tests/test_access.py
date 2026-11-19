"""Integration tests for the shared session helpers in ``access.py``.

A small test-only blueprint exposes a protected route plus login/logout routes
that call the shared helpers, so session behaviour can be tested through real
HTTP requests independently of the sign-up/login endpoints.
"""

import re

import pytest
from flask import Blueprint, g, session

from access import SESSION_USER_KEY, login_required, login_user, logout_user
from app import create_app
from models import User, db

# Endpoints reachable without logging in. Every other /api route must use
# @login_required; test_api_routes_require_login enforces this.
PUBLIC_ENDPOINTS = {"health", "auth.signup", "auth.login", "auth.logout"}

probe = Blueprint("probe", __name__, url_prefix="/api/_test")


@probe.get("/private")
@login_required
def private():
    return {"username": g.user.username}


@probe.post("/login/<int:user_id>")
def login(user_id):
    login_user(db.session.get(User, user_id))
    return {"ok": True}


@probe.post("/logout")
def logout():
    logout_user()
    return "", 204


@pytest.fixture()
def probe_app():
    app = create_app({"TESTING": True, "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:"})
    app.register_blueprint(probe)
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def alice(probe_app):
    return make_user("test_alice")


@pytest.fixture()
def bob(probe_app):
    return make_user("test_bob")


def make_user(username):
    user = User(username=username, password_hash="not-a-real-hash", timezone="UTC")
    db.session.add(user)
    db.session.commit()
    return user


def log_in(client, user):
    assert client.post(f"/api/_test/login/{user.id}").status_code == 200


def test_unauthenticated_request_gets_401(probe_app):
    response = probe_app.test_client().get("/api/_test/private")

    assert response.status_code == 401
    assert response.json == {"error": "authentication required"}


def test_session_persists_across_requests(probe_app, alice):
    client = probe_app.test_client()
    log_in(client, alice)

    for _ in range(3):
        response = client.get("/api/_test/private")
        assert response.status_code == 200
        assert response.json == {"username": "test_alice"}


def test_session_cookie_is_http_only(probe_app, alice):
    client = probe_app.test_client()
    log_in(client, alice)

    cookie = client.get_cookie("session")
    assert cookie is not None
    assert cookie.http_only


def test_sessions_are_isolated_between_clients(probe_app, alice, bob):
    alice_client, bob_client, anonymous = (probe_app.test_client() for _ in range(3))
    log_in(alice_client, alice)
    log_in(bob_client, bob)

    assert alice_client.get("/api/_test/private").json == {"username": "test_alice"}
    assert bob_client.get("/api/_test/private").json == {"username": "test_bob"}
    assert anonymous.get("/api/_test/private").status_code == 401


def test_login_discards_previous_session_data(probe_app, alice, bob):
    client = probe_app.test_client()
    with client.session_transaction() as sess:
        sess["planted"] = "value"
    log_in(client, alice)
    log_in(client, bob)

    with client.session_transaction() as sess:
        assert dict(sess) == {SESSION_USER_KEY: bob.id}
    assert client.get("/api/_test/private").json == {"username": "test_bob"}


def test_logout_invalidates_the_session(probe_app, alice):
    client = probe_app.test_client()
    log_in(client, alice)
    assert client.get("/api/_test/private").status_code == 200

    assert client.post("/api/_test/logout").status_code == 204

    assert client.get("/api/_test/private").status_code == 401
    with client.session_transaction() as sess:
        assert SESSION_USER_KEY not in sess


def test_logout_only_affects_that_client(probe_app, alice, bob):
    alice_client, bob_client = probe_app.test_client(), probe_app.test_client()
    log_in(alice_client, alice)
    log_in(bob_client, bob)

    alice_client.post("/api/_test/logout")

    assert alice_client.get("/api/_test/private").status_code == 401
    assert bob_client.get("/api/_test/private").status_code == 200


def test_logout_without_session_is_harmless(probe_app):
    client = probe_app.test_client()

    assert client.post("/api/_test/logout").status_code == 204
    assert client.get("/api/_test/private").status_code == 401


def test_tampered_session_cookie_is_rejected(probe_app, alice):
    client = probe_app.test_client()
    log_in(client, alice)
    forged = client.get_cookie("session").value[:-4] + "AAAA"
    client.set_cookie("session", forged)

    assert client.get("/api/_test/private").status_code == 401


def test_session_for_deleted_user_is_rejected_and_cleared(probe_app, alice):
    client = probe_app.test_client()
    log_in(client, alice)
    db.session.delete(alice)
    db.session.commit()

    assert client.get("/api/_test/private").status_code == 401
    with client.session_transaction() as sess:
        assert SESSION_USER_KEY not in sess


def test_non_integer_session_user_id_is_rejected(probe_app, alice):
    client = probe_app.test_client()
    with client.session_transaction() as sess:
        sess[SESSION_USER_KEY] = str(alice.id)

    assert client.get("/api/_test/private").status_code == 401


def test_api_routes_require_login(app, client):
    """Every non-public /api route on the real app must reject anonymous requests."""
    # Until the auth/connection/update routes land only the public health check
    # exists; new routes are then covered automatically.
    for rule in app.url_map.iter_rules():
        if not rule.rule.startswith("/api") or rule.endpoint in PUBLIC_ENDPOINTS:
            continue
        url = re.sub(r"<(?:[^:<>]+:)?[^<>]+>", "1", rule.rule)
        for method in rule.methods - {"HEAD", "OPTIONS"}:
            response = client.open(url, method=method)
            assert response.status_code == 401, f"{method} {rule.rule} is not protected"

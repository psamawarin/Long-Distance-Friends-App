"""Tests for the connection and update access helpers in ``access.py``.

A test-only blueprint exposes one protected route per helper, and rows are
created directly in the database, so the authorization rules can be tested
without the invitation (step 4) or update (step 7) endpoints.
"""

import pytest
from flask import Blueprint

from access import (
    CONNECTION_NOT_ACTIVE,
    CONNECTION_NOT_FOUND,
    NOT_IN_CONNECTION,
    NOT_UPDATE_AUTHOR,
    UPDATE_NOT_FOUND,
    get_connection_for_member,
    get_own_update,
    login_required,
    login_user,
)
from app import create_app
from models import Connection, Update, User, db

probe = Blueprint("probe_connections", __name__, url_prefix="/api/_test")


@probe.post("/login/<int:user_id>")
def login(user_id):
    login_user(db.session.get(User, user_id))
    return {"ok": True}


@probe.get("/connections/<int:connection_id>")
@login_required
def view_connection(connection_id):
    return {"id": get_connection_for_member(connection_id).id}


@probe.patch("/updates/<int:update_id>")
@login_required
def change_update(update_id):
    return {"id": get_own_update(update_id).id}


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


@pytest.fixture()
def carol(probe_app):
    return make_user("test_carol")


def make_user(username):
    user = User(username=username, password_hash="not-a-real-hash", timezone="UTC")
    db.session.add(user)
    db.session.commit()
    return user


def make_connection(requester, recipient, status="accepted"):
    connection = Connection(requester=requester, recipient=recipient, status=status)
    db.session.add(connection)
    db.session.commit()
    return connection


def make_update(author, connection, body="test update"):
    update = Update(author=author, connection=connection, body=body)
    db.session.add(update)
    db.session.commit()
    return update


def client_for(app, user=None):
    """A test client logged in as ``user`` (or anonymous if ``None``)."""
    client = app.test_client()
    if user is not None:
        assert client.post(f"/api/_test/login/{user.id}").status_code == 200
    return client


def view_connection_as(app, user, connection_id):
    return client_for(app, user).get(f"/api/_test/connections/{connection_id}")


def change_update_as(app, user, update_id):
    return client_for(app, user).patch(f"/api/_test/updates/{update_id}")


def assert_error(response, status, message):
    assert response.status_code == status
    assert response.is_json
    assert response.json == {"error": message}


# --- get_connection_for_member -------------------------------------------------


def test_both_users_can_use_an_accepted_connection(probe_app, alice, bob):
    connection = make_connection(alice, bob)

    for user in (alice, bob):
        response = view_connection_as(probe_app, user, connection.id)
        assert response.status_code == 200
        assert response.json == {"id": connection.id}


def test_outsider_cannot_use_a_connection(probe_app, alice, bob, carol):
    connection = make_connection(alice, bob)

    response = view_connection_as(probe_app, carol, connection.id)

    assert_error(response, 403, NOT_IN_CONNECTION)


def test_outsider_connected_to_one_user_cannot_use_their_other_connection(
    probe_app, alice, bob, carol
):
    make_connection(alice, carol)
    alice_and_bob = make_connection(alice, bob)

    response = view_connection_as(probe_app, carol, alice_and_bob.id)

    assert_error(response, 403, NOT_IN_CONNECTION)


@pytest.mark.parametrize("status", ["pending", "declined", "removed"])
def test_outsider_gets_the_same_error_whatever_the_status(
    probe_app, alice, bob, carol, status
):
    connection = make_connection(alice, bob, status=status)

    response = view_connection_as(probe_app, carol, connection.id)

    assert_error(response, 403, NOT_IN_CONNECTION)


@pytest.mark.parametrize("status", ["pending", "declined", "removed"])
def test_inactive_connection_is_blocked_for_both_users(probe_app, alice, bob, status):
    connection = make_connection(alice, bob, status=status)

    for user in (alice, bob):
        response = view_connection_as(probe_app, user, connection.id)
        assert_error(response, 403, CONNECTION_NOT_ACTIVE)


def test_removing_a_connection_blocks_access_but_keeps_updates(probe_app, alice, bob):
    connection = make_connection(alice, bob)
    update = make_update(alice, connection)
    assert view_connection_as(probe_app, bob, connection.id).status_code == 200

    connection.status = "removed"
    db.session.commit()

    for user in (alice, bob):
        response = view_connection_as(probe_app, user, connection.id)
        assert_error(response, 403, CONNECTION_NOT_ACTIVE)
    assert db.session.get(Update, update.id) is not None


def test_missing_connection_gets_404(probe_app, alice):
    response = view_connection_as(probe_app, alice, 999)

    assert_error(response, 404, CONNECTION_NOT_FOUND)


def test_non_numeric_connection_id_gets_json_404(probe_app, alice):
    response = client_for(probe_app, alice).get("/api/_test/connections/abc")

    assert response.status_code == 404
    assert response.is_json


def test_connection_requires_login(probe_app, alice, bob):
    connection = make_connection(alice, bob)

    response = view_connection_as(probe_app, None, connection.id)

    assert response.status_code == 401


# --- get_own_update ------------------------------------------------------------


def test_author_can_change_their_update(probe_app, alice, bob):
    update = make_update(alice, make_connection(alice, bob))

    response = change_update_as(probe_app, alice, update.id)

    assert response.status_code == 200
    assert response.json == {"id": update.id}


def test_recipient_can_change_their_own_update(probe_app, alice, bob):
    # bob received the invite; he can still change what he posted.
    update = make_update(bob, make_connection(alice, bob))

    response = change_update_as(probe_app, bob, update.id)

    assert response.status_code == 200


def test_friend_cannot_change_the_other_users_update(probe_app, alice, bob):
    update = make_update(alice, make_connection(alice, bob))

    response = change_update_as(probe_app, bob, update.id)

    assert_error(response, 403, NOT_UPDATE_AUTHOR)


def test_outsider_cannot_change_an_update(probe_app, alice, bob, carol):
    update = make_update(alice, make_connection(alice, bob))

    response = change_update_as(probe_app, carol, update.id)

    assert_error(response, 403, NOT_UPDATE_AUTHOR)


def test_friend_of_author_cannot_change_update_in_another_connection(
    probe_app, alice, bob, carol
):
    make_connection(alice, bob)
    update = make_update(alice, make_connection(alice, carol))

    response = change_update_as(probe_app, bob, update.id)

    assert_error(response, 403, NOT_UPDATE_AUTHOR)


@pytest.mark.parametrize("status", ["pending", "declined", "removed"])
def test_author_cannot_change_update_once_connection_is_inactive(
    probe_app, alice, bob, status
):
    connection = make_connection(alice, bob)
    update = make_update(alice, connection)
    connection.status = status
    db.session.commit()

    response = change_update_as(probe_app, alice, update.id)

    assert_error(response, 403, CONNECTION_NOT_ACTIVE)


def test_missing_update_gets_404(probe_app, alice):
    response = change_update_as(probe_app, alice, 999)

    assert_error(response, 404, UPDATE_NOT_FOUND)


def test_update_requires_login(probe_app, alice, bob):
    update = make_update(alice, make_connection(alice, bob))

    response = change_update_as(probe_app, None, update.id)

    assert response.status_code == 401

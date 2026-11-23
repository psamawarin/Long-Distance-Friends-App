"""Integration tests for sending connection invitations."""

import pytest
from werkzeug.security import generate_password_hash

from models import Connection, User, db


PASSWORD = "test-password-0001"


def create_user(username):
    user = User(
        username=username,
        password_hash=generate_password_hash(PASSWORD),
        timezone="UTC",
    )
    db.session.add(user)
    db.session.commit()
    return user


def login(client, username):
    return client.post(
        "/api/auth/login",
        json={"username": username, "password": PASSWORD},
    )


def test_list_connections_requires_login(client):
    response = client.get("/api/connections")

    assert response.status_code == 401
    assert response.json == {"error": "authentication required"}


def test_list_connections_separates_pending_and_accepted(app):
    alice = create_user("test_alice")
    bob = create_user("test_bob")
    carol = create_user("test_carol")

    sent = Connection(requester=alice, recipient=bob, status="pending")
    received = Connection(requester=carol, recipient=alice, status="pending")
    accepted = Connection(requester=alice, recipient=bob, status="accepted")
    unrelated = Connection(requester=bob, recipient=carol, status="accepted")
    db.session.add_all([sent, received, accepted, unrelated])
    db.session.commit()

    alice_client = app.test_client()
    assert login(alice_client, alice.username).status_code == 200

    response = alice_client.get("/api/connections")

    assert response.status_code == 200
    assert [item["id"] for item in response.json["pending_sent"]] == [sent.id]
    assert [item["id"] for item in response.json["pending_received"]] == [received.id]
    assert [item["id"] for item in response.json["accepted"]] == [accepted.id]
    assert all(
        item["id"] != unrelated.id
        for item in (
            response.json["pending_sent"]
            + response.json["pending_received"]
            + response.json["accepted"]
        )
    )


def test_list_connections_excludes_declined_and_removed(app):
    alice = create_user("test_alice")
    bob = create_user("test_bob")

    declined = Connection(requester=alice, recipient=bob, status="declined")
    removed = Connection(requester=bob, recipient=alice, status="removed")
    db.session.add_all([declined, removed])
    db.session.commit()

    alice_client = app.test_client()
    login(alice_client, alice.username)

    response = alice_client.get("/api/connections")

    assert response.status_code == 200
    assert response.json == {
        "pending_received": [],
        "pending_sent": [],
        "accepted": [],
    }


def test_send_invitation_requires_login(client):
    response = client.post(
        "/api/connections",
        json={"recipient_username": "test_bob"},
    )

    assert response.status_code == 401
    assert response.json == {"error": "authentication required"}


def test_send_invitation_creates_pending_connection(app):
    alice = create_user("test_alice")
    bob = create_user("test_bob")
    alice_client = app.test_client()
    assert login(alice_client, alice.username).status_code == 200

    response = alice_client.post(
        "/api/connections",
        json={"recipient_username": bob.username},
    )

    assert response.status_code == 201
    assert response.json == {
        "id": response.json["id"],
        "requester_id": alice.id,
        "recipient_id": bob.id,
        "status": "pending",
    }
    connection = db.session.get(Connection, response.json["id"])
    assert connection is not None
    assert connection.status == "pending"


def test_send_invitation_rejects_invalid_request(app):
    create_user("test_alice")
    alice_client = app.test_client()
    login(alice_client, "test_alice")

    assert alice_client.post("/api/connections", data="not-json").status_code == 400
    assert alice_client.post("/api/connections", json={}).status_code == 400
    assert alice_client.post(
        "/api/connections",
        json={"recipient_username": "test_nobody"},
    ).status_code == 404


def test_send_invitation_rejects_self(app):
    alice = create_user("test_alice")
    alice_client = app.test_client()
    login(alice_client, alice.username)

    response = alice_client.post(
        "/api/connections",
        json={"recipient_username": alice.username},
    )

    assert response.status_code == 400
    assert Connection.query.count() == 0


def test_pending_invitation_is_blocked_in_both_directions(app):
    alice = create_user("test_alice")
    bob = create_user("test_bob")
    db.session.add(
        Connection(requester=alice, recipient=bob, status="pending")
    )
    db.session.commit()

    alice_client = app.test_client()
    bob_client = app.test_client()
    login(alice_client, alice.username)
    login(bob_client, bob.username)

    alice_response = alice_client.post(
        "/api/connections",
        json={"recipient_username": bob.username},
    )
    bob_response = bob_client.post(
        "/api/connections",
        json={"recipient_username": alice.username},
    )

    assert alice_response.status_code == 409
    assert bob_response.status_code == 409


def test_accepted_connection_is_blocked_in_both_directions(app):
    alice = create_user("test_alice")
    bob = create_user("test_bob")
    db.session.add(
        Connection(requester=alice, recipient=bob, status="accepted")
    )
    db.session.commit()

    alice_client = app.test_client()
    bob_client = app.test_client()
    login(alice_client, alice.username)
    login(bob_client, bob.username)

    assert alice_client.post(
        "/api/connections",
        json={"recipient_username": bob.username},
    ).status_code == 409
    assert bob_client.post(
        "/api/connections",
        json={"recipient_username": alice.username},
    ).status_code == 409


@pytest.mark.parametrize("old_status", ["declined", "removed"])
def test_new_invitation_is_allowed_after_decline_or_removal(app, old_status):
    alice = create_user("test_alice")
    bob = create_user("test_bob")
    alice_client = app.test_client()
    login(alice_client, alice.username)

    db.session.add(
        Connection(requester=alice, recipient=bob, status=old_status)
    )
    db.session.commit()

    response = alice_client.post(
        "/api/connections",
        json={"recipient_username": bob.username},
    )

    assert response.status_code == 201

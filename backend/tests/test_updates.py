"""Integration tests for update endpoints."""

from datetime import datetime, timedelta, timezone

import pytest
from werkzeug.security import generate_password_hash

from models import Connection, UPDATE_MAX_LENGTH, Update, User, db

PASSWORD = "test-password-0001"


def create_user(username):
    user = User(
        username=username,
        password_hash=generate_password_hash(PASSWORD),
        timezone="Asia/Bangkok",
    )
    db.session.add(user)
    db.session.commit()
    return user


def login(app, username):
    client = app.test_client()
    response = client.post(
        "/api/auth/login",
        json={"username": username, "password": PASSWORD},
    )
    assert response.status_code == 200
    return client


def setup_accepted_connection(app):
    alice = create_user("alice")
    bob = create_user("bob")
    carol = create_user("carol")
    connection = Connection(
        requester_id=alice.id,
        recipient_id=bob.id,
        status="accepted",
    )
    db.session.add(connection)
    db.session.commit()
    return (
        connection,
        alice,
        bob,
        carol,
        login(app, "alice"),
        login(app, "bob"),
        login(app, "carol"),
    )


def test_connected_users_create_and_read_updates_and_list_is_newest(app):
    connection, alice, bob, carol, alice_client, bob_client, _ = setup_accepted_connection(app)

    older = alice_client.post(
        f"/api/connections/{connection.id}/updates",
        json={"body": "  Alice's older update  "},
    )
    assert older.status_code == 201
    assert older.json["body"] == "Alice's older update"
    assert older.json["author_id"] == alice.id

    newer = bob_client.post(
        f"/api/connections/{connection.id}/updates",
        json={"body": "Bob's newer update"},
    )
    assert newer.status_code == 201
    assert newer.json["author_id"] == bob.id

    alice_list = alice_client.get(f"/api/connections/{connection.id}/updates")
    bob_list = bob_client.get(f"/api/connections/{connection.id}/updates")

    assert alice_list.status_code == bob_list.status_code == 200
    assert [item["body"] for item in alice_list.json] == [
        "Bob's newer update",
        "Alice's older update",
    ]
    assert bob_list.json == alice_list.json

    timestamp = datetime.fromisoformat(newer.json["created_at"])
    assert timestamp.utcoffset() == timedelta(0)


def test_list_sorts_by_created_at_then_id(app):
    connection, alice, bob, _, alice_client, _, _ = setup_accepted_connection(app)
    tied_at = datetime.now(timezone.utc).replace(tzinfo=None)

    lower_id = Update(
        author_id=alice.id,
        connection_id=connection.id,
        body="lower id",
        created_at=tied_at,
    )
    db.session.add(lower_id)
    db.session.flush()

    higher_id = Update(
        author_id=bob.id,
        connection_id=connection.id,
        body="higher id",
        created_at=tied_at,
    )
    db.session.add(higher_id)
    db.session.commit()

    response = alice_client.get(f"/api/connections/{connection.id}/updates")

    assert response.status_code == 200
    assert [item["id"] for item in response.json] == [higher_id.id, lower_id.id]


@pytest.mark.parametrize(
    "body",
    ["", "   ", "   \t\n   ", 123, None, ["not", "a", "string"]],
)
def test_empty_whitespace_and_non_string_bodies_are_rejected(app, body):
    connection, _, _, _, alice_client, _, _ = setup_accepted_connection(app)

    response = alice_client.post(
        f"/api/connections/{connection.id}/updates",
        json={"body": body},
    )

    assert response.status_code == 400
    assert "error" in response.json


def test_body_length_limits(app):
    connection, _, _, _, alice_client, _, _ = setup_accepted_connection(app)

    exact = alice_client.post(
        f"/api/connections/{connection.id}/updates",
        json={"body": "x" * UPDATE_MAX_LENGTH},
    )
    over = alice_client.post(
        f"/api/connections/{connection.id}/updates",
        json={"body": "x" * (UPDATE_MAX_LENGTH + 1)},
    )

    assert exact.status_code == 201
    assert len(exact.json["body"]) == UPDATE_MAX_LENGTH
    assert over.status_code == 400
    assert "error" in over.json


def test_non_json_body_is_rejected(app):
    connection, _, _, _, alice_client, _, _ = setup_accepted_connection(app)

    response = alice_client.post(
        f"/api/connections/{connection.id}/updates",
        data="body=hello",
    )

    assert response.status_code == 400
    assert "error" in response.json


def test_logged_out_requests_get_401_on_all_routes(app):
    connection, alice, _, _, _, _, _ = setup_accepted_connection(app)
    update = Update(author_id=alice.id, connection_id=connection.id, body="hello")
    db.session.add(update)
    db.session.commit()
    client = app.test_client()

    responses = [
        client.get(f"/api/connections/{connection.id}/updates"),
        client.post(f"/api/connections/{connection.id}/updates", json={"body": "hello"}),
        client.put(f"/api/updates/{update.id}", json={"body": "changed"}),
        client.delete(f"/api/updates/{update.id}"),
    ]

    assert [response.status_code for response in responses] == [401, 401, 401, 401]


def test_unrelated_user_gets_403_on_all_routes(app):
    connection, alice, _, _, _, bob_client, carol_client = setup_accepted_connection(app)
    update = Update(author_id=alice.id, connection_id=connection.id, body="hello")
    db.session.add(update)
    db.session.commit()

    responses = [
        carol_client.get(f"/api/connections/{connection.id}/updates"),
        carol_client.post(f"/api/connections/{connection.id}/updates", json={"body": "hello"}),
        carol_client.put(f"/api/updates/{update.id}", json={"body": "changed"}),
        carol_client.delete(f"/api/updates/{update.id}"),
    ]

    assert [response.status_code for response in responses] == [403, 403, 403, 403]


@pytest.mark.parametrize("status", ["pending", "declined", "removed"])
def test_inactive_connections_forbid_both_users_on_all_routes(app, status):
    connection, alice, bob, _, _, _, _ = setup_accepted_connection(app)
    connection.status = status
    update = Update(author_id=alice.id, connection_id=connection.id, body="hello")
    db.session.add(update)
    db.session.commit()

    alice_client = login(app, "alice")
    bob_client = login(app, "bob")

    for client in (alice_client, bob_client):
        responses = [
            client.get(f"/api/connections/{connection.id}/updates"),
            client.post(f"/api/connections/{connection.id}/updates", json={"body": "hello"}),
            client.put(f"/api/updates/{update.id}", json={"body": "changed"}),
            client.delete(f"/api/updates/{update.id}"),
        ]
        assert [response.status_code for response in responses] == [403, 403, 403, 403]


def test_unknown_connection_and_update_ids_return_404(app):
    _, _, _, _, alice_client, _, _ = setup_accepted_connection(app)

    assert alice_client.get("/api/connections/999999/updates").status_code == 404
    assert alice_client.post(
        "/api/connections/999999/updates",
        json={"body": "hello"},
    ).status_code == 404
    assert alice_client.put(
        "/api/updates/999999",
        json={"body": "changed"},
    ).status_code == 404
    assert alice_client.delete("/api/updates/999999").status_code == 404


def test_owner_can_edit_and_delete_friend_cannot(app):
    connection, alice, bob, _, alice_client, bob_client, _ = setup_accepted_connection(app)
    update = Update(author_id=alice.id, connection_id=connection.id, body="original")
    db.session.add(update)
    db.session.commit()

    friend_edit = bob_client.put(
        f"/api/updates/{update.id}",
        json={"body": "friend edit"},
    )
    friend_delete = bob_client.delete(f"/api/updates/{update.id}")

    assert friend_edit.status_code == 403
    assert friend_delete.status_code == 403

    unchanged = alice_client.get(f"/api/connections/{connection.id}/updates")
    assert unchanged.status_code == 200
    assert unchanged.json[0]["body"] == "original"

    owner_edit = alice_client.put(
        f"/api/updates/{update.id}",
        json={"body": "  changed by owner  "},
    )
    assert owner_edit.status_code == 200
    assert owner_edit.json["body"] == "changed by owner"

    owner_delete = alice_client.delete(f"/api/updates/{update.id}")
    assert owner_delete.status_code == 204
    assert alice_client.delete(f"/api/updates/{update.id}").status_code == 404

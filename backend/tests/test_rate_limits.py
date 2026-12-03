from werkzeug.security import generate_password_hash

from models import Connection, Update, User, db


PASSWORD = "test-password-0001"
RATE_LIMIT_ERROR = {"error": "Too many requests, try again later"}


def create_user(username):
    user = User(
        username=username,
        password_hash=generate_password_hash(PASSWORD),
        timezone="UTC",
    )
    db.session.add(user)
    db.session.commit()
    return user


def login(app, username, password=PASSWORD, remote_addr="192.0.2.1"):
    client = app.test_client()
    client.environ_base["REMOTE_ADDR"] = remote_addr
    response = client.post(
        "/api/auth/login",
        json={"username": username, "password": password},
    )
    return client, response


def test_login_limit_is_per_ip_and_username(app):
    create_user("test_alice")
    create_user("test_bob")

    alice_client, _ = login(app, "test_alice", password="wrong-password")
    for _ in range(4):
        response = alice_client.post(
            "/api/auth/login",
            json={"username": "test_alice", "password": "wrong-password"},
        )
        assert response.status_code == 401

    limited = alice_client.post(
        "/api/auth/login",
        json={"username": "test_alice", "password": "wrong-password"},
    )
    assert limited.status_code == 429
    assert limited.json == RATE_LIMIT_ERROR

    _, different_username = login(
        app, "test_bob", password="wrong-password"
    )
    assert different_username.status_code == 401

    _, different_ip = login(
        app,
        "test_alice",
        password="wrong-password",
        remote_addr="192.0.2.2",
    )
    assert different_ip.status_code == 401


def test_invitation_limit_is_ten_per_hour(app):
    alice = create_user("test_alice")
    bob = create_user("test_bob")
    client, response = login(app, alice.username)
    assert response.status_code == 200

    for number in range(10):
        response = client.post(
            "/api/connections",
            json={"recipient_username": bob.username},
        )
        assert response.status_code == (201 if number == 0 else 409)

    limited = client.post(
        "/api/connections",
        json={"recipient_username": bob.username},
    )
    assert limited.status_code == 429
    assert limited.json == RATE_LIMIT_ERROR
    assert client.get("/api/connections").status_code == 200


def test_post_limit_is_per_user_and_five_per_minute(app):
    alice = create_user("test_alice")
    bob = create_user("test_bob")
    connection = Connection(requester=alice, recipient=bob, status="accepted")
    db.session.add(connection)
    db.session.commit()

    alice_client, alice_login = login(app, alice.username)
    bob_client, bob_login = login(app, bob.username)
    assert alice_login.status_code == bob_login.status_code == 200

    for number in range(5):
        response = alice_client.post(
            f"/api/connections/{connection.id}/updates",
            json={"body": f"Update {number}"},
        )
        assert response.status_code == 201

    limited = alice_client.post(
        f"/api/connections/{connection.id}/updates",
        json={"body": "One too many"},
    )
    assert limited.status_code == 429
    assert limited.json == RATE_LIMIT_ERROR

    separate_user = bob_client.post(
        f"/api/connections/{connection.id}/updates",
        json={"body": "Bob's update"},
    )
    assert separate_user.status_code == 201


def test_edit_limit_is_thirty_per_hour(app):
    alice = create_user("test_alice")
    bob = create_user("test_bob")
    connection = Connection(requester=alice, recipient=bob, status="accepted")
    update = Update(author=alice, connection=connection, body="Original")
    db.session.add_all([connection, update])
    db.session.commit()
    client, response = login(app, alice.username)
    assert response.status_code == 200

    for number in range(30):
        response = client.put(
            f"/api/updates/{update.id}",
            json={"body": f"Edit {number}"},
        )
        assert response.status_code == 200

    limited = client.put(
        f"/api/updates/{update.id}",
        json={"body": "Edit 31"},
    )
    assert limited.status_code == 429
    assert limited.json == RATE_LIMIT_ERROR

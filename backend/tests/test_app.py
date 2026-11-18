import pytest
from sqlalchemy.exc import IntegrityError

from models import Connection, Update, User, db


def make_user(username: str) -> User:
    user = User(username=username, password_hash="not-a-real-hash", timezone="Asia/Bangkok")
    db.session.add(user)
    db.session.flush()
    return user


def test_health_reports_database_ok(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json == {"status": "ok", "database": "ok"}


def test_tables_are_created(app):
    assert {"users", "connections", "updates"} <= set(db.metadata.tables)


def test_update_belongs_to_connection_and_author(app):
    alice, bob = make_user("test_alice"), make_user("test_bob")
    connection = Connection(requester=alice, recipient=bob, status="accepted")
    update = Update(author=alice, connection=connection, body="Hello from Bangkok")
    db.session.add_all([connection, update])
    db.session.commit()

    assert connection.status == "accepted"
    assert connection.includes(bob.id)
    assert connection.updates == [update]
    assert update.created_at is not None


def test_connection_with_self_is_rejected(app):
    alice = make_user("test_alice")
    db.session.add(Connection(requester=alice, recipient=alice))

    with pytest.raises(IntegrityError):
        db.session.commit()


def test_unknown_connection_status_is_rejected(app):
    alice, bob = make_user("test_alice"), make_user("test_bob")
    db.session.add(Connection(requester=alice, recipient=bob, status="maybe"))

    with pytest.raises(IntegrityError):
        db.session.commit()


@pytest.mark.parametrize("body", ["", "x" * 101])
def test_update_body_length_is_enforced(app, body):
    alice, bob = make_user("test_alice"), make_user("test_bob")
    connection = Connection(requester=alice, recipient=bob, status="accepted")
    db.session.add(Update(author=alice, connection=connection, body=body))

    with pytest.raises(IntegrityError):
        db.session.commit()

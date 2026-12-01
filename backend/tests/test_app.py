import pytest
from flask import Blueprint, abort
from sqlalchemy.exc import DataError, IntegrityError

from app import create_app
from models import Connection, Update, User, db

errors_probe = Blueprint("probe_errors", __name__, url_prefix="/api/_test")


@errors_probe.get("/conflict")
def conflict():
    abort(409, "custom message")


@errors_probe.get("/forbidden")
def forbidden():
    abort(403)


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


def test_unknown_api_path_returns_json_404(client):
    response = client.get("/api/does-not-exist")

    assert response.status_code == 404
    assert response.json == {"error": "not found"}


def test_wrong_method_returns_json_405(client):
    response = client.post("/api/health")

    assert response.status_code == 405
    assert response.json == {"error": "method not allowed"}


@pytest.fixture()
def errors_client():
    app = create_app({"TESTING": True, "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:"})
    app.register_blueprint(errors_probe)
    return app.test_client()


def test_abort_with_a_message_returns_that_message(errors_client):
    response = errors_client.get("/api/_test/conflict")

    assert response.status_code == 409
    assert response.json == {"error": "custom message"}


def test_bare_abort_returns_the_default_message(errors_client):
    response = errors_client.get("/api/_test/forbidden")

    assert response.status_code == 403
    assert response.json == {"error": "forbidden"}


@pytest.mark.parametrize("body", ["", "x" * 101])
def test_update_body_length_is_enforced(app, body):
    alice, bob = make_user("test_alice"), make_user("test_bob")
    connection = Connection(requester=alice, recipient=bob, status="accepted")
    db.session.add(Update(author=alice, connection=connection, body=body))

    # SQLite rejects both via the CHECK constraint (IntegrityError); PostgreSQL
    # rejects an over-long body at the VARCHAR(100) column first (DataError).
    with pytest.raises((IntegrityError, DataError)):
        db.session.commit()

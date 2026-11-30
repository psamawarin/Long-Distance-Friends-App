"""Connection invitation routes."""

from datetime import datetime, timezone

from flask import Blueprint, abort, g, request
from sqlalchemy import and_, func, or_
from sqlalchemy.exc import IntegrityError

from access import login_required
from models import Connection, Update, User, db

bp = Blueprint("connections", __name__, url_prefix="/api/connections")


def _connection_to_dict(connection: Connection) -> dict[str, object]:
    return {
        "id": connection.id,
        "requester_id": connection.requester_id,
        "recipient_id": connection.recipient_id,
        "status": connection.status,
    }


def _as_utc(timestamp: datetime) -> datetime:
    if timestamp.tzinfo is None:
        timestamp = timestamp.replace(tzinfo=timezone.utc)
    return timestamp.astimezone(timezone.utc)


def _connection_list_item(
    connection: Connection, last_update_at: datetime | None
) -> dict[str, object]:
    created_at = connection.created_at
    if created_at is not None and created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)

    if last_update_at is not None:
        last_update_at = _as_utc(last_update_at)

    return {
        "id": connection.id,
        "requester": connection.requester.to_dict(),
        "recipient": connection.recipient.to_dict(),
        "requester_id": connection.requester_id,
        "recipient_id": connection.recipient_id,
        "status": connection.status,
        "created_at": created_at.isoformat() if created_at else None,
        "last_update_at": last_update_at.isoformat() if last_update_at else None,
    }


@bp.get("")
@login_required
def list_connections():
    latest_updates = (
        db.select(
            Update.connection_id,
            func.max(Update.created_at).label("last_update_at"),
        )
        .group_by(Update.connection_id)
        .subquery()
    )

    connections = (
        db.session.execute(
            db.select(Connection, latest_updates.c.last_update_at)
            .outerjoin(
                latest_updates,
                latest_updates.c.connection_id == Connection.id,
            )
            .where(
                or_(
                    Connection.requester_id == g.user.id,
                    Connection.recipient_id == g.user.id,
                )
            )
            .order_by(Connection.created_at.desc(), Connection.id.desc())
        )
        .all()
    )

    pending_received = []
    pending_sent = []
    accepted: list[tuple[datetime, int, dict[str, object]]] = []

    for connection, last_update_at in connections:
        item = _connection_list_item(connection, last_update_at)
        if connection.status == "pending":
            if connection.recipient_id == g.user.id:
                pending_received.append(item)
            else:
                pending_sent.append(item)
        elif connection.status == "accepted":
            sort_timestamp = _as_utc(last_update_at or connection.created_at)
            accepted.append((sort_timestamp, connection.id, item))

    accepted.sort(key=lambda item: (item[0], item[1]), reverse=True)

    return {
        "pending_received": pending_received,
        "pending_sent": pending_sent,
        "accepted": [item for _, _, item in accepted],
    }, 200


def _pending_invitation_for_recipient(connection_id: int) -> Connection:
    connection = db.session.get(Connection, connection_id)
    if connection is None:
        abort(404, "Connection not found")
    if connection.recipient_id != g.user.id:
        abort(403, "Only the invited user can accept or decline this invitation")
    if connection.status != "pending":
        abort(409, "Invitation is not pending")
    return connection


@bp.post("/<int:connection_id>/accept")
@login_required
def accept_invitation(connection_id):
    connection = _pending_invitation_for_recipient(connection_id)
    connection.status = "accepted"
    db.session.commit()
    return _connection_to_dict(connection), 200


@bp.post("/<int:connection_id>/decline")
@login_required
def decline_invitation(connection_id):
    connection = _pending_invitation_for_recipient(connection_id)
    connection.status = "declined"
    db.session.commit()
    return _connection_to_dict(connection), 200


@bp.delete("/<int:connection_id>")
@login_required
def remove_connection(connection_id):
    connection = db.session.get(Connection, connection_id)
    if connection is None:
        abort(404, "Connection not found")
    if not connection.includes(g.user.id):
        abort(403, "You are not part of this connection")
    if connection.status != "accepted":
        abort(409, "Only accepted connections can be removed")

    connection.status = "removed"
    db.session.commit()
    return _connection_to_dict(connection), 200


@bp.post("")
@login_required
def send_invitation():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return {"error": "Request body must be JSON"}, 400

    recipient_username = data.get("recipient_username")
    if recipient_username is None:
        recipient_username = data.get("username")

    recipient_id = data.get("recipient_id")
    recipient = None

    if isinstance(recipient_id, int) and not isinstance(recipient_id, bool):
        recipient = db.session.get(User, recipient_id)
    elif isinstance(recipient_username, str) and recipient_username:
        recipient = db.session.execute(
            db.select(User).filter_by(username=recipient_username)
        ).scalar_one_or_none()
    else:
        return {"error": "Recipient username is required"}, 400

    if recipient is None:
        return {"error": "User not found"}, 404
    if recipient.id == g.user.id:
        return {"error": "You cannot invite yourself"}, 400

    pair_filter = or_(
        and_(
            Connection.requester_id == g.user.id,
            Connection.recipient_id == recipient.id,
        ),
        and_(
            Connection.requester_id == recipient.id,
            Connection.recipient_id == g.user.id,
        ),
    )
    existing = (
        db.session.execute(db.select(Connection).where(pair_filter))
        .scalars()
        .all()
    )

    if any(connection.status == "pending" for connection in existing):
        return {"error": "Invitation already pending"}, 409
    if any(connection.status == "accepted" for connection in existing):
        return {"error": "Already connected"}, 409

    connection = Connection(
        requester_id=g.user.id,
        recipient_id=recipient.id,
        status="pending",
    )
    db.session.add(connection)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return {"error": "Could not create invitation"}, 409

    return _connection_to_dict(connection), 201
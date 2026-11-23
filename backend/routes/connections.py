"""Connection invitation routes."""

from flask import Blueprint, g, request
from sqlalchemy import and_, or_
from sqlalchemy.exc import IntegrityError

from access import login_required
from models import Connection, User, db

bp = Blueprint("connections", __name__, url_prefix="/api/connections")


def _connection_to_dict(connection: Connection) -> dict[str, object]:
    return {
        "id": connection.id,
        "requester_id": connection.requester_id,
        "recipient_id": connection.recipient_id,
        "status": connection.status,
    }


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
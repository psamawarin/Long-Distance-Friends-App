"""Update routes for accepted connections."""

from datetime import timezone

from flask import Blueprint, g, request

from access import get_connection_for_member, get_own_update, login_required
from models import UPDATE_MAX_LENGTH, Update, db
from rate_limits import limiter

bp = Blueprint("updates", __name__, url_prefix="/api")


def _utc_iso(value) -> str | None:
    if value is None:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    else:
        value = value.astimezone(timezone.utc)
    return value.isoformat()


def _update_to_dict(update: Update) -> dict[str, object]:
    return {
        "id": update.id,
        "connection_id": update.connection_id,
        "author_id": update.author_id,
        "author": update.author.to_dict(),
        "body": update.body,
        "created_at": _utc_iso(update.created_at),
        "updated_at": _utc_iso(update.updated_at),
    }


def _validated_body() -> tuple[str | None, tuple[dict[str, str], int] | None]:
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return None, ({"error": "Request body must be JSON"}, 400)

    body = data.get("body")
    if not isinstance(body, str):
        return None, ({"error": "Body must be a non-empty string"}, 400)

    body = body.strip()
    if not body:
        return None, ({"error": "Body must be a non-empty string"}, 400)
    if len(body) > UPDATE_MAX_LENGTH:
        return None, (
            {"error": f"Body must be at most {UPDATE_MAX_LENGTH} characters"},
            400,
        )
    return body, None


@bp.get("/connections/<int:connection_id>/updates")
@login_required
def list_updates(connection_id):
    get_connection_for_member(connection_id)
    updates = db.session.execute(
        db.select(Update)
        .where(Update.connection_id == connection_id)
        .order_by(Update.created_at.desc(), Update.id.desc())
    ).scalars().all()
    return [_update_to_dict(update) for update in updates], 200


@bp.post("/connections/<int:connection_id>/updates")
@login_required
@limiter.limit("30 per hour")
@limiter.limit("5 per minute")
def post_update(connection_id):
    connection = get_connection_for_member(connection_id)
    body, error = _validated_body()
    if error is not None:
        return error

    update = Update(
        author_id=g.user.id,
        connection_id=connection.id,
        body=body,
    )
    db.session.add(update)
    db.session.commit()
    return _update_to_dict(update), 201


@bp.put("/updates/<int:update_id>")
@login_required
@limiter.limit("30 per hour")
def edit_update(update_id):
    update = get_own_update(update_id)
    body, error = _validated_body()
    if error is not None:
        return error

    update.body = body
    db.session.commit()
    return _update_to_dict(update), 200


@bp.delete("/updates/<int:update_id>")
@login_required
def delete_update(update_id):
    update = get_own_update(update_id)
    db.session.delete(update)
    db.session.commit()
    return "", 204

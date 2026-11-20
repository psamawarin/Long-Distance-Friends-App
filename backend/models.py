from datetime import datetime, timezone

from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import check_password_hash, generate_password_hash

db = SQLAlchemy()

UPDATE_MAX_LENGTH = 100
CONNECTION_STATUSES = ("pending", "accepted", "declined", "removed")


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    # IANA time zone name, e.g. "Asia/Bangkok"; used to display timestamps.
    timezone = db.Column(db.String(64), nullable=False, default="UTC")
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    updates = db.relationship("Update", back_populates="author")

    def set_password(self, password: str) -> None:
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)

    def to_dict(self) -> dict[str, object]:
        """Public fields only; never includes the password hash."""
        created_at = self.created_at
        if created_at is not None and created_at.tzinfo is None:
            # SQLite drops the time zone; stored values are always UTC.
            created_at = created_at.replace(tzinfo=timezone.utc)
        return {
            "id": self.id,
            "username": self.username,
            "timezone": self.timezone,
            "created_at": created_at.isoformat() if created_at else None,
        }


class Connection(db.Model):
    """An invite between exactly two users; becomes a connection once accepted."""

    __tablename__ = "connections"
    __table_args__ = (
        db.CheckConstraint("requester_id <> recipient_id", name="ck_connection_not_self"),
        db.CheckConstraint(
            "status IN ('pending', 'accepted', 'declined', 'removed')",
            name="ck_connection_status",
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    requester_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    recipient_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    status = db.Column(db.String(20), nullable=False, default="pending")
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    requester = db.relationship("User", foreign_keys=[requester_id])
    recipient = db.relationship("User", foreign_keys=[recipient_id])
    updates = db.relationship(
        "Update", back_populates="connection", cascade="all, delete-orphan"
    )

    def includes(self, user_id: int) -> bool:
        return user_id in (self.requester_id, self.recipient_id)


class Update(db.Model):
    """A short text update visible only to the two users in its connection."""

    __tablename__ = "updates"
    __table_args__ = (
        db.CheckConstraint(
            f"length(body) BETWEEN 1 AND {UPDATE_MAX_LENGTH}", name="ck_update_body_length"
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    author_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    connection_id = db.Column(
        db.Integer, db.ForeignKey("connections.id"), nullable=False, index=True
    )
    body = db.Column(db.String(UPDATE_MAX_LENGTH), nullable=False)
    # Stored in UTC; converted to each user's local time on display.
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    author = db.relationship("User", back_populates="updates")
    connection = db.relationship("Connection", back_populates="updates")

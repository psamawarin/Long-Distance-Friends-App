from flask import Flask
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from werkzeug.exceptions import HTTPException

from config import Config
from models import db
from rate_limits import limiter
from routes.auth import bp as auth_bp
from routes.connections import bp as connections_bp
from routes.updates import bp as updates_bp

# Short messages used when abort() is called without a description.
DEFAULT_ERROR_MESSAGES = {
    400: "bad request",
    403: "forbidden",
    404: "not found",
    405: "method not allowed",
    409: "conflict",
    429: "Too many requests, try again later",
}


def json_error(error: HTTPException) -> tuple[dict[str, str], int]:
    """Return errors as {"error": message} JSON instead of Flask's HTML pages.

    abort(403, "message") uses that message; a bare abort(403) or a Flask-raised
    error (unknown URL, wrong method) gets the short default above.
    """
    code = error.code or 500
    message = error.description
    if not message or message == type(error).description:
        message = DEFAULT_ERROR_MESSAGES.get(code, error.name.lower())
    if code == 429:
        message = DEFAULT_ERROR_MESSAGES[429]
    return {"error": message}, code


def create_app(config_overrides: dict[str, object] | None = None) -> Flask:
    app = Flask(__name__)
    app.config.from_object(Config)
    if config_overrides:
        app.config.update(config_overrides)
    db.init_app(app)
    limiter.init_app(app)
    app.register_blueprint(auth_bp)
    app.register_blueprint(connections_bp)
    app.register_blueprint(updates_bp)
    for code in DEFAULT_ERROR_MESSAGES:
        app.register_error_handler(code, json_error)

    @app.cli.command("init-db")
    def init_db() -> None:
        """Create all tables that do not exist yet."""
        db.create_all()
        print("Initialized the database.")

    @app.get("/api/health")
    def health() -> tuple[dict[str, str], int]:
        try:
            db.session.execute(text("SELECT 1"))
        except SQLAlchemyError:
            return {"status": "error", "database": "unreachable"}, 503
        return {"status": "ok", "database": "ok"}, 200

    return app


app = create_app()

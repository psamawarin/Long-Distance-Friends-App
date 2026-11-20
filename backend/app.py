from flask import Flask
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from config import Config
from models import db
from routes.auth import bp as auth_bp


def create_app(config_overrides: dict[str, object] | None = None) -> Flask:
    app = Flask(__name__)
    app.config.from_object(Config)
    if config_overrides:
        app.config.update(config_overrides)
    db.init_app(app)
    app.register_blueprint(auth_bp)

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

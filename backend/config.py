import os

DEFAULT_DATABASE_URL = (
    "postgresql+psycopg://app_user:app_password@localhost:5432/long_distance_friends"
)


class Config:
    """Configuration read from environment variables (see .env.example)."""

    # The fallback key is for local development only; set SECRET_KEY in .env.
    SECRET_KEY = os.getenv("SECRET_KEY", "local-development-only")
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL)
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Session cookie hardening; the frontend reaches the API through the Vite
    # proxy, so cookies stay same-origin.
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"

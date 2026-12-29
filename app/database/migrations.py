"""Brings the database schema up to date when the service starts."""

from __future__ import annotations

from pathlib import Path

from alembic.config import Config
from sqlalchemy import create_engine, inspect

from alembic import command
from app.config import get_settings
from app.logger import get_logger

LOGGER = get_logger(__name__)
ROOT = Path(__file__).resolve().parents[2]


def migrate() -> None:
    """Create the tables, or change them to what this version needs."""
    engine = create_engine(get_settings().database_url)
    try:
        tables = set(inspect(engine).get_table_names())
    finally:
        engine.dispose()

    if "pending_requests" in tables and "alembic_version" not in tables:
        # Not made by Alembic, so there is no telling which migrations it needs
        LOGGER.warning("database_not_managed_by_alembic")
        return

    config = Config(str(ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(ROOT / "alembic"))
    config.attributes["keep_logging"] = True
    command.upgrade(config, "head")

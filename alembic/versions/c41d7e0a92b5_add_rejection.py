"""add_rejection

Revision ID: c41d7e0a92b5
Revises: 9cb22dd7adfe
Create Date: 2026-12-29 05:00:00

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c41d7e0a92b5"
down_revision: str | Sequence[str] | None = "9cb22dd7adfe"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table("pending_requests") as batch:
        batch.add_column(sa.Column("rejected_at", sa.DateTime(), nullable=True))
        batch.add_column(sa.Column("rejected_by", sa.String(length=255), nullable=True))
        batch.add_column(
            sa.Column("rejection_reason", sa.String(length=500), nullable=True)
        )


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table("pending_requests") as batch:
        batch.drop_column("rejection_reason")
        batch.drop_column("rejected_by")
        batch.drop_column("rejected_at")

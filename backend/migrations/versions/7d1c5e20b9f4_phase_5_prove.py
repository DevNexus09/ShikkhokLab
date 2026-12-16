"""phase 5 prove

Revision ID: 7d1c5e20b9f4
Revises: 6302287805e3
Create Date: 2026-12-13 15:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

from app.db import views

# revision identifiers, used by Alembic.
revision: str = "7d1c5e20b9f4"
down_revision: str | Sequence[str] | None = "6302287805e3"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "diagnostics", sa.Column("kind", sa.Text(), server_default="check", nullable=False)
    )
    op.create_check_constraint(
        op.f("ck_diagnostics_kind"), "diagnostics", "kind in ('check', 'recheck')"
    )
    op.add_column("rechecks", sa.Column("sheets_id", sa.Text(), nullable=True))
    op.create_unique_constraint(op.f("uq_rechecks_sheets_id"), "rechecks", ["sheets_id"])
    op.create_foreign_key(
        op.f("fk_rechecks_sheets_id_diagnostics"), "rechecks", "diagnostics", ["sheets_id"], ["id"]
    )
    op.add_column(
        "reteach_packs", sa.Column("status", sa.Text(), server_default="ready", nullable=False)
    )
    op.add_column(
        "reteach_packs",
        sa.Column("version", sa.SmallInteger(), server_default="1", nullable=False),
    )
    op.create_check_constraint(
        op.f("ck_reteach_packs_status"),
        "reteach_packs",
        "status in ('generating', 'ready', 'failed')",
    )
    for statement in views.CREATE:
        op.execute(statement)


def downgrade() -> None:
    """Downgrade schema. The older app would list a re-check's own sheets as a test, and show
    unfinished packs."""
    for statement in views.DROP:
        op.execute(statement)
    op.execute("delete from reteach_packs where status <> 'ready'")
    op.drop_column("reteach_packs", "version")
    op.drop_constraint(op.f("ck_reteach_packs_status"), "reteach_packs", type_="check")
    op.drop_column("reteach_packs", "status")
    op.drop_constraint(op.f("fk_rechecks_sheets_id_diagnostics"), "rechecks", type_="foreignkey")
    op.drop_constraint(op.f("uq_rechecks_sheets_id"), "rechecks", type_="unique")
    op.drop_column("rechecks", "sheets_id")
    op.execute("delete from diagnostics where kind = 'recheck'")
    op.drop_constraint(op.f("ck_diagnostics_kind"), "diagnostics", type_="check")
    op.drop_column("diagnostics", "kind")

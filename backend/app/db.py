import os
import warnings
from collections.abc import Iterator
from pathlib import Path
from typing import Annotated

from fastapi import Depends
from sqlalchemy import inspect, text
from sqlmodel import Session, SQLModel, create_engine, select

# SQLite has no native DECIMAL type. Amounts are stored with 2 decimal places,
# which is precise enough for this app.
warnings.filterwarnings(
    "ignore", message=r"Dialect sqlite\+pysqlite does \*not\* support Decimal"
)

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "travel_notes.db"
DATABASE_URL = os.environ.get("TRAVEL_NOTES_DB_URL", f"sqlite:///{DEFAULT_DB_PATH}")

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})


def init_db() -> None:
    # Import models so their tables are registered on the metadata.
    from app import models  # noqa: F401

    SQLModel.metadata.create_all(engine)
    migrate(engine)


def migrate(engine) -> None:
    """Small in-place upgrades for databases made by older versions (no Alembic)."""
    from app.models import Item, Trip

    columns = {c["name"] for c in inspect(engine).get_columns("item")}
    new_columns = {
        "trip_id": "INTEGER REFERENCES trip(id)",
        "home_amount": "NUMERIC(12, 2)",
        "home_currency": "VARCHAR(3)",
        "exchange_rate": "FLOAT",
        "rate_date": "DATE",
    }
    with Session(engine) as session:
        for name, sql_type in new_columns.items():
            if name not in columns:
                session.exec(text(f"ALTER TABLE item ADD COLUMN {name} {sql_type}"))
        session.exec(text("CREATE INDEX IF NOT EXISTS ix_item_trip_id ON item (trip_id)"))
        session.commit()
        # Entries from before trips existed go into one trip, named after its first stay.
        loose = session.exec(select(Item).where(Item.trip_id == None)).all()  # noqa: E711
        if loose:
            first = min((i for i in loose if i.city), key=lambda i: i.start_datetime, default=None)
            trip = Trip(name=f"{first.city.strip().title()} trip" if first else "My trip")
            session.add(trip)
            session.flush()
            for item in loose:
                item.trip_id = trip.id
                session.add(item)
            session.commit()


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session


SessionDep = Annotated[Session, Depends(get_session)]

import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlmodel import Session

from app.db import engine, init_db
from app.routes import flights, geocode, items, plan, rates, trips


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    # Convert entries saved offline (or before conversion existed) without delaying start.
    threading.Thread(target=refresh_conversions, daemon=True).start()
    yield


def refresh_conversions() -> None:
    from app.services import fx

    try:
        with Session(engine) as session:
            changed = fx.refresh_conversions(session)
        if changed:
            logging.getLogger("uvicorn.error").info("Converted %d entries to the home currency", changed)
    except Exception:  # noqa: BLE001 - never break startup over exchange rates
        logging.getLogger("uvicorn.error").exception("Could not update currency conversions")


app = FastAPI(title="Travel Notes", lifespan=lifespan)
app.include_router(trips.router)
app.include_router(items.router)
app.include_router(geocode.router)
app.include_router(flights.router)
app.include_router(plan.router)
app.include_router(rates.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}

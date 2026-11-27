from collections import defaultdict

from fastapi import APIRouter, HTTPException
from sqlmodel import Session, select

from app.db import SessionDep
from app.models import Item, Trip, TripCreate, TripRead, TripUpdate
from app.services.summary import build_trip

router = APIRouter(prefix="/api", tags=["trips"])


def get_trip_or_404(session: Session, trip_id: int) -> Trip:
    trip = session.get(Trip, trip_id)
    if trip is None:
        raise HTTPException(status_code=404, detail="Trip not found")
    return trip


def trip_items(session: Session, trip_id: int) -> list[Item]:
    return list(session.exec(select(Item).where(Item.trip_id == trip_id)).all())


@router.get("/trips", response_model=list[TripRead])
def list_trips(session: SessionDep):
    by_trip: dict[int, list[Item]] = defaultdict(list)
    for item in session.exec(select(Item)).all():
        by_trip[item.trip_id].append(item)
    trips = [build_trip(t, by_trip[t.id]) for t in session.exec(select(Trip)).all()]
    # Newest first; trips without entries yet by when they were started.
    return sorted(trips, key=lambda t: (t.start or t.created_at.date(), t.id), reverse=True)


@router.get("/trips/{trip_id}", response_model=TripRead)
def read_trip(trip_id: int, session: SessionDep):
    return build_trip(get_trip_or_404(session, trip_id), trip_items(session, trip_id))


@router.post("/trips", response_model=TripRead, status_code=201)
def create_trip(payload: TripCreate, session: SessionDep):
    trip = Trip.model_validate(payload)
    session.add(trip)
    session.commit()
    session.refresh(trip)
    return build_trip(trip, [])


@router.put("/trips/{trip_id}", response_model=TripRead)
def update_trip(trip_id: int, payload: TripUpdate, session: SessionDep):
    trip = get_trip_or_404(session, trip_id)
    trip.sqlmodel_update(payload.model_dump(exclude_unset=True, exclude_none=True))
    session.add(trip)
    session.commit()
    session.refresh(trip)
    return build_trip(trip, trip_items(session, trip_id))


@router.delete("/trips/{trip_id}", status_code=204)
def delete_trip(trip_id: int, session: SessionDep):
    """Deletes the trip with all its entries."""
    trip = get_trip_or_404(session, trip_id)
    for item in trip_items(session, trip_id):
        session.delete(item)
    session.delete(trip)
    session.commit()

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from app.db import SessionDep
from app.models import Item, PlanRequest, PlanResponse, Trip
from app.services.summary import build_trip
from app.services import planner

router = APIRouter(prefix="/api", tags=["plan"])


@router.post("/plan", response_model=PlanResponse)
def make_plan(request: PlanRequest, session: SessionDep):
    try:
        items = list(session.exec(select(Item)).all())
        if request.trip_id is None:
            return planner.plan(request, items)
        others = [
            build_trip(trip, [i for i in items if i.trip_id == trip.id])
            for trip in session.exec(select(Trip).where(Trip.id != request.trip_id)).all()
        ]
        return planner.plan(
            request,
            [i for i in items if i.trip_id == request.trip_id],
            other_trips=[t for t in others if t.start],
        )
    except planner.PlannerNotConfigured as exc:
        raise HTTPException(
            status_code=503, detail="Planning is not set up. Add GEMINI_API_KEY to backend/.env"
        ) from exc
    except planner.PlannerError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

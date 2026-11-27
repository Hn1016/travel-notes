from datetime import date

from sqlalchemy import text
from sqlalchemy.schema import CreateTable
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, create_engine, select

from app.db import migrate
from app.models import Item, PlanRequest, Trip, TripRead
from app.services import planner
from tests.conftest import add, flight, hotel


def new_trip(client, name, **fields):
    response = client.post("/api/trips", json={"name": name, **fields})
    assert response.status_code == 201, response.text
    return response.json()


def test_trip_crud_and_stats(client):
    china = new_trip(client, "  China  ")
    assert (china["name"], china["status"], china["entries"], china["start"]) == ("China", "planning", 0, None)
    assert client.post("/api/trips", json={"name": " "}).status_code == 422

    flight(client, "ZRH", "PVG", "2026-12-17T13:00", "2026-12-18T07:00", trip_id=china["id"], amount="700")
    hotel(client, "Shanghai", "2026-12-18", "2026-12-21", trip_id=china["id"], amount="300")
    hotel(client, "shanghai", "2026-12-21", "2026-12-23", trip_id=china["id"], amount="200")
    hotel(client, "Beijing", "2026-12-23", "2026-12-26", trip_id=china["id"], amount="90", currency="EUR")
    japan = new_trip(client, "Japan")
    hotel(client, "Tokyo", "2027-03-01", "2027-03-05", trip_id=japan["id"])

    trip = client.get(f"/api/trips/{china['id']}").json()
    assert (trip["start"], trip["end"], trip["nights"]) == ("2026-12-17", "2026-12-26", 8)
    assert trip["cities"] == ["Shanghai", "Beijing"]
    assert (trip["flights"], trip["entries"]) == (1, 4)
    assert trip["totals"] == {"CHF": 1200.0, "EUR": 90.0}

    # Newest trip first.
    assert [t["name"] for t in client.get("/api/trips").json()] == ["Japan", "China"]

    # Entries and summary per trip.
    assert len(client.get(f"/api/items?trip_id={japan['id']}").json()) == 1
    assert client.get(f"/api/summary?trip_id={china['id']}").json()["nights"] == 8
    assert client.get("/api/summary").json()["nights"] == 12

    saved = client.put(f"/api/trips/{china['id']}", json={"name": "China 2026", "status": "saved"}).json()
    assert (saved["name"], saved["status"], saved["nights"]) == ("China 2026", "saved", 8)

    # Deleting a trip deletes its entries, not other trips' entries.
    assert client.delete(f"/api/trips/{china['id']}").status_code == 204
    assert client.get(f"/api/trips/{china['id']}").status_code == 404
    assert len(client.get("/api/items").json()) == 1


def test_entry_needs_an_existing_trip(client):
    response = client.post("/api/items", json={
        "type": "other", "title": "Visa", "start_datetime": "2026-12-01T12:00", "trip_id": 99})
    assert response.status_code == 422
    trip = new_trip(client, "China")
    other = add(client, type="other", title="Visa", start_datetime="2026-12-01T12:00", trip_id=trip["id"])
    moved = client.put(f"/api/items/{other['id']}", json={"trip_id": 99})
    assert moved.status_code == 422


def test_old_database_entries_move_into_one_trip():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Trip.__table__.create(engine)
    # The item table as it was before trips: today's table without trip_id.
    create_item = str(CreateTable(Item.__table__).compile(engine))
    old_item = create_item.replace("\ttrip_id INTEGER, \n", "").replace(
        ", \n\tFOREIGN KEY(trip_id) REFERENCES trip (id)", "")
    assert "trip_id" not in old_item
    with Session(engine) as session:
        session.exec(text(old_item))
        session.exec(text(
            "INSERT INTO item (type, city, start_datetime, end_datetime, currency) VALUES "
            "('hotel', 'ShangHai', '2026-12-18 15:00:00', '2026-12-20 11:00:00', 'CHF'), "
            "('flight', NULL, '2026-12-17 13:00:00', '2026-12-18 07:00:00', 'CHF')"))
        session.commit()

    migrate(engine)
    migrate(engine)  # running it again changes nothing

    with Session(engine) as session:
        trips = session.exec(select(Trip)).all()
        assert [t.name for t in trips] == ["Shanghai trip"]
        assert {i.trip_id for i in session.exec(select(Item)).all()} == {trips[0].id}


def test_plan_for_a_trip_mentions_other_trips():
    other = TripRead(id=2, name="Japan", created_at="2026-11-01T10:00",
                     start=date(2027, 3, 1), end=date(2027, 3, 5))
    past = TripRead(id=3, name="Lisbon", created_at="2026-01-01T10:00",
                    start=date(2026, 2, 1), end=date(2026, 2, 5))
    text_ = planner.build_input(PlanRequest(prompt="A week in Korea", trip_id=1), [], date(2026, 11, 27),
                                [other, past])
    assert "This trip has no entries yet." in text_
    assert "- Japan: 2027-03-01 to 2027-03-05" in text_
    assert "Lisbon" not in text_

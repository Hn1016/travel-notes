from datetime import date, timedelta

from sqlmodel import select

from app.models import Item
from app.services import fx
from tests.conftest import add, hotel


def test_foreign_amount_is_converted_and_original_kept(client, fake_rates):
    stay = hotel(client, "Shanghai", "2026-01-10", "2026-01-12", amount="1000", currency="CNY")
    assert (stay["amount"], stay["currency"]) == (1000, "CNY")
    assert (stay["home_amount"], stay["home_currency"], stay["exchange_rate"]) == (125, "CHF", 0.125)
    assert stay["rate_date"] == "2026-01-10"

    home = hotel(client, "Zurich", "2026-01-12", "2026-01-13", amount="80")
    assert (home["home_amount"], home["exchange_rate"], home["rate_date"]) == (80, 1, None)

    summary = client.get("/api/summary").json()
    assert summary["totals"] == {"CHF": 205.0}
    assert summary["original_totals"] == {"CHF": 80.0, "CNY": 1000.0}
    assert summary["journey"][0]["totals"] == {"CHF": 125.0}

    # Changing the amount converts again; the rate for that day comes from the cache.
    updated = client.put(f"/api/items/{stay['id']}", json={"amount": 2000}).json()
    assert updated["home_amount"] == 250
    assert fake_rates == [("CNY", date(2026, 1, 10))]


def test_future_entries_use_todays_rate(client, fake_rates):
    future = (date.today() + timedelta(days=40)).isoformat()
    add(client, type="other", title="Visa", start_datetime=f"{future}T12:00", amount="100", currency="EUR")
    assert fake_rates == [("EUR", date.today())]


def test_currency_without_rate_stays_in_its_own_currency(client, fake_rates):
    stay = hotel(client, "Hanoi", "2026-01-10", "2026-01-12", amount="1500000", currency="VND")
    assert stay["home_amount"] is None
    hotel(client, "Zurich", "2026-01-12", "2026-01-13", amount="80")
    summary = client.get("/api/summary").json()
    assert summary["totals"] == {"CHF": 80.0, "VND": 1500000.0}
    assert summary["unconverted"] == [stay["id"]]


def test_offline_save_is_converted_later(client, session, monkeypatch):
    stay = hotel(client, "Shanghai", "2026-01-10", "2026-01-12", amount="1000", currency="CNY")
    assert stay["home_amount"] is None  # rates unreachable (default in tests)

    monkeypatch.setattr(fx, "fetch_rate", lambda base, quote, day: (0.125, day))
    assert fx.refresh_conversions(session) == 1
    assert session.exec(select(Item)).one().home_amount == 125
    assert fx.refresh_conversions(session) == 0


def test_convert_preview(client, fake_rates):
    response = client.get("/api/convert?amount=100&currency=cny&day=2026-01-10").json()
    assert response == {"amount": 12.5, "currency": "CHF", "rate": 0.125, "rate_date": "2026-01-10"}
    assert client.get("/api/convert?amount=100&currency=VND").status_code == 404

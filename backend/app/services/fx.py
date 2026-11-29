"""Exchange rates from Frankfurter (European Central Bank reference rates, free, no key).

Each entry is converted at the rate of its date; entries in the future use the latest
rate and are updated as their date comes closer. Rates are cached in the database.
"""

from datetime import date, datetime
from decimal import Decimal

import httpx
from sqlmodel import Session, select

from app import config
from app.models import Item, RateCache

RATES_URL = "https://api.frankfurter.dev/v1/{day}"
USER_AGENT = "TravelNotes/0.1 (personal travel notebook)"


class RatesUnavailable(Exception):
    """The rate service could not be reached; try again later."""


def fetch_rate(base: str, quote: str, day: date) -> tuple[float, date] | None:
    """Rate of 1 `base` in `quote` on `day` (or the business day before), None if unknown."""
    try:
        response = httpx.get(
            RATES_URL.format(day=day.isoformat()),
            params={"base": base, "symbols": quote},
            headers={"User-Agent": USER_AGENT},
            timeout=8,
        )
    except httpx.HTTPError as exc:
        raise RatesUnavailable(str(exc)) from exc
    if response.status_code == 404:  # currency not covered by the ECB
        return None
    if response.status_code != 200:
        raise RatesUnavailable(f"rate service answered {response.status_code}")
    body = response.json()
    rate = body.get("rates", {}).get(quote)
    return (float(rate), date.fromisoformat(body["date"])) if rate else None


def get_rate(session: Session, base: str, quote: str, day: date) -> tuple[float, date] | None:
    day = min(day, date.today())  # no rates for future days yet
    key = f"{base}>{quote}|{day.isoformat()}"
    cached = session.get(RateCache, key)
    if cached is not None:
        return (cached.rate, cached.rate_date) if cached.rate is not None else None
    result = fetch_rate(base, quote, day)
    rate, rate_date = result or (None, None)
    session.add(RateCache(key=key, rate=rate, rate_date=rate_date, created_at=datetime.now()))
    return result


def convert(session: Session, amount: Decimal, currency: str, day: date) -> tuple[Decimal, float, date | None] | None:
    """Amount in the home currency, with the rate used; None if there is no rate."""
    home = config.DEFAULT_CURRENCY
    if currency == home:
        return amount, 1.0, None
    result = get_rate(session, currency, home, day)
    if result is None:
        return None
    rate, rate_date = result
    return round(Decimal(str(amount)) * Decimal(str(rate)), 2), rate, rate_date


def convert_item(session: Session, item: Item) -> None:
    """Fill in the home-currency amount. Offline: leave it empty, retried on next start."""
    item.home_amount = item.exchange_rate = item.rate_date = item.home_currency = None
    if item.amount is None or not item.currency:
        return
    try:
        result = convert(session, item.amount, item.currency, item.start_datetime.date())
    except RatesUnavailable:
        return
    item.home_currency = config.DEFAULT_CURRENCY
    if result is not None:
        item.home_amount, item.exchange_rate, item.rate_date = result


def needs_conversion(item: Item, today: date) -> bool:
    if item.amount is None:
        return item.home_amount is not None
    if item.home_currency != config.DEFAULT_CURRENCY or item.home_amount is None:
        return True
    if item.rate_date is None:  # already in the home currency
        return False
    # Rates skip weekends and holidays, so a few days older is normal. More means the
    # entry was in the future when converted and a rate closer to its date is out now.
    return (min(item.start_datetime.date(), today) - item.rate_date).days > 4


def refresh_conversions(session: Session) -> int:
    """Convert entries saved offline or before conversion existed, and update future ones."""
    today = date.today()
    changed = 0
    for item in session.exec(select(Item)).all():
        if not needs_conversion(item, today):
            continue
        convert_item(session, item)
        if item.home_currency is None and item.amount is not None:
            break  # rate service unreachable: stop, try again next start
        session.add(item)
        changed += 1
    session.commit()
    return changed

from datetime import date
from decimal import Decimal

from fastapi import APIRouter, HTTPException, Query

from app import config
from app.db import SessionDep
from app.models import ConversionResult
from app.services import fx

router = APIRouter(prefix="/api", tags=["rates"])


@router.get("/convert", response_model=ConversionResult)
def convert(
    session: SessionDep,
    amount: Decimal = Query(ge=0, max_digits=12, decimal_places=2),
    currency: str = Query(pattern=r"^[A-Za-z]{3}$"),
    day: date | None = None,
):
    """Preview for the entry form: the amount in the home currency on that day."""
    try:
        result = fx.convert(session, amount, currency.upper(), day or date.today())
    except fx.RatesUnavailable as exc:
        raise HTTPException(status_code=503, detail="Exchange rates are not reachable right now") from exc
    session.commit()  # keep the cached rate
    if result is None:
        raise HTTPException(status_code=404, detail=f"No exchange rate for {currency.upper()}")
    home_amount, rate, rate_date = result
    return ConversionResult(amount=float(home_amount), currency=config.DEFAULT_CURRENCY, rate=rate,
                            rate_date=rate_date or day or date.today())

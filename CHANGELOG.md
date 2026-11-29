# Changelog

Notable changes to Travel Notes, newest first. Dates are when the change was made.

## 29 Nov 2026: Place a hotel on the map by hand

- When a hotel cannot be found, "📍 Place on the map" (next to the hotel name, and in the
  "Not found" message of the hotel search) opens a map in the form. The pin starts at the centre
  of the city; drag it to the right spot or click the map. Works for other costs too.
- Entries listed under "📍 Not on the map" open straight on this map, and a selected stay or cost
  has a "📍 Move" button to correct its position.
- The map under "More details" also accepts a click to set the position.

## 29 Nov 2026: Currency conversion to CHF

- Costs in another currency are converted to CHF (the `DEFAULT_CURRENCY`) when an entry is saved.
  The original amount is kept and shown in brackets: "CHF 232.34 (CNY 1,850.00)".
- Rates are the European Central Bank reference rates from Frankfurter (free, no key), cached in
  the database. Past entries use the rate of their date; future entries use the latest rate and
  are updated on startup as their date comes closer.
- All totals (stats, stops, cities, costs, all trips) are in CHF. The Costs tab has a new
  "Paid in" section with the amounts per original currency.
- The entry form shows a live preview under the cost: "≈ CHF 232.34 at 0.12559 (27 Nov 2026)".
- Currencies the ECB does not cover (e.g. VND) stay in their own currency in totals.
- Entries saved while offline are converted the next time the app starts.
- New: `GET /api/convert`. New columns on `item`: `home_amount`, `home_currency`,
  `exchange_rate`, `rate_date` (added to existing databases automatically).

## 27 Nov 2026: Multiple trips

- Entries now belong to trips. The header switches between the open trip and "All trips".
- "💾 Save trip" names a trip and marks it saved; "➕ New trip" can save the current one first,
  then opens an empty trip. Click the trip name to rename it or move it back to planning.
- "All trips" groups trips into on the road now, in planning, upcoming and past, with dates,
  city route, nights, flights and costs. Deleting a trip deletes its entries.
- Calendar, stops, cities, costs and map show only the open trip.
- Gemini plans within the open trip and is told the dates of other trips to avoid them.
- Existing entries were moved into one trip ("Shanghai trip") by an automatic migration.
- New: `/api/trips` endpoints, `trip_id` on entries, `?trip_id=` on items and summary.

## 12 Nov 2026: Plan with Gemini

- "✨ Plan with Gemini" panel: describe a trip, get suggested stays, flights and other costs as
  faded drafts in the calendar. Add, edit or discard each one; nothing is saved until added.
- Falls back to `gemini-3.5-flash-lite` when the main model is busy.

## 25 Oct 2026: First version

- Calendar notebook: click check-in and check-out to note a stay; flights ✈️ and other costs 📌.
- Hotel search by name (🔎) via Google Places, falling back to OpenStreetMap without a key.
- Flight lookup by number via AeroDataBox (optional key).
- Stops list with merged stays per city, gaps and overnight flights; cities, costs per month and
  type; map of all stops with flights dashed.
- Offline airport search (OurAirports), city geocoding via Nominatim (cached).
- FastAPI + SQLite backend, React + Vite frontend.

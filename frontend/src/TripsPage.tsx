import { formatTotals, pluralize } from './lib/format'
import { PHASES, phaseBadge, phaseMeta, tripDates, tripPhase } from './lib/trips'
import type { Totals, Trip } from './types'

interface Props {
  trips: Trip[]
  currentId: number | null
  onOpen: (trip: Trip) => void
  onNew: () => void
  onDelete: (trip: Trip) => void
}

function addTotals(trips: Trip[]): Totals {
  const sums: Totals = {}
  for (const trip of trips) {
    for (const [currency, amount] of Object.entries(trip.totals)) sums[currency] = (sums[currency] ?? 0) + amount
  }
  return Object.fromEntries(Object.entries(sums).sort().map(([c, a]) => [c, Math.round(a * 100) / 100]))
}

function TripCard({ trip, current, onOpen, onDelete }: {
  trip: Trip
  current: boolean
  onOpen: () => void
  onDelete: () => void
}) {
  const phase = tripPhase(trip)
  const facts = [
    trip.nights ? pluralize(trip.nights, 'night') : null,
    trip.flights ? pluralize(trip.flights, 'flight') : null,
    Object.keys(trip.totals).length ? formatTotals(trip.totals) : null,
  ].filter(Boolean)

  return (
    <li className={`card flex flex-col gap-2 p-4 ${current ? 'ring-2 ring-slate-900' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <button type="button" onClick={onOpen} className="min-w-0 text-left">
          <h3 className="truncate font-semibold hover:underline">{trip.name}</h3>
          <p className="text-sm text-slate-500">{tripDates(trip)}</p>
        </button>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${phaseMeta(phase).badge}`}>
          {phaseBadge(phase)}
        </span>
      </div>
      {trip.cities.length > 0 && (
        <p className="text-sm">{trip.cities.join(' → ')}</p>
      )}
      {facts.length > 0 && <p className="text-sm text-slate-600 tabular-nums">{facts.join(' · ')}</p>}
      <div className="mt-auto flex items-center gap-2 pt-1">
        <button type="button" className={`btn ${current ? '' : 'btn-primary'}`} onClick={onOpen}>
          {current ? 'Open (current)' : 'Open'}
        </button>
        <button type="button" className="btn-link ml-auto text-xs hover:text-red-700" onClick={onDelete}>Delete</button>
      </div>
    </li>
  )
}

export default function TripsPage({ trips, currentId, onOpen, onNew, onDelete }: Props) {
  const nights = trips.reduce((n, t) => n + t.nights, 0)
  const groups = PHASES.map((phase) => ({
    ...phase,
    // The list comes newest first; upcoming trips read better soonest first.
    trips: trips.filter((t) => tripPhase(t) === phase.id)[phase.id === 'upcoming' ? 'reverse' : 'slice'](),
  })).filter((g) => g.trips.length > 0)

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">All trips</h1>
          <p className="text-sm text-slate-500">
            {pluralize(trips.length, 'trip')} · {pluralize(nights, 'night')} · {formatTotals(addTotals(trips))}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onNew}>➕ New trip</button>
      </div>

      <div className="space-y-8">
        {groups.map((group) => (
          <section key={group.id}>
            <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">
              {group.label} <span className="font-normal">({group.trips.length})</span>
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.trips.map((trip) => (
                <TripCard key={trip.id} trip={trip} current={trip.id === currentId}
                  onOpen={() => onOpen(trip)} onDelete={() => onDelete(trip)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

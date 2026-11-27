import type { Trip } from '../types'
import { formatDate, formatDateRange, todayKey } from './format'

export const NEW_TRIP_NAME = 'New trip'

export type TripPhase = 'planning' | 'ongoing' | 'upcoming' | 'past'

/** Planning trips stay "in planning"; saved ones are sorted by their dates. */
export function tripPhase(trip: Trip, today = todayKey()): TripPhase {
  if (trip.status === 'planning') return 'planning'
  if (trip.end && trip.end < today) return 'past'
  if (trip.start && trip.start <= today) return 'ongoing'
  return 'upcoming'
}

export const PHASES: { id: TripPhase; label: string; badge: string }[] = [
  { id: 'ongoing', label: 'On the road now', badge: 'bg-emerald-100 text-emerald-800' },
  { id: 'planning', label: 'In planning', badge: 'bg-violet-100 text-violet-800' },
  { id: 'upcoming', label: 'Upcoming', badge: 'bg-sky-100 text-sky-800' },
  { id: 'past', label: 'Past trips', badge: 'bg-slate-100 text-slate-600' },
]

export const phaseMeta = (phase: TripPhase) => PHASES.find((p) => p.id === phase)!

const BADGE_TEXT: Record<TripPhase, string> = {
  planning: 'Planning',
  ongoing: 'Now',
  upcoming: 'Upcoming',
  past: 'Past',
}
export const phaseBadge = (phase: TripPhase) => BADGE_TEXT[phase]

/** "17 Dec 2026 – 17 Jan 2027", or a note when the trip is still empty. */
export function tripDates(trip: Trip): string {
  if (!trip.start) return 'No entries yet'
  if (!trip.end || trip.end === trip.start) return formatDate(trip.start)
  return formatDateRange(trip.start, trip.end)
}

/** A name from the trip's cities and month, e.g. "Shanghai – Beijing, Dec 2026". */
export function suggestedName(trip: Trip): string {
  if (!trip.start) return trip.name
  const month = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' })
    .format(new Date(`${trip.start}T12:00`))
  const cities = trip.cities.slice(0, 3).join(' – ')
  return cities ? `${cities}, ${month}` : `Trip ${month}`
}

/** Prefill for the name field: keep a name the user chose, otherwise suggest one. */
export function nameToEdit(trip: Trip): string {
  const untitled = trip.name === NEW_TRIP_NAME || /^.+ trip$/.test(trip.name) || trip.name === 'My trip'
  return untitled ? suggestedName(trip) : trip.name
}

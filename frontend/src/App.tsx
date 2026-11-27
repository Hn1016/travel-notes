import { useCallback, useEffect, useState } from 'react'
import { api } from './api/client'
import JournalPage from './JournalPage'
import TripDialog from './components/TripDialog'
import TripsPage from './TripsPage'
import { NEW_TRIP_NAME } from './lib/trips'
import type { Trip } from './types'

type View = 'trip' | 'trips'
const CURRENT_TRIP_KEY = 'travel-notes:current-trip'

function storedTripId(): number | null {
  try {
    return Number(localStorage.getItem(CURRENT_TRIP_KEY)) || null
  } catch {
    return null
  }
}

function storeTripId(id: number) {
  try {
    localStorage.setItem(CURRENT_TRIP_KEY, String(id))
  } catch {
    // Private mode: the app just opens the newest trip next time.
  }
}

export default function App() {
  const [trips, setTrips] = useState<Trip[] | null>(null)
  const [currentId, setCurrentId] = useState<number | null>(storedTripId)
  const [view, setView] = useState<View>('trip')
  const [dialog, setDialog] = useState<'save' | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadTrips = useCallback(async () => {
    try {
      let list = await api.listTrips()
      if (list.length === 0) list = [await api.createTrip({ name: NEW_TRIP_NAME })]
      setTrips(list)
      setError(null)
      // Keep the open trip; otherwise prefer one still in planning, else the newest.
      setCurrentId((id) => (list.some((t) => t.id === id) ? id
        : (list.find((t) => t.status === 'planning') ?? list[0]).id))
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])

  useEffect(() => {
    loadTrips()
  }, [loadTrips])

  useEffect(() => {
    if (currentId) storeTripId(currentId)
  }, [currentId])

  const current = trips?.find((t) => t.id === currentId) ?? null

  function open(trip: Trip) {
    setCurrentId(trip.id)
    setView('trip')
    window.scrollTo(0, 0)
  }

  async function remove(trip: Trip) {
    const what = trip.entries ? ` and its ${trip.entries === 1 ? 'entry' : `${trip.entries} entries`}` : ''
    if (!confirm(`Delete "${trip.name}"${what}? This cannot be undone.`)) return
    try {
      await api.deleteTrip(trip.id)
      await loadTrips()
    } catch (e) {
      alert((e as Error).message)
    }
  }

  const navButton = (target: View, label: string) => (
    <button type="button" onClick={() => setView(target)}
      className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
        view === target ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
      }`}>
      {label}
    </button>
  )

  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <span className="font-semibold tracking-tight">🧭 Travel Notes</span>
          <nav className="flex gap-1">
            {navButton('trip', current ? `Trip: ${current.name}` : 'Trip')}
            {navButton('trips', `All trips${trips ? ` (${trips.length})` : ''}`)}
          </nav>
        </div>
      </header>
      <main>
        {error && (
          <p className="mx-auto max-w-7xl px-4 pt-6 text-sm text-red-600">
            Could not load your trips: {error}. Is the backend running?
          </p>
        )}
        {view === 'trips' && trips && (
          <TripsPage trips={trips} currentId={currentId} onOpen={open} onNew={() => setDialog('new')} onDelete={remove} />
        )}
        {view === 'trip' && current && (
          // A new key per trip resets the calendar, selection and Gemini drafts.
          <JournalPage key={current.id} trip={current} onTripChanged={loadTrips}
            onSaveTrip={() => setDialog('save')} onNewTrip={() => setDialog('new')} />
        )}
      </main>

      {dialog && current && (
        <TripDialog
          mode={dialog}
          trip={current}
          onSaved={() => {
            loadTrips()
            if (dialog === 'save') setDialog(null)
          }}
          onCreated={async (trip) => {
            setDialog(null)
            await loadTrips()
            open(trip)
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  )
}

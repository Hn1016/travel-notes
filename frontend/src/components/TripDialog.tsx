import { useState, type FormEvent } from 'react'
import { api } from '../api/client'
import { pluralize } from '../lib/format'
import { NEW_TRIP_NAME, nameToEdit, tripDates } from '../lib/trips'
import type { Trip } from '../types'
import Modal from './Modal'

interface Props {
  /** "save": name and save the current trip. "new": optionally save it, then start another. */
  mode: 'save' | 'new'
  trip: Trip
  onSaved: (trip: Trip) => void
  onCreated: (trip: Trip) => void
  onClose: () => void
}

export default function TripDialog({ mode, trip, onSaved, onCreated, onClose }: Props) {
  const [name, setName] = useState(nameToEdit(trip))
  const [newName, setNewName] = useState('')
  // Starting a new trip saves the current one unless it is empty.
  const [saveCurrent, setSaveCurrent] = useState(trip.status === 'planning' && trip.entries > 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  const save = (status: Trip['status']) => run(async () => {
    if (!name.trim()) throw new Error('Give the trip a name.')
    onSaved(await api.updateTrip(trip.id, { name: name.trim(), status }))
  })

  function startNew(e: FormEvent) {
    e.preventDefault()
    run(async () => {
      if (saveCurrent) {
        if (!name.trim()) throw new Error('Give the current trip a name.')
        onSaved(await api.updateTrip(trip.id, { name: name.trim(), status: 'saved' }))
      }
      onCreated(await api.createTrip({ name: newName.trim() || NEW_TRIP_NAME }))
    })
  }

  const summary = `${tripDates(trip)}${trip.entries ? ` · ${pluralize(trip.entries, 'entry', 'entries')}` : ''}`

  if (mode === 'save') {
    return (
      <Modal title={trip.status === 'saved' ? 'Trip details' : 'Save this trip'} onClose={onClose}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save('saved') }}>
          <div>
            <label className="label" htmlFor="trip-name">Name</label>
            <input id="trip-name" className="input" value={name} autoFocus maxLength={100}
              onChange={(e) => setName(e.target.value)} />
            <p className="mt-1 text-xs text-slate-500">{summary}</p>
          </div>
          <p className="text-sm text-slate-600">
            Saved trips move out of "In planning" on the trips page. You can still open and change them.
          </p>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            {trip.status === 'saved' && (
              <button type="button" className="btn mr-auto" disabled={busy} onClick={() => save('planning')}>
                Back to planning
              </button>
            )}
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {trip.status === 'saved' ? 'Save' : '💾 Save trip'}
            </button>
          </div>
        </form>
      </Modal>
    )
  }

  return (
    <Modal title="Start a new trip" onClose={onClose}>
      <form className="space-y-4" onSubmit={startNew}>
        {trip.status === 'planning' && (
          <div className="space-y-2 rounded-lg border border-slate-200 p-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={saveCurrent} onChange={(e) => setSaveCurrent(e.target.checked)} />
              Save the current trip first
            </label>
            {saveCurrent ? (
              <>
                <input className="input" aria-label="Name of the current trip" value={name} maxLength={100}
                  onChange={(e) => setName(e.target.value)} />
                <p className="text-xs text-slate-500">{summary}</p>
              </>
            ) : (
              <p className="text-xs text-slate-500">
                "{trip.name}" stays in planning. You can open it again from All trips.
              </p>
            )}
          </div>
        )}
        <div>
          <label className="label" htmlFor="new-trip-name">Name of the new trip</label>
          <input id="new-trip-name" className="input" value={newName} autoFocus={trip.status !== 'planning'}
            maxLength={100} placeholder="e.g. Japan in spring" onChange={(e) => setNewName(e.target.value)} />
          <p className="mt-1 text-xs text-slate-500">Optional. You can name it later.</p>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>➕ Start new trip</button>
        </div>
      </form>
    </Modal>
  )
}

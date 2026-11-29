import type {
  Airport,
  ConversionResult,
  Features,
  FlightInfo,
  GeocodeResult,
  HotelSearchResult,
  Item,
  ItemInput,
  PlanResponse,
  PlanSuggestion,
  Summary,
  Trip,
  TripInput,
} from '../types'

interface ValidationError {
  loc: (string | number)[]
  msg: string
}

function describeError(detail: unknown): string | null {
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return (detail as ValidationError[])
      .map((e) => {
        const field = e.loc.filter((part) => part !== 'body').join('.')
        const message = e.msg.replace(/^Value error, /, '')
        return field ? `${field}: ${message}` : message
      })
      .join('; ')
  }
  return null
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`
    try {
      message = describeError((await response.json()).detail) ?? message
    } catch {
      // Body was not JSON; keep the status text.
    }
    throw new Error(message)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
})

let featuresRequest: Promise<Features> | undefined

export const api = {
  listTrips: () => request<Trip[]>('/trips'),
  getTrip: (id: number) => request<Trip>(`/trips/${id}`),
  createTrip: (input: TripInput & { name: string }) => request<Trip>('/trips', json('POST', input)),
  updateTrip: (id: number, input: TripInput) => request<Trip>(`/trips/${id}`, json('PUT', input)),
  deleteTrip: (id: number) => request<void>(`/trips/${id}`, { method: 'DELETE' }),

  listItems: (tripId: number) => request<Item[]>(`/items?trip_id=${tripId}`),
  createItem: (input: ItemInput) => request<Item>('/items', json('POST', input)),
  updateItem: (id: number, input: ItemInput) => request<Item>(`/items/${id}`, json('PUT', input)),
  deleteItem: (id: number) => request<void>(`/items/${id}`, { method: 'DELETE' }),
  getSummary: (tripId: number, year: number | null) =>
    request<Summary>(`/summary?trip_id=${tripId}${year ? `&year=${year}` : ''}`),

  plan: (tripId: number, prompt: string, currency: string, previous: PlanSuggestion[]) =>
    request<PlanResponse>('/plan', json('POST', { trip_id: tripId, prompt, currency, previous })),

  convert: (amount: number, currency: string, day: string) =>
    request<ConversionResult>(`/convert?amount=${amount}&currency=${encodeURIComponent(currency)}&day=${day}`),
  geocode: (q: string) => request<GeocodeResult[]>(`/geocode?q=${encodeURIComponent(q)}`),
  hotels: (q: string) => request<HotelSearchResult>(`/hotels?q=${encodeURIComponent(q)}`),
  airports: (q: string) => request<Airport[]>(`/airports?q=${encodeURIComponent(q)}`),
  lookupFlight: (number: string, day: string) =>
    request<FlightInfo[]>(`/flights/lookup?number=${encodeURIComponent(number)}&day=${day}`),
  features: () => (featuresRequest ??= request<Features>('/features')),
}

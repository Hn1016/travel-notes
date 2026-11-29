export type ItemType = 'hotel' | 'flight' | 'other'

/** Amount per currency code, e.g. { CHF: 120, EUR: 45.5 }. */
export type Totals = Record<string, number>

export type TripStatus = 'planning' | 'saved'

export interface Trip {
  id: number
  name: string
  status: TripStatus
  notes: string | null
  created_at: string
  // Worked out from the trip's entries; null while it has none.
  start: string | null
  end: string | null
  nights: number
  cities: string[]
  flights: number
  entries: number
  totals: Totals
}

export interface TripInput {
  name?: string
  status?: TripStatus
  notes?: string | null
}

export interface ItemInput {
  type: ItemType
  trip_id?: number | null
  title: string | null
  city: string | null
  start_datetime: string // local time, YYYY-MM-DDTHH:MM[:SS]
  end_datetime: string | null
  address: string | null
  lat: number | null
  lng: number | null
  origin: string | null
  origin_lat: number | null
  origin_lng: number | null
  destination: string | null
  destination_lat: number | null
  destination_lng: number | null
  flight_number: string | null
  amount: number | null
  currency: string | null
  booking_ref: string | null
  url: string | null
  notes: string | null
}

export interface Item extends ItemInput {
  id: number
  currency: string
  // Set by the server: the amount in the home currency (CHF) and the rate used.
  home_amount: number | null
  home_currency: string | null
  exchange_rate: number | null
  rate_date: string | null
}

export interface ConversionResult {
  amount: number
  currency: string
  rate: number
  rate_date: string
}

export interface Stop {
  item_id: number
  item_type: ItemType
  role: 'location' | 'origin' | 'destination'
  name: string
  lat: number
  lng: number
  at: string
  via: 'start' | 'ground' | 'flight'
}

export interface JourneySegment {
  kind: 'stay' | 'flight' | 'other' | 'gap'
  start: string
  end: string | null
  nights: number
  city: string | null
  item_ids: number[]
  totals: Totals
  overlap: boolean
}

export interface CityTotal {
  city: string
  nights: number
  visits: number
  totals: Totals
}

export interface MonthTotal {
  month: string // YYYY-MM
  totals: Totals
}

export interface Summary {
  year: number | null
  years: number[]
  nights: number
  flights: number
  totals: Totals
  by_type: Record<ItemType, Totals>
  by_city: CityTotal[]
  by_month: MonthTotal[]
  journey: JourneySegment[]
  stops: Stop[]
  items_without_location: number[]
  original_totals: Totals
  unconverted: number[]
}

export interface GeocodeResult {
  name: string
  display_name: string
  lat: number
  lng: number
  city: string | null
  country: string | null
  kind: string | null // e.g. "hotel", "guest_house", "city"
}

export interface Airport {
  iata: string
  icao: string
  name: string
  city: string
  country: string
  lat: number
  lng: number
  size: string
}

export interface FlightEndpoint {
  iata: string | null
  name: string
  city: string | null
  lat: number | null
  lng: number | null
  local_time: string | null
}

export interface FlightInfo {
  flight_number: string
  airline: string | null
  departure: FlightEndpoint
  arrival: FlightEndpoint
}

export interface PlanSuggestion {
  type: ItemType
  start_date: string
  end_date?: string | null
  city?: string | null
  title?: string | null
  origin_iata?: string | null
  destination_iata?: string | null
  estimated_cost?: number | null
  currency?: string | null
  reason?: string | null
}

export interface PlanDraft {
  reason: string | null
  entry: ItemInput
}

export interface PlanResponse {
  summary: string
  drafts: PlanDraft[]
  skipped: number
  model: string
}

export interface Features {
  plan: boolean
  flight_lookup: boolean
  hotel_search: 'google' | 'osm'
  default_currency: string
}

export interface HotelSearchResult {
  source: 'google' | 'osm'
  results: GeocodeResult[]
}

/** The selected item, and where it was picked, so the other views can follow. */
export interface Selection {
  id: number
  source: 'map' | 'list' | 'calendar'
}

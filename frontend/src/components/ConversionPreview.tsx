import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { formatDate, formatMoney } from '../lib/format'
import type { ConversionResult } from '../types'

interface Props {
  amount: number | null
  currency: string
  home: string
  day: string // YYYY-MM-DD, the rate of that day (or today's for future days)
}

/** "≈ CHF 301.40 at 0.12559 (27 Nov 2026)" under the cost field for foreign currencies. */
export default function ConversionPreview({ amount, currency, home, day }: Props) {
  const [result, setResult] = useState<ConversionResult | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const active = amount != null && amount > 0 && /^[A-Z]{3}$/.test(currency) && currency !== home && /^\d{4}-\d\d-\d\d$/.test(day)

  useEffect(() => {
    if (!active) return
    let cancelled = false
    // Wait for typing to pause before asking for a rate.
    const timer = setTimeout(() => {
      api.convert(amount!, currency, day)
        .then((r) => { if (!cancelled) { setResult(r); setMessage(null) } })
        .catch((e: Error) => { if (!cancelled) { setResult(null); setMessage(e.message) } })
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [active, amount, currency, day])

  if (!active) return null
  if (message) return <p className="mt-1 text-xs text-amber-700">{message}. It will be counted in {currency}.</p>
  if (!result) return <p className="mt-1 text-xs text-slate-400">Converting to {home}…</p>
  return (
    <p className="mt-1 text-xs text-slate-500">
      ≈ <span className="font-medium text-slate-700">{formatMoney(result.amount, result.currency)}</span>
      {' '}at {result.rate} ({formatDate(result.rate_date)}, ECB rate)
    </p>
  )
}

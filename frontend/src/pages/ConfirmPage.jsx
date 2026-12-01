import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api/client.js'
import { formatDate } from '../lib/dates.js'
import '../components/Reservations.css'

// Nuoroda iš el. laiško: /patvirtinti?zetonas=<64 simboliai>. Prisijungti nereikia.
export default function ConfirmPage() {
  const [params] = useSearchParams()
  const token = params.get('zetonas') ?? ''
  // result: null = dar tikrinama; { ok, ... } = atsakymas
  const [result, setResult] = useState(token ? null : { ok: false, message: 'Trūksta patvirtinimo kodo. Atidarykite nuorodą iš laiško.' })

  useEffect(() => {
    if (!token) return undefined
    let cancelled = false
    api
      .post('reservations/confirm', { zetonas: token })
      .then((data) => {
        if (!cancelled) setResult({ ok: true, ...data })
      })
      .catch((err) => {
        if (!cancelled) setResult({ ok: false, message: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [token])

  if (!result) return <p className="rv-lead" style={{ textAlign: 'center', padding: 40 }}>Tikrinama…</p>

  if (!result.ok) {
    return (
      <div className="rv-confirm-card rv-bad">
        <h1>Nepavyko patvirtinti</h1>
        <p>{result.message}</p>
        <Link to="/kalendorius" className="btn btn-green">
          Į kalendorių
        </Link>
      </div>
    )
  }

  return (
    <div className="rv-confirm-card rv-ok">
      <h1>{result.jau_patvirtinta ? 'Rezervacija jau patvirtinta' : 'Rezervacija patvirtinta!'}</h1>
      <p>
        <strong>{result.kambarys}</strong>
        <br />
        {formatDate(result.data)}, {result.nuo}–{result.iki}
      </p>
      <Link to="/mano-rezervacijos" className="btn btn-green">
        Mano rezervacijos
      </Link>
    </div>
  )
}

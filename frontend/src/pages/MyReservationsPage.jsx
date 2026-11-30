import { useMemo, useState } from 'react'
import { useApiGet } from '../hooks/useApiGet.js'
import './MyReservationsPage.css'

const STATUS_LABELS = {
  nepatvirtinta: 'Laukia patvirtinimo',
  rezervuota: 'Patvirtinta',
  patvirtinta: 'Patvirtinta',
  atsaukta: 'Atšaukta',
  'atšaukta': 'Atšaukta',
  pasibaigusi: 'Pasibaigusi',
  expired: 'Pasibaigusi',
}

function formatDate(value) {
  if (!value) return '—'
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
  return match ? `${match[3]}-${match[2]}-${match[1]}` : value
}

function formatTime(value) {
  return typeof value === 'string' ? value.slice(0, 5) : '—'
}

function statusClass(status) {
  const normalized = String(status || '').toLocaleLowerCase('lt')
  if (['rezervuota', 'patvirtinta'].includes(normalized)) return 'my-reservation-badge-ok'
  if (['atsaukta', 'atšaukta', 'pasibaigusi', 'expired'].includes(normalized)) return 'my-reservation-badge-off'
  return 'my-reservation-badge-pending'
}

export default function MyReservationsPage() {
  const { data, loading, error, reload } = useApiGet('reservations/mine')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('visi')

  const reservations = data?.rezervacijos || []
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('lt')
    return reservations.filter((item) => {
      const status = String(item.busena || '').toLocaleLowerCase('lt')
      const matchesStatus = statusFilter === 'visi' || status === statusFilter
      const searchable = [item.id, item.kambarys, item.kambario_nr, item.biblioteka, item.pastaba]
        .filter(Boolean).join(' ').toLocaleLowerCase('lt')
      return matchesStatus && (!query || searchable.includes(query))
    })
  }, [reservations, search, statusFilter])

  if (loading) return <section className="my-reservations"><h1>Mano rezervacijos</h1><p className="my-reservations-status">Kraunamos rezervacijos…</p></section>
  if (error) return (
    <section className="my-reservations">
      <h1>Mano rezervacijos</h1>
      <p className="my-reservations-status my-reservations-error">{error}</p>
      <button type="button" className="btn btn-green" onClick={reload}>Bandyti dar kartą</button>
    </section>
  )

  return (
    <section className="my-reservations">
      <div className="my-reservations-head">
        <div>
          <h1>Mano rezervacijos</h1>
          <p>Čia galite peržiūrėti visas savo buvusias ir būsimas rezervacijas.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={reload}>Atnaujinti</button>
      </div>

      <div className="my-reservations-filters">
        <input
          type="search"
          placeholder="Ieškoti pagal kambarį ar biblioteką"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Ieškoti savo rezervacijų"
        />
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filtruoti pagal būseną">
          <option value="visi">Visos būsenos</option>
          <option value="nepatvirtinta">Laukia patvirtinimo</option>
          <option value="rezervuota">Patvirtinta</option>
          <option value="atsaukta">Atšaukta</option>
        </select>
      </div>

      <div className="my-reservations-table-wrap">
        <table className="my-reservations-table">
          <thead><tr><th>Nr.</th><th>Kambarys</th><th>Biblioteka</th><th>Data</th><th>Laikas</th><th>Pastaba</th><th>Būsena</th><th>Sukurta</th></tr></thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.id}>
                <td>{item.id}</td>
                <td>{item.kambarys || '—'}{item.kambario_nr ? `, ${item.kambario_nr}` : ''}</td>
                <td>{item.biblioteka || '—'}</td>
                <td>{formatDate(item.data)}</td>
                <td>{formatTime(item.pradzios_laikas)}–{formatTime(item.pabaigos_laikas)}</td>
                <td className="my-reservations-note">{item.pastaba || '—'}</td>
                <td><span className={`my-reservation-badge ${statusClass(item.busena)}`}>{STATUS_LABELS[item.busena] || item.busena || '—'}</span></td>
                <td>{formatDate(item.sukurimo_data)}</td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan={8} className="my-reservations-status">{reservations.length === 0 ? 'Rezervacijų dar neturite.' : 'Pagal pasirinktus kriterijus rezervacijų nerasta.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="my-reservations-count">Rodoma {filtered.length} iš {reservations.length} rezervacijų.</p>
    </section>
  )
}

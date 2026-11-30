import { useMemo, useState } from 'react'
import { useApiGet } from '../../hooks/useApiGet.js'

const STATUS_LABELS = {
  nepatvirtinta: 'Laukia patvirtinimo',
  rezervuota: 'Patvirtinta',
  atsaukta: 'Atšaukta',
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
  if (status === 'rezervuota') return 'badge-ok'
  if (status === 'atsaukta' || status === 'pasibaigusi' || status === 'expired') return 'badge-off'
  return 'badge-pending'
}

export default function AdminReservationsPage() {
  const { data, loading, error, reload } = useApiGet('admin/reservations')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('visi')

  const reservations = data?.rezervacijos || []
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('lt')
    return reservations.filter((item) => {
      const matchesStatus = statusFilter === 'visi' || item.busena === statusFilter
      const searchable = [
        item.id,
        item.vardas,
        item.pavarde,
        item.el_pastas,
        item.kambarys,
        item.kambario_nr,
        item.biblioteka,
        item.pastaba,
      ].filter(Boolean).join(' ').toLocaleLowerCase('lt')
      return matchesStatus && (!query || searchable.includes(query))
    })
  }, [reservations, search, statusFilter])

  if (loading) return <p className="admin-status">Kraunamos rezervacijos…</p>
  if (error) {
    return (
      <section>
        <div className="admin-head"><h1>Rezervacijos</h1></div>
        <p className="admin-status">{error}</p>
        <button type="button" className="btn btn-green" onClick={reload}>Bandyti dar kartą</button>
      </section>
    )
  }

  return (
    <section>
      <div className="admin-head">
        <h1>Rezervacijos</h1>
        <button type="button" className="btn btn-outline" onClick={reload}>Atnaujinti</button>
      </div>

      <div className="admin-reservation-filters">
        <div className="admin-search">
          <input
            type="search"
            placeholder="Ieškoti pagal vartotoją, el. paštą ar kambarį"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Ieškoti rezervacijų"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filtruoti pagal būseną"
        >
          <option value="visi">Visos būsenos</option>
          <option value="nepatvirtinta">Laukia patvirtinimo</option>
          <option value="rezervuota">Patvirtinta</option>
          <option value="atsaukta">Atšaukta</option>
          <option value="pasibaigusi">Pasibaigusi</option>
          <option value="expired">Pasibaigusi (expired)</option>
        </select>
      </div>

      <div className="table-wrap">
        <table className="admin-table admin-reservations-table">
          <thead>
            <tr>
              <th>Nr.</th>
              <th>Vartotojas</th>
              <th>El. paštas</th>
              <th>Kambarys</th>
              <th>Biblioteka</th>
              <th>Data</th>
              <th>Laikas</th>
              <th>Pastaba</th>
              <th>Būsena</th>
              <th>Sukurta</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.id}>
                <td>{item.id}</td>
                <td>{[item.vardas, item.pavarde].filter(Boolean).join(' ') || '—'}</td>
                <td>{item.el_pastas || '—'}</td>
                <td>{item.kambarys || '—'}{item.kambario_nr ? `, ${item.kambario_nr}` : ''}</td>
                <td>{item.biblioteka || '—'}</td>
                <td>{formatDate(item.data)}</td>
                <td className="admin-reservation-time">{formatTime(item.pradzios_laikas)}–{formatTime(item.pabaigos_laikas)}</td>
                <td className="admin-reservation-note">{item.pastaba || '—'}</td>
                <td>
                  <span className={`badge ${statusClass(item.busena)}`}>
                    {STATUS_LABELS[item.busena] || item.busena || '—'}
                  </span>
                </td>
                <td>{formatDate(item.sukurimo_data)}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10} className="admin-status">
                  {reservations.length === 0 ? 'Rezervacijų dar nėra.' : 'Pagal pasirinktus kriterijus rezervacijų nerasta.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="admin-note">Rodoma {filtered.length} iš {reservations.length} rezervacijų.</p>
    </section>
  )
}

import { useMemo, useState } from 'react'
import { api } from '../../api/client.js'
import { AdminModal } from '../../components/admin/AdminModal.jsx'
import { useToast } from '../../components/toast/useToast.js'
import { useApiGet } from '../../hooks/useApiGet.js'
import './AdminReservations.css'

const STATUS_LABELS = {
  nepatvirtinta: 'Laukia patvirtinimo',
  rezervuota: 'Patvirtinta',
  ivykdyta: 'Įvykdyta',
  atsaukta: 'Atšaukta',
  pasibaigusi: 'Pasibaigusi',
  expired: 'Pasibaigusi',
}

function formatDate(value) {
  if (!value) return '—'
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
  return match ? `${match[1]}-${match[2]}-${match[3]}` : String(value).slice(0, 10)
}

function formatTime(value) {
  return typeof value === 'string' ? value.slice(0, 5) : '—'
}

function statusClass(status) {
  if (status === 'rezervuota') return 'badge-ok'
  if (status === 'atsaukta' || status === 'ivykdyta' || status === 'pasibaigusi' || status === 'expired') return 'badge-off'
  return 'badge-pending'
}

export default function AdminReservationsPage() {
  const { data, loading, error, reload } = useApiGet('admin/reservations')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('visi')
  const [target, setTarget] = useState(null) // rezervacija, kurią atšaukiame
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const toast = useToast()

  const EMPTY_RESERVATIONS = []
  const reservations = data?.reservations || EMPTY_RESERVATIONS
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

  function startCancel(item) {
    setTarget(item)
    setReason('')
    setFormError('')
  }

  async function submitCancel(event) {
    event.preventDefault()
    if (reason.trim().length < 3) {
      setFormError('Nurodykite atšaukimo priežastį (bent 3 simboliai).')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await api.post('admin/reservations/cancel', { reservation_id: target.id, priezastis: reason.trim() })
      toast.success('Rezervacija atšaukta.')
      setTarget(null)
      reload()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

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
          <option value="ivykdyta">Įvykdyta</option>
          <option value="atsaukta">Atšaukta</option>
        </select>
      </div>

      <div className="table-wrap">
        <table className="admin-table admin-reservations-table">
          <thead>
            <tr>
              <th>Vartotojas</th>
              <th>El. paštas</th>
              <th>Kambarys</th>
              <th>Biblioteka</th>
              <th>Data</th>
              <th>Laikas</th>
              <th>Pastaba</th>
              <th>Būsena</th>
              <th>Sukurta</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.id}>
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
                <td className="cell-actions">
                  {!['atsaukta', 'atšaukta', 'cancelled', 'canceled'].includes(String(item.busena || '').toLocaleLowerCase('lt')) && (
                    <button type="button" className="btn-link" onClick={() => startCancel(item)}>
                      Atšaukti
                    </button>
                  )}
                </td>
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

      {target && (
        <AdminModal title="Atšaukti rezervaciją" onClose={() => setTarget(null)}>
          <form onSubmit={submitCancel}>
            <p>
              {target.kambarys}, {target.kambario_nr} · {formatDate(target.data)} · {formatTime(target.pradzios_laikas)}–{formatTime(target.pabaigos_laikas)}
              <br />
              {[target.vardas, target.pavarde].filter(Boolean).join(' ')} ({target.el_pastas})
            </p>
            <div className="af-field">
              <label htmlFor="cancel-reason">Atšaukimo priežastis</label>
              <textarea id="cancel-reason" className="admin-reason" rows={3} maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} />
            </div>
            {formError && <p className="af-form-error">{formError}</p>}
            <div className="af-actions">
              <button type="button" className="btn btn-outline" onClick={() => setTarget(null)}>
                Uždaryti
              </button>
              <button type="submit" className="btn btn-orange" disabled={saving}>
                {saving ? 'Atšaukiama…' : 'Atšaukti rezervaciją'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}
    </section>
  )
}

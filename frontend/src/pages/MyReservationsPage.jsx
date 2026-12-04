
import { useMemo, useState } from 'react'
import { api } from '../api/client.js'
import { useToast } from '../components/toast/useToast.js'
import { useApiGet } from '../hooks/useApiGet.js'
import './MyReservationsPage.css'

const STATUS_LABELS = {
  nepatvirtinta: 'Laukia patvirtinimo',
  rezervuota: 'Patvirtinta',
  ivykdyta: 'Įvykdyta',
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

function canCancelReservation(item) {
  const status = String(item.busena || '').toLocaleLowerCase('lt')
  const allowedStatuses = ['nepatvirtinta', 'rezervuota', 'patvirtinta']

  if (!allowedStatuses.includes(status)) return false

  const endDate = new Date(
    `${item.data}T${formatTime(item.pabaigos_laikas)}:00`
  )

  return !Number.isNaN(endDate.getTime()) && endDate > new Date()
}

function statusClass(status) {
  const normalized = String(status || '').toLocaleLowerCase('lt')

  if (['rezervuota', 'patvirtinta'].includes(normalized)) {
    return 'my-reservation-badge-ok'
  }

  if (['atsaukta', 'atšaukta', 'pasibaigusi', 'expired', 'ivykdyta'].includes(normalized)) {
    return 'my-reservation-badge-off'
  }

  return 'my-reservation-badge-pending'
}

export default function MyReservationsPage() {
  const { data, loading, error, reload } = useApiGet('reservations/mine')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('visi')
  const [busyId, setBusyId] = useState(null)
  const [reservationToCancel, setReservationToCancel] = useState(null)
  const toast = useToast()

  const reservations = data?.rezervacijos || []
  const subscriptions = data?.prenumeratos || []

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('lt')

    return reservations.filter((item) => {
      const status = String(item.busena || '').toLocaleLowerCase('lt')
      const matchesStatus = statusFilter === 'visi' || status === statusFilter

      const searchable = [
        item.id,
        item.kambarys,
        item.kambario_nr,
        item.biblioteka,
        item.pastaba,
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('lt')

      return matchesStatus && (!query || searchable.includes(query))
    })
  }, [reservations, search, statusFilter])

  async function cancelReservation(item) {
    setBusyId(`r${item.id}`)

    try {
      await api.post('reservations/cancel', {
        reservation_id: item.id,
      })

      toast.success('Rezervacija atšaukta.')
      setReservationToCancel(null)
      reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function removeSubscription(item) {
    setBusyId(`p${item.id}`)

    try {
      await api.post('reservations/unsubscribe', {
        id: item.id,
      })

      toast.success('Pranešimas atšauktas.')
      reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return (
      <section className="my-reservations">
        <h1>Mano rezervacijos</h1>
        <p className="my-reservations-status">
          Kraunamos rezervacijos…
        </p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="my-reservations">
        <h1>Mano rezervacijos</h1>

        <p className="my-reservations-status my-reservations-error">
          {error}
        </p>

        <button
          type="button"
          className="btn btn-green"
          onClick={reload}
        >
          Bandyti dar kartą
        </button>
      </section>
    )
  }

  return (
    <section className="my-reservations">
      <div className="my-reservations-head">
        <div>
          <h1>Mano rezervacijos</h1>
          <p>
            Čia galite peržiūrėti visas savo buvusias ir būsimas rezervacijas.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={reload}
        >
          Atnaujinti
        </button>
      </div>

      <div className="my-reservations-filters">
        <input
          type="search"
          placeholder="Ieškoti pagal kambarį ar biblioteką"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Ieškoti savo rezervacijų"
        />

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

      <div className="my-reservations-table-wrap">
        <table className="my-reservations-table">
          <thead>
            <tr>
              <th>Nr.</th>
              <th>Kambarys</th>
              <th>Biblioteka</th>
              <th>Data</th>
              <th>Laikas</th>
              <th>Pastaba</th>
              <th>Būsena</th>
              <th>Sukurta</th>
              <th>Veiksmai</th>
            </tr>
          </thead>

          <tbody>
            {filtered.map((item) => (
              <tr key={item.id}>
                <td>{item.id}</td>

                <td>
                  {item.kambarys || '—'}
                  {item.kambario_nr ? `, ${item.kambario_nr}` : ''}
                </td>

                <td>{item.biblioteka || '—'}</td>

                <td>{formatDate(item.data)}</td>

                <td>
                  {formatTime(item.pradzios_laikas)}–
                  {formatTime(item.pabaigos_laikas)}
                </td>

                <td className="my-reservations-note">
                  {item.pastaba || '—'}
                </td>

                <td>
                  <span
                    className={`my-reservation-badge ${statusClass(item.busena)}`}
                  >
                    {STATUS_LABELS[item.busena] || item.busena || '—'}
                  </span>

                  {item.busena === 'nepatvirtinta' && item.galioja_iki && (
                    <small className="my-reservations-hint">
                      Patvirtinkite el. laiške iki{' '}
                      {String(item.galioja_iki).slice(5, 16)}
                    </small>
                  )}

                  {item.busena === 'atsaukta' && item.priezastis && (
                    <small className="my-reservations-hint">
                      {item.priezastis}
                    </small>
                  )}
                </td>

                <td>{formatDate(item.sukurimo_data)}</td>

                <td>
                  {canCancelReservation(item) && (
                    <button
                      type="button"
                      className="my-reservations-cancel"
                      disabled={busyId === `r${item.id}`}
                      onClick={() => setReservationToCancel(item)}
                    >
                      {busyId === `r${item.id}` ? 'Atšaukiama…' : 'Atšaukti'}
                    </button>
                  )}
                </td>
              </tr>
            ))}

            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="my-reservations-status">
                  {reservations.length === 0
                    ? 'Rezervacijų dar neturite.'
                    : 'Pagal pasirinktus kriterijus rezervacijų nerasta.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="my-reservations-count">
        Rodoma {filtered.length} iš {reservations.length} rezervacijų.
      </p>

      {reservationToCancel && (
        <div
          className="reservation-cancel-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busyId) {
              setReservationToCancel(null)
            }
          }}
        >
          <div
            className="reservation-cancel-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reservation-cancel-title"
            aria-describedby="reservation-cancel-description"
          >
            <div className="reservation-cancel-icon" aria-hidden="true">!</div>
            <h2 id="reservation-cancel-title">Atšaukti rezervaciją?</h2>
            <p id="reservation-cancel-description">
              Ar tikrai norite atšaukti šią rezervaciją? Šio veiksmo negalėsite atšaukti.
            </p>
            <div className="reservation-cancel-details">
              <strong>{reservationToCancel.kambarys || reservationToCancel.kambario_nr || 'Kambarys'}</strong>
              <span>
                {formatDate(reservationToCancel.data)} · {formatTime(reservationToCancel.pradzios_laikas)}–{formatTime(reservationToCancel.pabaigos_laikas)}
              </span>
            </div>
            <div className="reservation-cancel-actions">
              <button
                type="button"
                className="reservation-cancel-keep"
                disabled={busyId === `r${reservationToCancel.id}`}
                onClick={() => setReservationToCancel(null)}
              >
                Grįžti
              </button>
              <button
                type="button"
                className="reservation-cancel-confirm"
                disabled={busyId === `r${reservationToCancel.id}`}
                onClick={() => cancelReservation(reservationToCancel)}
              >
                {busyId === `r${reservationToCancel.id}` ? 'Atšaukiama…' : 'Taip, atšaukti'}
              </button>
            </div>
          </div>
        </div>
      )}

      {subscriptions.length > 0 && (
        <div className="my-reservations-subs">
          <h2>Laukiu, kol atsilaisvins</h2>

          <ul>
            {subscriptions.map((item) => (
              <li key={item.id}>
                <span>
                  {item.kambarys.pavadinimas}, {item.kambarys.nr}
                  {' · '}
                  {formatDate(item.data)}
                  {' · '}
                  {item.nuo}–{item.iki}
                </span>

                <button
                  type="button"
                  className="my-reservations-cancel"
                  disabled={busyId === `p${item.id}`}
                  onClick={() => removeSubscription(item)}
                >
                  {busyId === `p${item.id}` ? 'Atšaukiama…' : 'Atsisakyti'}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

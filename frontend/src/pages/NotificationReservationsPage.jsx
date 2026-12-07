import { useState } from 'react'
import { api } from '../api/client.js'
import { useToast } from '../components/toast/useToast.js'
import { useApiGet } from '../hooks/useApiGet.js'
import './NotificationReservationsPage.css'

function formatDate(value) {
  if (!value) return '—'
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
  return match ? `${match[1]}-${match[2]}-${match[3]}` : value
}

export default function NotificationReservationsPage() {
  const { data, loading, error, reload } = useApiGet('reservations/subscriptions')
  const [busyId, setBusyId] = useState(null)
  const toast = useToast()
  const subscriptions = data?.prenumeratos || []

  async function removeSubscription(item) {
    setBusyId(item.id)
    try {
      await api.post('reservations/unsubscribe', { id: item.id })
      toast.success('Pranešimo rezervacija pašalinta.')
      reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return (
      <section className="notification-reservations">
        <h1>Pranešimų rezervacijos</h1>
        <p className="notification-reservations-status">Kraunamos pranešimų rezervacijos…</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="notification-reservations">
        <h1>Pranešimų rezervacijos</h1>
        <p className="notification-reservations-status notification-reservations-error">{error}</p>
        <button type="button" className="btn btn-green" onClick={reload}>Bandyti dar kartą</button>
      </section>
    )
  }

  return (
    <section className="notification-reservations">
      <div className="notification-reservations-head">
        <div>
          <h1>Pranešimų rezervacijos</h1>
          <p>Čia matysite kambarius ir laikus, apie kurių atsilaisvinimą norite gauti el. laišką.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={reload}>Atnaujinti</button>
      </div>

      {subscriptions.length === 0 ? (
        <div className="notification-reservations-empty">
          Šiuo metu nelaukiate, kol atsilaisvins nė vienas kambarys.
        </div>
      ) : (
        <div className="notification-reservations-list">
          {subscriptions.map((item) => (
            <article className="notification-reservation-card" key={item.id}>
              <div className="notification-reservation-info">
                <strong>
                  {item.kambarys?.pavadinimas || 'Kambarys'}
                  {item.kambarys?.nr ? `, ${item.kambarys.nr}` : ''}
                </strong>
                <span>{formatDate(item.data)} · {item.nuo}–{item.iki}</span>
              </div>
              <button
                type="button"
                className="notification-reservation-remove"
                disabled={busyId === item.id}
                onClick={() => removeSubscription(item)}
              >
                {busyId === item.id ? 'Šalinama…' : 'Atsisakyti'}
              </button>
            </article>
          ))}
        </div>
      )}
      <p className="notification-reservations-count">Laukiamų pranešimų: {subscriptions.length}.</p>
    </section>
  )
}

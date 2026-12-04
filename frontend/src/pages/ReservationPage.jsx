
import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { RoomLayout } from '../components/RoomLayout.jsx'
import { useRooms } from '../hooks/useRooms.js'
import { api } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import { useApiGet } from '../hooks/useApiGet.js'
import { fromMinutes } from '../lib/dates.js'
import { isOccupied } from '../lib/reservations.js'
import './ReservationPage.css'

function todayKey() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function minutes(value) {
  const [hours, mins] = value.split(':').map(Number)
  return hours * 60 + mins
}

// Pradinė pabaiga: valanda po pradžios, bet ne vėliau nei 16:00.
function defaultEnd(start) {
  return fromMinutes(Math.min(minutes(start) + 60, 16 * 60))
}

function roomLabel(room) {
  if (!room) return 'Pasirinkite kambarį'

  return `${room.pavadinimas || 'Darbo kambarys'}${
    room.nr ? ` ${room.nr}` : ''
  }`
}

export default function ReservationPage() {
  const location = useLocation()
  const navigate = useNavigate()

  const { data, loading, error, reload } = useRooms()
  const { user } = useAuth()

  const rooms = useMemo(
  () => data?.kambariai || [],
  [data?.kambariai]
  )

  const initialRoomId = location.state?.roomId ?? ''

  const [roomId, setRoomId] = useState(initialRoomId)

  const [form, setForm] = useState({
    date: location.state?.date || todayKey(),
    start: location.state?.start || '11:00',
    end: location.state?.end || defaultEnd(location.state?.start || '11:00'),
    note: '',
  })
  const [notify, setNotify] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [saved, setSaved] = useState(null) // null | 'rezervacija' | 'prenumerata'


  const selectedRoom = useMemo(
  () =>
    rooms.find(
      (room) => String(room.id) === String(roomId)
    ) || (
      roomId === '' || roomId == null
        ? rooms[0] || null
        : null
    ),
  [rooms, roomId]
)

  // Ar pasirinktu laiku kambarys laisvas? (kalendoriaus duomenys tai dienai)
  const timeValid = Boolean(form.date && form.start && form.end && minutes(form.end) > minutes(form.start))
  const availabilityRoute = user && selectedRoom && timeValid ? `reservations?room_id=${selectedRoom.id}&from=${form.date}&to=${form.date}` : null
  const { data: dayData, loading: checking, error: checkError } = useApiGet(availabilityRoute)
  const occupied = dayData ? isOccupied(dayData.reservations, form.date, form.start, form.end) : false

  function update(name, value) {
    setForm((current) => {
      if (name === 'start') {
        const nextEnd = minutes(current.end) <= minutes(value)
          ? defaultEnd(value)
          : current.end
        return { ...current, start: value, end: nextEnd }
      }
      return { ...current, [name]: value }
    })
    setErrorMessage('')
  }

  function checkCalendar() {
    navigate('/kalendorius', {
      state: {
        roomId,
        date: form.date,
        start: form.start,
      },
    })
  }

  async function submit(event) {
    event.preventDefault()

    if (!user) {
      setErrorMessage(
        'Norėdami sukurti rezervaciją, pirmiausia prisijunkite.'
      )
      return
    }

    if (!selectedRoom) {
      setErrorMessage('Pasirinkite kambarį.')
      return
    }

    if (
      !form.date ||
      !form.start ||
      !form.end ||
      minutes(form.end) <= minutes(form.start)
    ) {
      setErrorMessage(
        'Patikrinkite datą ir laiką. Pabaiga turi būti vėliau už pradžią.'
      )
      return
    }

    if (occupied && !notify) {
      setErrorMessage('Kambarys šiuo laiku užimtas. Pasirinkite kitą laiką arba pažymėkite „Pranešti kambariui atsilaisvinus“.')
      return
    }

    setSubmitting(true)
    setErrorMessage('')

    const body = {
      room_id: Number(selectedRoom.id),
      date: form.date,
      start: form.start,
      end: form.end,
      note: form.note.trim(),
    }

    try {
      if (occupied) {
        await api.post('reservations/subscribe', body)
        setSaved('prenumerata')
      } else {
        await api.post('reservations/create', body)
        setSaved('rezervacija')
      }
    } catch (requestError) {
      setErrorMessage(
        requestError.message ||
        'Nepavyko išsaugoti rezervacijos.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <p className="reservation-status">
        Kraunami kambariai…
      </p>
    )
  }

  if (error) {
    return (
      <div className="reservation-status">
        <p>{error}</p>

        <button
          type="button"
          className="reservation-primary"
          onClick={reload}
        >
          Bandyti dar kartą
        </button>
      </div>
    )
  }

  // CONFIRMATION SCREEN
  if (saved) {
    return (
      <section className="reservation-page">
        <div className="reservation-layout">

          <div className="reservation-form confirmation-form">

            <h1>KAMBARIO REZERVACIJA</h1>

            <div className="confirmation-message">
              {saved === 'prenumerata'
                ? 'Gerai! Kai kambarys pasirinktu laiku atsilaisvins, pranešime jums el. paštu.'
                : 'Kambarys rezervuotas! Per artimiausias 5 val. patvirtinkite rezervaciją per el. paštu gautą nuorodą, kitaip ji bus atšaukta.'}
            </div>

            <div className="confirmation-details">

              <h2>Rezervacijos detalės:</h2>

              <div className="confirmation-detail-row">
                <span>Data</span>
                <span className="confirmation-line" />
                <strong>{form.date}</strong>
              </div>

              <div className="confirmation-detail-row">
                <span>Laikas</span>
                <span className="confirmation-line" />
                <strong>
                  {form.start} – {form.end}
                </strong>
              </div>

              <div className="confirmation-detail-row">
                <span>Patalpa</span>
                <span className="confirmation-line" />
                <strong>{roomLabel(selectedRoom)}</strong>
              </div>

              <div className="confirmation-detail-row">
                <span>Vartotojo el. paštas</span>
                <span className="confirmation-line" />
                <strong>
                  {user?.el_pastas}
                </strong>
              </div>

            </div>

            <div className="confirmation-actions">
              <button
                type="button"
                className="confirmation-back-button"
                onClick={() => navigate('/kalendorius', {
                  state: {
                    roomId: selectedRoom?.id ?? roomId,
                    date: form.date,
                  },
                })}
              >
                GRĮŽTI Į KALENDORIŲ
              </button>
            </div>

          </div>

          <aside
            className="reservation-room-panel"
            aria-label="Kambario išdėstymas"
          >
            {selectedRoom && (
              <RoomLayout room={selectedRoom} />
            )}
          </aside>

        </div>
      </section>
    )
  }

  // RESERVATION FORM
  return (
    <section className="reservation-page">

      <div className="reservation-layout">

        <form
          className="reservation-form"
          onSubmit={submit}
        >

          <h1>KAMBARIO REZERVACIJA</h1>

          <div className="reservation-date-time">

            <label className="reservation-field">
              Data

              <input
                type="date"
                min={todayKey()}
                value={form.date}
                onChange={(event) =>
                  update('date', event.target.value)
                }
                required
              />
            </label>

            <label className="reservation-field">
              Laikas nuo

              <input
                type="time"
                min="08:00"
                max="15:45"
                step="900"
                value={form.start}
                onChange={(event) =>
                  update('start', event.target.value)
                }
                required
              />
            </label>

            <span
              className="reservation-time-dash"
              aria-hidden="true"
            >
              –
            </span>

            <label className="reservation-field">
              Laikas iki

              <input
                type="time"
                min={fromMinutes(minutes(form.start) + 15)}
                max="16:00"
                step="900"
                value={form.end}
                onChange={(event) =>
                  update('end', event.target.value)
                }
                required
              />
            </label>

          </div>

          <div className="reservation-availability-box" aria-live="polite">
            {!user && <p className="reservation-availability">Prisijunkite, kad matytumėte kambario užimtumą.</p>}
            {user && !timeValid && <p className="reservation-availability reservation-availability-warn">Pabaiga turi būti vėliau už pradžią.</p>}
            {user && timeValid && checking && <p className="reservation-availability reservation-availability-muted">Tikrinama…</p>}
            {user && timeValid && checkError && <p className="reservation-availability reservation-availability-warn">{checkError}</p>}
            {user && timeValid && dayData && !occupied && <p className="reservation-availability">Kambarys pasirinktu laiku laisvas</p>}
            {user && timeValid && dayData && occupied && (
              <>
                <p className="reservation-availability reservation-availability-busy">
                  Kambarys pasirinktu laiku užimtas. Ar norite, kad praneštume, kai kambarys atsilaisvins?
                </p>
                <label className="reservation-notify">
                  <input type="checkbox" checked={notify} onChange={(event) => setNotify(event.target.checked)} />
                  Pranešti kambariui atsilaisvinus
                </label>
              </>
            )}
          </div>

          <div className="reservation-room-row">

            <label className="reservation-field">
              Patalpa

              <select
                value={roomId}
                onChange={(event) =>
                  setRoomId(event.target.value)
                }
                required
              >
                <option value="" disabled>
                  Pasirinkite kambarį
                </option>

                {rooms.map((room) => (
                  <option
                    key={room.id}
                    value={room.id}
                  >
                    {roomLabel(room)}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="reservation-check-button"
              onClick={checkCalendar}
              disabled={!selectedRoom}
            >
              Tikrinti kambario kalendorių
            </button>

          </div>

          <label className="reservation-field reservation-note-field">
            Pastaba

            <textarea
              maxLength={100}
              rows={3}
              value={form.note}
              onChange={(event) =>
                update('note', event.target.value)
              }
            />
          </label>

          {errorMessage && (
            <p
              className="reservation-error"
              role="alert"
            >
              {errorMessage}
            </p>
          )}

          <div className="reservation-actions">

            <button
              type="submit"
              className="reservation-primary"
              disabled={submitting}
            >
              {submitting ? 'Saugoma…' : occupied ? 'IŠSAUGOTI' : 'REZERVUOTI'}
            </button>

            <Link
              to="/kalendorius"
              className="reservation-secondary"
            >
              ATŠAUKTI
            </Link>

          </div>

        </form>

        <aside
          className="reservation-room-panel"
          aria-label="Kambario išdėstymas"
        >
          {selectedRoom ? (
            <RoomLayout room={selectedRoom} />
          ) : (
            <div className="reservation-layout-empty">
              Pasirinkite kambarį, kad matytumėte jo išdėstymą.
            </div>
          )}
        </aside>

      </div>

    </section>
  )
}

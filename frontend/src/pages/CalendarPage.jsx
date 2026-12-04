
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useRooms } from '../hooks/useRooms.js'
import { api } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import { BlockModal } from '../components/BlockModal.jsx'
import { RestrictedDialog } from '../components/RestrictedDialog.jsx'
import './CalendarPage.css'

const START_HOUR = 8
const END_HOUR = 16
const HOUR_HEIGHT = 48

const DAY_NAMES = ['Pr', 'An', 'Tr', 'Kt', 'Pn', 'Št', 'Sk']

const MONTHS = [
  'sausio', 'vasario', 'kovo', 'balandžio', 'gegužės', 'birželio',
  'liepos', 'rugpjūčio', 'rugsėjo', 'spalio', 'lapkričio', 'gruodžio',
]

// Room name helper
function getRoomLabel(room) {
  if (!room) return 'Kambarys'

  const name = room.pavadinimas || 'Kambarys'
  const number = room.nr

  return number ? `${name} ${number}` : name
}

// Get Monday of the selected week
function startOfWeek(date) {
  const result = new Date(date)
  result.setHours(0, 0, 0, 0)
  return result
}

function todayStart() {
  return startOfWeek(new Date())
}

function addDays(date, amount) {
  const result = new Date(date)
  result.setDate(result.getDate() + amount)
  return result
}

function dateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatTime(hour, minute = 0) {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

function timeToMinutes(value) {
  if (typeof value !== 'string') return 0

  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function getDateFromNavigation(requestedDate, allowPast = false) {
  const today = todayStart()
  if (requestedDate) {
    const parsedDate = new Date(`${requestedDate}T12:00:00`)
    if (!Number.isNaN(parsedDate.getTime())) {
      const requested = startOfWeek(parsedDate)
      return !allowPast && requested < today ? today : requested
    }
  }
  return today
}

// Kalendorių mato tik prisijungę vartotojai (svečiui – langas su prisijungimo kvietimu).
export default function CalendarPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const closeDialog = useCallback(() => navigate('/'), [navigate])

  if (loading) return null
  if (!user) return <RestrictedDialog onClose={closeDialog} />
  return <Calendar isAdmin={Boolean(user.is_admin)} />
}

function Calendar({ isAdmin = false }) {
  const navigate = useNavigate()
  const location = useLocation()

  // Read only the navigation values we need.
  const locationKey = location.key
  const searchParams = new URLSearchParams(location.search)
  const navigationRoomId = location.state?.roomId ?? searchParams.get('room_id')
  const navigationDate = location.state?.date ?? searchParams.get('date')

  const {
    data,
    loading: roomsLoading,
    error: roomsError,
    reload,
  } = useRooms()

  const rooms = data?.kambariai || []
  const libraries = data?.bibliotekos || []

  // Calculate the initial week for the current navigation.
  const navigationWeekStart = useMemo(
  () => getDateFromNavigation(navigationDate, isAdmin),
  [navigationDate, isAdmin]
)

  // Manual room selection overrides the room passed through navigation.
  const [roomOverride, setRoomOverride] = useState(null)

  const selectedRoomId =
    roomOverride?.locationKey === locationKey
      ? roomOverride.roomId
      : navigationRoomId != null
        ? String(navigationRoomId)
        : null

  // Manual week navigation overrides the initial navigation date.
  const [weekOverride, setWeekOverride] = useState(null)

  const weekStart =
    weekOverride?.locationKey === locationKey
      ? weekOverride.date
      : navigationWeekStart

  const [selectedLibraryId, setSelectedLibraryId] = useState(null)
  const [view, setView] = useState('week')
  const [activeEvent, setActiveEvent] = useState(null) // paspaustas rezervacijos blokas
  const [reloadTick, setReloadTick] = useState(0) // padidinamas, kad rezervacijos būtų perkrautos

  // Reservation response state.
  const [reservationResult, setReservationResult] = useState({
    key: null,
    reservations: [],
    error: '',
  })

  // Find the selected room.
  const selectedRoom =
    rooms.find(
      (room) => String(room.id) === String(selectedRoomId)
    ) ||
    (
      selectedRoomId == null
        ? rooms[0] || null
        : null
    )

  const activeLibraryId =
    selectedLibraryId ??
    selectedRoom?.bibliotekos_id ??
    libraries[0]?.id ??
    null

  const visibleRooms = rooms.filter(
    (room) =>
      !activeLibraryId ||
      String(room.bibliotekos_id) === String(activeLibraryId)
  )

  // Calendar days.
  const days = useMemo(
    () =>
      Array.from(
        { length: view === 'week' ? 7 : 1 },
        (_, index) => addDays(weekStart, index)
      ),
    [weekStart, view]
  )

  // Build a stable API request key from primitive values.
  const requestRoomId = selectedRoom?.id ?? null
  const requestFrom = dateKey(weekStart)

  const requestTo = dateKey(
    addDays(weekStart, view === 'week' ? 6 : 0)
  )

  const requestKey =
    requestRoomId == null
      ? null
      : `${requestRoomId}-${requestFrom}-${requestTo}`

  // Derive loading and error state instead of setting them in an effect.
  const reservationsLoading =
    requestKey !== null &&
    reservationResult.key !== requestKey

  const reservationsError =
    reservationResult.key === requestKey
      ? reservationResult.error
      : ''

  const reservations =
    reservationResult.key === requestKey
      ? reservationResult.reservations
      : []

  const roomReservations = reservations

  // Load real reservations from the API.
  useEffect(() => {
    if (requestRoomId === null || requestKey === null) {
      return undefined
    }

    let cancelled = false

    api
      .get(
        `reservations?room_id=${requestRoomId}&from=${requestFrom}&to=${requestTo}`
      )
      .then((result) => {
        if (!cancelled) {
          setReservationResult({
            key: requestKey,
            reservations: Array.isArray(result.reservations)
              ? result.reservations
              : [],
            error: '',
          })
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setReservationResult({
            key: requestKey,
            reservations: [],
            error: error?.message || 'Nežinoma serverio klaida',
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [requestRoomId, requestKey, requestFrom, requestTo, reloadTick])

  // Select a room for the calendar without leaving the calendar page.
  function selectRoom(room) {
    setSelectedLibraryId(room.bibliotekos_id ?? null)
    setRoomOverride({
      locationKey,
      roomId: String(room.id),
    })
    setActiveEvent(null)
  }

  // Change selected library.
  function changeLibrary(libraryId) {
    setSelectedLibraryId(libraryId)

    const firstRoom = rooms.find(
      (room) =>
        String(room.bibliotekos_id) === String(libraryId)
    )

    if (firstRoom) {
      setRoomOverride({
        locationKey,
        roomId: String(firstRoom.id),
      })
    }
  }

  // Open the reservation page for the selected room.
  function openBooking(date, start = '09:00') {
    if (!selectedRoom) return

    navigate('/rezervuoti', {
      state: {
        roomId: selectedRoom.id,
        date: dateKey(date),
        start,
      },
    })
  }

  // Navigate by day or week.
  function moveCalendar(amount) {
    const nextDate = addDays(
      weekStart,
      amount * (view === 'day' ? 1 : 7)
    )
    const today = todayStart()

    setWeekOverride({
      locationKey,
      date: !isAdmin && nextDate < today ? today : nextDate,
    })
  }

  const weekEnd = addDays(weekStart, 6)

  const dateLabel =
    `${weekStart.getDate()} – ${weekEnd.getDate()} ` +
    `${MONTHS[weekEnd.getMonth()]} ${weekEnd.getFullYear()}`

  return (
    <section className="calendar-page">

      {/* ROOM SIDEBAR */}
      <div className="calendar-room-list" aria-label="Kambariai">

        {roomsLoading && (
          <p className="calendar-muted">
            Kraunami kambariai…
          </p>
        )}

        {roomsError && (
          <div className="calendar-load-error">
            <span>Nepavyko užkrauti kambarių.</span>

            <button type="button" onClick={reload}>
              Bandyti dar kartą
            </button>
          </div>
        )}

        {!roomsLoading &&
          visibleRooms.map((room) => (
            <button
              type="button"
              key={room.id}
              className={`calendar-room-pill ${
                String(selectedRoom?.id) === String(room.id)
                  ? 'is-selected'
                  : ''
              }`}
              onClick={() => selectRoom(room)}
            >
              {getRoomLabel(room)}
            </button>
          ))}

        {!roomsLoading &&
          !roomsError &&
          rooms.length === 0 && (
            <p className="calendar-muted">
              Kambarių nerasta.
            </p>
          )}

      </div>

      {/* MAIN CALENDAR */}
      <div className="calendar-main">

        {/* TOOLBAR */}
        <div className="calendar-toolbar">

          <button
            type="button"
            className="calendar-reserve-button"
            onClick={() => openBooking(new Date())}
            disabled={!selectedRoom}
          >
            Rezervuoti laiką
          </button>

          <div className="calendar-date-controls">

            <button
              type="button"
              className="calendar-arrow"
              onClick={() => moveCalendar(-1)}
              disabled={!isAdmin && weekStart <= todayStart()}
              aria-label={
                view === 'day'
                  ? 'Ankstesnė diena'
                  : 'Ankstesnė savaitė'
              }
            >
              ◀
            </button>

            <strong>
              {view === 'week'
                ? dateLabel
                : `${days[0].getDate()} ${
                    MONTHS[days[0].getMonth()]
                  } ${days[0].getFullYear()}`}
            </strong>

            <button
              type="button"
              className="calendar-arrow"
              onClick={() => moveCalendar(1)}
              aria-label={
                view === 'day'
                  ? 'Kita diena'
                  : 'Kita savaitė'
              }
            >
              ▶
            </button>

          </div>

          <div
            className="calendar-view-toggle"
            role="group"
            aria-label="Kalendoriaus rodinys"
          >

            <button
              type="button"
              className={view === 'week' ? 'active' : ''}
              onClick={() => setView('week')}
            >
              Savaitė
            </button>

            <button
              type="button"
              className={view === 'day' ? 'active' : ''}
              onClick={() => setView('day')}
            >
              Diena
            </button>

          </div>

        </div>

        {/* CALENDAR GRID */}
        <div
          className={`calendar-grid-wrap ${
            view === 'day' ? 'day-view' : ''
          }`}
        >

          <div
            className="calendar-grid"
            style={{ '--day-count': days.length }}
          >

            <div className="calendar-corner" />

            {/* DAY HEADINGS */}
            {days.map((day) => (
              <div
                className="calendar-day-heading"
                key={dateKey(day)}
              >
                <span>
                  {DAY_NAMES[(day.getDay() + 6) % 7]}
                </span>

                <span>{day.getDate()}</span>
              </div>
            ))}

            {/* TIME COLUMN */}
            <div className="calendar-time-column">

              {Array.from(
                { length: END_HOUR - START_HOUR + 1 },
                (_, index) => (
                  <div
                    className="calendar-time-label"
                    key={index}
                  >
                    {formatTime(START_HOUR + index)}
                  </div>
                )
              )}

            </div>

            {/* DAY COLUMNS */}
            {days.map((day) => (
              <div
                className="calendar-day-column"
                key={dateKey(day)}
              >

                {/* AVAILABLE TIME SLOTS */}
                {Array.from(
                  { length: END_HOUR - START_HOUR },
                  (_, index) => {
                    const hour = START_HOUR + index

                    return (
                      <button
                        type="button"
                        className="calendar-hour-cell"
                        key={hour}
                        aria-label={`${dateKey(day)} ${formatTime(hour)} rezervuoti`}
                        onClick={() =>
                          openBooking(day, formatTime(hour))
                        }
                      />
                    )
                  }
                )}

                {/* REAL RESERVATIONS */}
                {roomReservations
                  .filter(
                    (item) => item.date === dateKey(day)
                  )
                  .map((item) => {

                    const startMinutes = timeToMinutes(
                      item.start
                    )

                    const endMinutes = timeToMinutes(
                      item.end
                    )

                    const top =
                      ((startMinutes - START_HOUR * 60) / 60) *
                      HOUR_HEIGHT

                    const height =
                      ((endMinutes - startMinutes) / 60) *
                      HOUR_HEIGHT

                    return (
                      <button
                        type="button"
                        key={item.id}
                        className={`calendar-event ${
                          item.isMine
                            ? 'event-personal'
                            : 'event-demo'
                        }${item.status === 'nepatvirtinta' ? ' event-pending' : ''}`}
                        style={{
                          top: `${top}px`,
                          height: `${Math.max(height - 3, 25)}px`,
                        }}
                        onClick={() => setActiveEvent(item)}
                      >

                        <strong>{item.title}</strong>

                        <span>
                          {item.start} – {item.end}
                        </span>

                        {item.user && (
                          <span>
                            {item.user.vardas} {item.user.pavarde}
                          </span>
                        )}

                      </button>
                    )
                  })}

              </div>
            ))}

          </div>

        </div>

        {/* CALENDAR STATUS */}
        <p className="calendar-hint">

          {reservationsLoading
            ? 'Kraunamos rezervacijos…'
            : reservationsError
              ? `Nepavyko užkrauti rezervacijų: ${reservationsError}`
              : 'Paspauskite laisvą laiko langelį, kad rezervuotumėte laiką.'}

        </p>

      </div>

      {/* LIBRARY SELECTOR */}
      <div
        className="calendar-libraries"
        aria-label="Bibliotekos"
      >

        {libraries.map((library) => (
          <button
            type="button"
            key={library.id}
            className={`calendar-library-pill ${
              String(activeLibraryId) === String(library.id)
                ? 'is-active'
                : ''
            }`}
            onClick={() => changeLibrary(library.id)}
          >
            {library.pavadinimas}
          </button>
        ))}

      </div>

      {/* RESERVATION DETAILS */}
      {activeEvent && selectedRoom && (
        <BlockModal
          block={{
            id: activeEvent.id,
            data: activeEvent.date,
            nuo: activeEvent.start,
            iki: activeEvent.end,
            busena: activeEvent.status,
            mano: activeEvent.isMine,
            pastaba: activeEvent.note,
            galioja_iki: activeEvent.expiresAt,
            vartotojas: activeEvent.user,
          }}
          room={selectedRoom}
          onClose={() => setActiveEvent(null)}
          onChanged={() => {
            setActiveEvent(null)
            setReloadTick((n) => n + 1)
          }}
        />
      )}

    </section>
  )
}

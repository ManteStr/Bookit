
import { useCallback, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import { RestrictedDialog } from '../components/RestrictedDialog.jsx'
import { RoomPhoto } from '../components/RoomPhoto.jsx'
import { RoomLayout } from '../components/RoomLayout.jsx'
import { useRooms } from '../hooks/useRooms.js'
import { equipmentLabel } from '../lib/rooms.js'
import './RoomDetailPage.css'

export default function RoomDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const { data, loading, error, reload } = useRooms()

  const [showDialog, setShowDialog] = useState(false)
  const [visualMode, setVisualMode] = useState('layout')

  const closeDialog = useCallback(
    () => setShowDialog(false),
    []
  )

  if (loading) {
    return <p className="room-status">Kraunama…</p>
  }

  if (error) {
    return (
      <div className="room-status">
        <p>{error}</p>

        <button
          type="button"
          className="btn btn-green"
          onClick={reload}
        >
          Bandyti dar kartą
        </button>
      </div>
    )
  }

  const room = data.kambariai.find(
    (r) => String(r.id) === id
  )

  if (!room) {
    return (
      <div className="room-status">
        <p>Toks kambarys nerastas.</p>

        <Link
          to="/kambariai"
          className="btn btn-green"
        >
          Visi kambariai
        </Link>
      </div>
    )
  }

  const library = data.bibliotekos.find(
    (l) => l.id === room.bibliotekos_id
  )

  function handleReserve() {
    if (!user) {
      setShowDialog(true)
      return
    }

    navigate('/rezervuoti', {
      state: {
        roomId: room.id,
      },
    })
  }

  return (
    <div className="room-detail">

      <Link to={location.state?.from || '/kambariai'} className="room-back">
        {location.state?.from === '/kalendorius'
          ? '← Kalendorius'
          : location.state?.from === '/zemelapis'
            ? '← Žemėlapis'
            : '← Visi kambariai'}
      </Link>

      <div className="room-detail-grid">

        <div className="room-detail-visual">
          <div className="room-visual-toggle" role="group" aria-label="Kambario vaizdas">
            <button
              type="button"
              className={visualMode === 'layout' ? 'is-active' : ''}
              aria-pressed={visualMode === 'layout'}
              onClick={() => setVisualMode('layout')}
            >
              Išdėstymas
            </button>
            <button
              type="button"
              className={visualMode === 'photo' ? 'is-active' : ''}
              aria-pressed={visualMode === 'photo'}
              onClick={() => setVisualMode('photo')}
            >
              Nuotrauka
            </button>
          </div>
          <div className={`room-detail-photo ${visualMode === 'layout' ? 'is-layout' : 'is-photo'}`}>
            {visualMode === 'layout'
              ? <RoomLayout room={room} />
              : <RoomPhoto room={room} />}
          </div>
        </div>

        <div className="room-detail-info">

          <h1>
            {room.pavadinimas}, {room.nr}
          </h1>

          <dl className="room-facts">

            <div className="room-fact-location">
              <dt>Filialas</dt>
              <dd>{library?.pavadinimas || '—'}</dd>
            </div>

            <div className="room-fact-location">
              <dt>Adresas</dt>
              <dd>{library?.adresas || '—'}</dd>
            </div>

            <div>
              <dt>Aukštas</dt>
              <dd>{room.aukstas}</dd>
            </div>

            <div>
              <dt>Talpa</dt>
              <dd>{room.talpa}</dd>
            </div>

            <div>
              <dt>Stalų</dt>
              <dd>{room.stalu_sk}</dd>
            </div>

            <div>
              <dt>Kėdžių</dt>
              <dd>{room.kedziu_sk}</dd>
            </div>

          </dl>

          <h2>Įranga</h2>

          {room.iranga.length > 0 ? (
            <ul className="room-equipment">
              {room.iranga.map((item) => (
                <li key={item.id}>
                  {equipmentLabel(item)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="room-none">
              Papildomos įrangos nėra.
            </p>
          )}

          <button
            type="button"
            className="btn btn-orange"
            onClick={handleReserve}
          >
            Rezervuoti
          </button>

        </div>
      </div>

      {showDialog && (
        <RestrictedDialog onClose={closeDialog} />
      )}

    </div>
  )
}

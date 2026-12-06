
import { useMemo } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { MapView } from '../components/MapView.jsx'
import { useRooms } from '../hooks/useRooms.js'
import './MapPage.css'

// Adreso juostoje: /zemelapis?biblioteka=1&kambarys=3
export default function MapPage() {
  const { data, loading, error, reload } = useRooms()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const libraryId = Number(params.get('biblioteka')) || null
  const roomId = Number(params.get('kambarys')) || null

  const library = useMemo(() => {
    if (!data) return null

    return (
      data.bibliotekos.find((l) => l.id === libraryId) ??
      data.bibliotekos[0] ??
      null
    )
  }, [data, libraryId])

  const libraryRooms = useMemo(
    () =>
      data && library
        ? data.kambariai.filter(
            (r) => r.bibliotekos_id === library.id
          )
        : [],
    [data, library]
  )

  const selectedRoom =
    libraryRooms.find((r) => r.id === roomId) ?? null

  if (loading) {
    return <p className="map-status">Kraunama…</p>
  }

  if (error) {
    return (
      <div className="map-status">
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

  if (selectedRoom) {
    return (
      <Navigate
        to={`/kambariai/${selectedRoom.id}`}
        replace
        state={{ from: '/zemelapis' }}
      />
    )
  }

  if (!library) {
    return (
      <p className="map-status">
        Kol kas nėra jokių bibliotekų.
      </p>
    )
  }

  const selectLibrary = (id) =>
    setParams({ biblioteka: String(id) })

  const selectRoom = (room) =>
    navigate(`/kambariai/${room.id}`, {
      state: { from: '/zemelapis' },
    })

  return (
    <div className="map-page">

      <div className="map-stage">

        {library.zemelapis ? (
          <MapView
            key={library.id}
            svgUrl={library.zemelapis}
            rooms={libraryRooms}
            floor={library.aukstas}
            onSelect={selectRoom}
          />
        ) : (
          <div className="map-status">
            <p>
              Šios bibliotekos žemėlapis bus pridėtas vėliau.
            </p>

            <div className="map-room-links">
              {libraryRooms.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  className="btn btn-outline"
                  onClick={() => selectRoom(room)}
                >
                  {room.pavadinimas}, {room.nr}
                </button>
              ))}
            </div>
          </div>
        )}

      </div>

      <div
        className="map-libraries"
        role="group"
        aria-label="Bibliotekos"
      >

        {data.bibliotekos.map((lib) => (
          <button
            key={lib.id}
            type="button"
            className={`map-lib${
              lib.id === library.id ? ' map-lib-active' : ''
            }`}
            aria-pressed={lib.id === library.id}
            onClick={() => selectLibrary(lib.id)}
          >
            {lib.pavadinimas}
          </button>
        ))}

      </div>

    </div>
  )
}


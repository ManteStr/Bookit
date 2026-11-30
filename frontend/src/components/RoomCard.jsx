import { Link } from 'react-router-dom'
import { RoomPhoto } from './RoomPhoto.jsx'
import './RoomCard.css'

// Visa kortelė yra viena nuoroda į kambario puslapį.
export function RoomCard({ room }) {
  return (
    <Link to={`/kambariai/${room.id}`} className="room-card" aria-label={`${room.pavadinimas}, ${room.nr}. Plačiau`}>
      <div className="room-card-media">
        <RoomPhoto room={room} />
        <h3 className="room-card-title">
          {room.pavadinimas}, {room.nr}
        </h3>
      </div>
      <span className="room-card-more">Plačiau</span>
    </Link>
  )
}

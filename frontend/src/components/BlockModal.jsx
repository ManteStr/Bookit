import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import { formatDate, formatDateTime } from '../lib/dates.js'
import { STATUS_LABEL, hasEnded } from '../lib/reservations.js'
import { useAuth } from '../auth/useAuth.js'
import { Modal } from './Modal.jsx'
import { useToast } from './toast/useToast.js'
import './Reservations.css'

/**
 * Kalendoriaus bloko langas.
 *  - savo rezervacija: detalės + atšaukti
 *  - svetima (paprastas vartotojas): tik laikas + "Pranešti, jei atsilaisvins"
 *  - administratorius: vartotojo ir kambario info, atšaukimas su priežastimi
 */
export function BlockModal({ block, room, onClose, onChanged }) {
  const { user } = useAuth()
  const toast = useToast()
  const [panel, setPanel] = useState(null) // 'vartotojas' | 'kambarys'
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const isAdmin = Boolean(user?.is_admin)
  const past = hasEnded(block)
  const slotBody = { room_id: room.id, date: block.data, start: block.nuo, end: block.iki }

  async function cancel() {
    setBusy(true)
    setError('')
    try {
      await api.post('reservations/cancel', { reservation_id: block.id, priezastis: reason.trim() })
      toast.success('Rezervacija atšaukta.')
      onChanged()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  async function notify() {
    setBusy(true)
    setError('')
    try {
      await api.post('reservations/subscribe', slotBody)
      toast.success('Pranešime el. paštu, jei kambarys atsilaisvins.')
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const needsReason = isAdmin && !block.mano

  return (
    <Modal title={block.mano ? 'Jūsų rezervacija' : 'Užimtas laikas'} onClose={onClose}>
      <dl className="rv-facts">
        <div>
          <dt>Kambarys</dt>
          <dd>
            {room.pavadinimas}, {room.nr}
          </dd>
        </div>
        <div>
          <dt>Data</dt>
          <dd>{formatDate(block.data)}</dd>
        </div>
        <div>
          <dt>Laikas</dt>
          <dd>
            {block.nuo}–{block.iki}
          </dd>
        </div>
        <div>
          <dt>Būsena</dt>
          <dd>
            <span className={`rv-badge rv-badge-${block.busena}`}>{STATUS_LABEL[block.busena]}</span>
          </dd>
        </div>
        {block.pastaba && (
          <div>
            <dt>Pastaba</dt>
            <dd>{block.pastaba}</dd>
          </div>
        )}
      </dl>

      {block.mano && block.busena === 'nepatvirtinta' && (
        <p className="rv-note">Patvirtinkite rezervaciją nuoroda el. laiške (galioja iki {formatDateTime(block.galioja_iki)}), kitaip ji bus atšaukta.</p>
      )}

      {isAdmin && block.vartotojas && (
        <div className="rv-admin">
          <div className="rv-tabs">
            <button type="button" className={panel === 'vartotojas' ? 'rv-tab rv-tab-active' : 'rv-tab'} onClick={() => setPanel(panel === 'vartotojas' ? null : 'vartotojas')}>
              Apie vartotoją
            </button>
            <button type="button" className={panel === 'kambarys' ? 'rv-tab rv-tab-active' : 'rv-tab'} onClick={() => setPanel(panel === 'kambarys' ? null : 'kambarys')}>
              Apie kambarį
            </button>
          </div>
          {panel === 'vartotojas' && (
            <dl className="rv-facts rv-panel">
              <div>
                <dt>Vardas</dt>
                <dd>
                  {block.vartotojas.vardas} {block.vartotojas.pavarde}
                </dd>
              </div>
              <div>
                <dt>El. paštas</dt>
                <dd>{block.vartotojas.el_pastas}</dd>
              </div>
            </dl>
          )}
          {panel === 'kambarys' && (
            <dl className="rv-facts rv-panel">
              <div>
                <dt>Kambarys</dt>
                <dd>
                  {room.pavadinimas}, {room.nr}
                </dd>
              </div>
              <div>
                <dt>Talpa</dt>
                <dd>{room.talpa}</dd>
              </div>
              <div>
                <dd>
                  <Link to={`/kambariai/${room.id}`}>Visa kambario informacija</Link>
                </dd>
              </div>
            </dl>
          )}
        </div>
      )}

      {!block.mano && !isAdmin && <p className="rv-note">Šiuo laiku kambarys užimtas.</p>}

      {error && <p className="rv-error">{error}</p>}

      {!past && (
        <div className="rv-actions">
          {!block.mano && !isAdmin && (
            <button type="button" className="btn btn-orange" disabled={busy} onClick={notify}>
              Pranešti, jei atsilaisvins
            </button>
          )}

          {(block.mano || isAdmin) && !confirming && (
            <button type="button" className="btn btn-outline" onClick={() => setConfirming(true)}>
              Atšaukti rezervaciją
            </button>
          )}
        </div>
      )}

      {!past && confirming && (
        <div className="rv-confirm">
          <p>Ar tikrai norite atšaukti šią rezervaciją?</p>
          {needsReason && (
            <div className="rv-field">
              <label htmlFor="rv-reason">Atšaukimo priežastis (bus išsiųsta vartotojui)</label>
              <textarea id="rv-reason" rows={2} maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
          )}
          <div className="rv-actions">
            <button type="button" className="btn btn-orange" disabled={busy || (needsReason && reason.trim().length < 3)} onClick={cancel}>
              Taip, atšaukti
            </button>
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setConfirming(false)}>
              Ne
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

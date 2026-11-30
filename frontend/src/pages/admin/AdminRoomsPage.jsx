import { useState } from 'react'
import { api } from '../../api/client.js'
import { AdminModal } from '../../components/admin/AdminModal.jsx'
import { useToast } from '../../components/toast/useToast.js'
import { useApiGet } from '../../hooks/useApiGet.js'

const SIDE_LABEL = { kaire: 'Kairė', desine: 'Dešinė' }

function emptyForm(libraryId) {
  return {
    id: null,
    bibliotekos_id: String(libraryId ?? ''),
    pavadinimas: '',
    nr: '',
    aukstas: '1',
    talpa: '4',
    stalu_sk: '1',
    kedziu_sk: '4',
    nuotrauka: '',
    etikete_puse: 'desine',
    busena: 'aktyvus',
    iranga: {}, // { irangos_id: kiekis }
  }
}

function formFromRoom(room) {
  return {
    id: room.id,
    bibliotekos_id: String(room.bibliotekos_id),
    pavadinimas: room.pavadinimas,
    nr: room.nr,
    aukstas: String(room.aukstas),
    talpa: String(room.talpa),
    stalu_sk: String(room.stalu_sk),
    kedziu_sk: String(room.kedziu_sk),
    nuotrauka: room.nuotrauka,
    etikete_puse: room.etikete_puse,
    busena: room.busena,
    iranga: Object.fromEntries(room.iranga.map((item) => [item.id, item.kiekis])),
  }
}

export default function AdminRoomsPage() {
  const { data, loading, error, reload } = useApiGet('admin/rooms')
  const [form, setForm] = useState(null)

  if (loading) return <p className="admin-status">Kraunama…</p>
  if (error) return <p className="admin-status">{error}</p>

  const libraryName = (id) => data.bibliotekos.find((l) => l.id === id)?.pavadinimas ?? '—'

  return (
    <section>
      <div className="admin-head">
        <h1>Kambariai</h1>
        <button type="button" className="btn btn-green" onClick={() => setForm(emptyForm(data.bibliotekos[0]?.id))}>
          + Naujas kambarys
        </button>
      </div>

      <div className="table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Biblioteka</th>
              <th>Nr.</th>
              <th>Pavadinimas</th>
              <th>Talpa</th>
              <th>Etiketė</th>
              <th>Būsena</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.kambariai.map((room) => (
              <tr key={room.id} className={room.busena === 'aktyvus' ? '' : 'row-muted'}>
                <td>{libraryName(room.bibliotekos_id)}</td>
                <td>{room.nr}</td>
                <td>{room.pavadinimas}</td>
                <td>{room.talpa}</td>
                <td>{SIDE_LABEL[room.etikete_puse]}</td>
                <td>
                  <span className={`badge ${room.busena === 'aktyvus' ? 'badge-ok' : 'badge-off'}`}>
                    {room.busena === 'aktyvus' ? 'Aktyvus' : 'Paslėptas'}
                  </span>
                </td>
                <td className="cell-actions">
                  <button type="button" className="btn-link" onClick={() => setForm(formFromRoom(room))}>
                    Redaguoti
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="admin-note">
        Kambarių netriname: kambarį paslėpkite (būsena „Paslėptas“). Tada jis nerodomas lankytojams, bet išlieka
        rezervacijų istorija.
      </p>

      {form && (
        <RoomForm
          initial={form}
          libraries={data.bibliotekos}
          equipment={data.iranga}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null)
            reload()
          }}
        />
      )}
    </section>
  )
}

function RoomForm({ initial, libraries, equipment, onClose, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const set = (name) => (event) => setForm((f) => ({ ...f, [name]: event.target.value }))

  function toggleEquipment(id) {
    setForm((f) => {
      const next = { ...f.iranga }
      if (id in next) delete next[id]
      else next[id] = 1
      return { ...f, iranga: next }
    })
  }

  function setQuantity(id, value) {
    setForm((f) => ({ ...f, iranga: { ...f.iranga, [id]: value } }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setErrors({})
    try {
      await api.post('admin/rooms/save', {
        id: form.id,
        bibliotekos_id: Number(form.bibliotekos_id),
        pavadinimas: form.pavadinimas.trim(),
        nr: form.nr.trim(),
        aukstas: form.aukstas,
        talpa: form.talpa,
        stalu_sk: form.stalu_sk,
        kedziu_sk: form.kedziu_sk,
        nuotrauka: form.nuotrauka.trim(),
        etikete_puse: form.etikete_puse,
        busena: form.busena,
        iranga: Object.entries(form.iranga).map(([id, qty]) => ({ id: Number(id), kiekis: Number(qty) })),
      })
      toast.success('Kambarys išsaugotas.')
      onSaved()
    } catch (err) {
      setErrors(err.field ? { [err.field]: err.message } : { form: err.message })
      setSaving(false)
    }
  }

  const field = (name, label, props = {}) => (
    <div className={`af-field${errors[name] ? ' af-invalid' : ''}`}>
      <label htmlFor={`room-${name}`}>{label}</label>
      <input id={`room-${name}`} value={form[name]} onChange={set(name)} {...props} />
      {errors[name] && <p className="af-error">{errors[name]}</p>}
    </div>
  )

  return (
    <AdminModal title={form.id ? 'Redaguoti kambarį' : 'Naujas kambarys'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        {errors.form && <p className="af-form-error">{errors.form}</p>}

        <div className={`af-field${errors.bibliotekos_id ? ' af-invalid' : ''}`}>
          <label htmlFor="room-bibliotekos_id">Biblioteka</label>
          <select id="room-bibliotekos_id" value={form.bibliotekos_id} onChange={set('bibliotekos_id')}>
            {libraries.map((lib) => (
              <option key={lib.id} value={lib.id}>
                {lib.pavadinimas}
              </option>
            ))}
          </select>
          {errors.bibliotekos_id && <p className="af-error">{errors.bibliotekos_id}</p>}
        </div>

        <div className="af-row">
          {field('pavadinimas', 'Pavadinimas', { maxLength: 50 })}
          {field('nr', 'Kambario numeris', { maxLength: 20 })}
        </div>

        <div className="af-row af-row-4">
          {field('aukstas', 'Aukštas', { inputMode: 'numeric' })}
          {field('talpa', 'Talpa', { inputMode: 'numeric' })}
          {field('stalu_sk', 'Stalai', { inputMode: 'numeric' })}
          {field('kedziu_sk', 'Kėdės', { inputMode: 'numeric' })}
        </div>

        {field('nuotrauka', 'Nuotrauka (https:// adresas arba failo vardas iš public/images/rooms)', {
          placeholder: 'pvz. kambarys-220.jpg',
        })}

        <div className="af-row">
          <div className="af-field">
            <label htmlFor="room-etikete_puse">Žemėlapio etiketė rodoma</label>
            <select id="room-etikete_puse" value={form.etikete_puse} onChange={set('etikete_puse')}>
              <option value="kaire">Kairėje nuo kambario</option>
              <option value="desine">Dešinėje nuo kambario</option>
            </select>
          </div>
          <div className="af-field">
            <label htmlFor="room-busena">Būsena</label>
            <select id="room-busena" value={form.busena} onChange={set('busena')}>
              <option value="aktyvus">Aktyvus (rodomas)</option>
              <option value="neaktyvus">Paslėptas</option>
            </select>
          </div>
        </div>

        <fieldset className="af-equipment">
          <legend>Įranga</legend>
          {errors.iranga && <p className="af-error">{errors.iranga}</p>}
          {equipment.map((item) => {
            const checked = item.id in form.iranga
            return (
              <div key={item.id} className="af-equip-row">
                <label>
                  <input type="checkbox" checked={checked} onChange={() => toggleEquipment(item.id)} />
                  {item.pavadinimas}
                </label>
                {checked && (
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={form.iranga[item.id]}
                    onChange={(e) => setQuantity(item.id, e.target.value)}
                    aria-label={`${item.pavadinimas} kiekis`}
                  />
                )}
              </div>
            )
          })}
        </fieldset>

        <div className="af-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Atšaukti
          </button>
          <button type="submit" className="btn btn-green" disabled={saving}>
            {saving ? 'Saugoma…' : 'Išsaugoti'}
          </button>
        </div>
      </form>
    </AdminModal>
  )
}

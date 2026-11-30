import { useState } from 'react'
import { api } from '../../api/client.js'
import { AdminModal } from '../../components/admin/AdminModal.jsx'
import { useToast } from '../../components/toast/useToast.js'
import { useApiGet } from '../../hooks/useApiGet.js'

const ROLE_LABEL = { Admin: 'Administratorius', Vartotojas: 'Vartotojas', Svecias: 'VIP svečias' }

export default function AdminUsersPage() {
  const { data, loading, error, reload } = useApiGet('admin/users')
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [creating, setCreating] = useState(false)

  if (loading) return <p className="admin-status">Kraunama…</p>
  if (error) return <p className="admin-status">{error}</p>

  const query = search.trim().toLowerCase()
  const users = data.vartotojai.filter(
    (u) => query === '' || `${u.vardas} ${u.pavarde} ${u.el_pastas}`.toLowerCase().includes(query),
  )

  async function update(user, changes, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return
    setBusyId(user.id)
    try {
      await api.post('admin/users/update', { id: user.id, ...changes })
      toast.success('Pakeitimas išsaugotas.')
      reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  function changeRole(user, role) {
    if (role === user.role) return
    update(
      user,
      { role },
      role === 'Admin'
        ? `Suteikti administratoriaus teises vartotojui ${user.el_pastas}?`
        : `Pakeisti vartotojo ${user.el_pastas} rolę į „${ROLE_LABEL[role]}“?`,
    )
  }

  return (
    <section>
      <div className="admin-head">
        <h1>Vartotojai</h1>
        <button type="button" className="btn btn-green" onClick={() => setCreating(true)}>
          + VIP svečias
        </button>
      </div>

      <div className="admin-search">
        <input
          type="search"
          placeholder="Ieškoti pagal vardą ar el. paštą"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Ieškoti vartotojų"
        />
      </div>

      <div className="table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Vardas, pavardė</th>
              <th>El. paštas</th>
              <th>Rolė</th>
              <th>Būsena</th>
              <th>Registracija</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const isMe = user.id === data.me
              return (
                <tr key={user.id} className={user.uzblokuotas ? 'row-muted' : ''}>
                  <td>
                    {user.vardas} {user.pavarde} {isMe && <em>(jūs)</em>}
                  </td>
                  <td>{user.el_pastas}</td>
                  <td>
                    <select
                      value={user.role}
                      disabled={isMe || busyId === user.id}
                      onChange={(e) => changeRole(user, e.target.value)}
                      aria-label={`${user.el_pastas} rolė`}
                    >
                      {Object.entries(ROLE_LABEL).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <span className={`badge ${user.uzblokuotas ? 'badge-off' : 'badge-ok'}`}>
                      {user.uzblokuotas ? 'Užblokuotas' : 'Aktyvus'}
                    </span>
                  </td>
                  <td>{user.reg_data}</td>
                  <td className="cell-actions">
                    {!isMe && (
                      <button
                        type="button"
                        className="btn-link"
                        disabled={busyId === user.id}
                        onClick={() =>
                          update(
                            user,
                            { uzblokuotas: !user.uzblokuotas },
                            user.uzblokuotas ? null : `Užblokuoti vartotoją ${user.el_pastas}? Jis nebegalės prisijungti.`,
                          )
                        }
                      >
                        {user.uzblokuotas ? 'Atblokuoti' : 'Blokuoti'}
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
            {users.length === 0 && (
              <tr>
                <td colSpan={6} className="admin-status">
                  Nieko nerasta.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="admin-note">
        Administratoriaus paskyrą savo rolei pakeisti negalima. Pirmą administratorių sukuria programuotojas komandų
        eilutėje (api/tools/create_admin.php).
      </p>

      {creating && (
        <GuestForm
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false)
            reload()
          }}
        />
      )}
    </section>
  )
}

function GuestForm({ onClose, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState({ vardas: '', pavarde: '', el_pastas: '', slaptazodis: '' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const set = (name) => (event) => setForm((f) => ({ ...f, [name]: event.target.value }))

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setErrors({})
    try {
      await api.post('admin/users/create', {
        vardas: form.vardas.trim(),
        pavarde: form.pavarde.trim(),
        el_pastas: form.el_pastas.trim(),
        slaptazodis: form.slaptazodis,
      })
      toast.success('VIP svečio paskyra sukurta.')
      onSaved()
    } catch (err) {
      setErrors(err.field ? { [err.field]: err.message } : { form: err.message })
      setSaving(false)
    }
  }

  const field = (name, label, props = {}) => (
    <div className={`af-field${errors[name] ? ' af-invalid' : ''}`}>
      <label htmlFor={`guest-${name}`}>{label}</label>
      <input id={`guest-${name}`} value={form[name]} onChange={set(name)} {...props} />
      {errors[name] && <p className="af-error">{errors[name]}</p>}
    </div>
  )

  return (
    <AdminModal title="Naujas VIP svečias" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        {errors.form && <p className="af-form-error">{errors.form}</p>}
        <p className="af-hint">
          VIP svečias gali turėti bet kokį el. paštą (ne tik universiteto). Slaptažodį jam perduokite patys.
        </p>
        <div className="af-row">
          {field('vardas', 'Vardas', { maxLength: 50 })}
          {field('pavarde', 'Pavardė', { maxLength: 50 })}
        </div>
        {field('el_pastas', 'El. paštas', { type: 'email', maxLength: 100 })}
        {field('slaptazodis', 'Slaptažodis (bent 8 simboliai)', { type: 'text', autoComplete: 'off' })}
        <div className="af-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Atšaukti
          </button>
          <button type="submit" className="btn btn-green" disabled={saving}>
            {saving ? 'Kuriama…' : 'Sukurti'}
          </button>
        </div>
      </form>
    </AdminModal>
  )
}

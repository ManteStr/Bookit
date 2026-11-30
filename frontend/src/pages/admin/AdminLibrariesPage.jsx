import { useState } from 'react'
import { api } from '../../api/client.js'
import { uploadFile } from '../../api/upload.js'
import { AdminModal } from '../../components/admin/AdminModal.jsx'
import { useToast } from '../../components/toast/useToast.js'
import { useApiGet } from '../../hooks/useApiGet.js'

export default function AdminLibrariesPage() {
  const { data, loading, error, reload } = useApiGet('admin/libraries')
  const [form, setForm] = useState(null)

  if (loading) return <p className="admin-status">Kraunama…</p>
  if (error) return <p className="admin-status">{error}</p>

  return (
    <section>
      <div className="admin-head">
        <h1>Bibliotekos</h1>
        <button
          type="button"
          className="btn btn-green"
          onClick={() => setForm({ id: null, pavadinimas: '', adresas: '', aukstas: '1', zemelapis: '' })}
        >
          + Nauja biblioteka
        </button>
      </div>

      <div className="table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Pavadinimas</th>
              <th>Adresas</th>
              <th>Aukštas</th>
              <th>Žemėlapis</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.bibliotekos.map((lib) => (
              <tr key={lib.id}>
                <td>{lib.pavadinimas}</td>
                <td>{lib.adresas}</td>
                <td>{lib.aukstas}</td>
                <td>
                  <span className={`badge ${lib.zemelapis ? 'badge-ok' : 'badge-off'}`}>
                    {lib.zemelapis ? 'Yra' : 'Nėra'}
                  </span>
                </td>
                <td className="cell-actions">
                  <button type="button" className="btn-link" onClick={() => setForm({ ...lib })}>
                    Redaguoti
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {form && (
        <LibraryForm
          initial={form}
          onClose={() => setForm(null)}
          onChanged={reload}
          onSaved={() => {
            setForm(null)
            reload()
          }}
        />
      )}
    </section>
  )
}

function LibraryForm({ initial, onClose, onChanged, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  const set = (name) => (event) => setForm((f) => ({ ...f, [name]: event.target.value }))

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setErrors({})
    try {
      await api.post('admin/libraries/save', {
        id: form.id,
        pavadinimas: form.pavadinimas.trim(),
        adresas: form.adresas.trim(),
        aukstas: form.aukstas.trim(),
      })
      toast.success('Biblioteka išsaugota.')
      onSaved()
    } catch (err) {
      setErrors(err.field ? { [err.field]: err.message } : { form: err.message })
      setSaving(false)
    }
  }

  async function handleUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = '' // kad tą patį failą būtų galima pasirinkti dar kartą
    if (!file) return
    setUploading(true)
    setErrors({})
    try {
      const body = new FormData()
      body.append('bibliotekos_id', String(form.id))
      body.append('failas', file)
      const result = await uploadFile('admin/libraries/map', body)
      setForm((f) => ({ ...f, zemelapis: result.zemelapis }))
      toast.success('Žemėlapis įkeltas.')
      onChanged()
    } catch (err) {
      setErrors({ zemelapis: err.message })
    } finally {
      setUploading(false)
    }
  }

  const field = (name, label, props = {}) => (
    <div className={`af-field${errors[name] ? ' af-invalid' : ''}`}>
      <label htmlFor={`lib-${name}`}>{label}</label>
      <input id={`lib-${name}`} value={form[name]} onChange={set(name)} {...props} />
      {errors[name] && <p className="af-error">{errors[name]}</p>}
    </div>
  )

  return (
    <AdminModal title={form.id ? 'Redaguoti biblioteką' : 'Nauja biblioteka'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        {errors.form && <p className="af-form-error">{errors.form}</p>}
        {field('pavadinimas', 'Pavadinimas', { maxLength: 100 })}
        {field('adresas', 'Adresas', { maxLength: 150 })}
        {field('aukstas', 'Aukštas (rodomas žemėlapyje)', { maxLength: 150 })}

        <div className={`af-field${errors.zemelapis ? ' af-invalid' : ''}`}>
          <span className="af-label">Žemėlapis (SVG)</span>
          {form.id ? (
            <>
              <p className="af-hint">
                Dabar: {form.zemelapis ? <code>{form.zemelapis}</code> : 'žemėlapio nėra'}
              </p>
              <input type="file" accept=".svg,image/svg+xml" onChange={handleUpload} disabled={uploading} />
              {uploading && <p className="af-hint">Keliama…</p>}
              <p className="af-hint">
                Kambarių vardai faile turi būti <code>room-&lt;numeris&gt;</code>, užrašai <code>label-&lt;numeris&gt;</code>,
                rodyklės <code>arrow-&lt;numeris&gt;-&lt;n&gt;</code>. Įkeltas failas patenka į
                <code> frontend/public/maps</code>, todėl jį reikia įkelti ir į GitHub (git add/commit/push).
              </p>
            </>
          ) : (
            <p className="af-hint">Žemėlapį galėsite įkelti, kai biblioteka bus išsaugota.</p>
          )}
          {errors.zemelapis && <p className="af-error">{errors.zemelapis}</p>}
        </div>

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

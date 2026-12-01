import { useEffect } from 'react'
import './Modal.css'

// Bendras langas (kalendoriui, rezervacijoms). Uždaromas X mygtuku arba Escape.
export function Modal({ title, onClose, wide = false, children }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="mdl-backdrop">
      <div className={`mdl${wide ? ' mdl-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="mdl-title">
        <div className="mdl-head">
          <h2 id="mdl-title">{title}</h2>
          <button type="button" className="mdl-close" onClick={onClose} aria-label="Uždaryti">
            ×
          </button>
        </div>
        <div className="mdl-body">{children}</div>
      </div>
    </div>
  )
}

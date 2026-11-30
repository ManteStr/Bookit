import { Link, NavLink, Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth.js'
import { Header } from '../Header.jsx'
import './layouts.css'
import '../admin/admin.css'

const SECTIONS = [
  { to: '/admin/kambariai', label: 'Kambariai' },
  { to: '/admin/bibliotekos', label: 'Bibliotekos' },
  { to: '/admin/vartotojai', label: 'Vartotojai' },
  { to: '/admin/rezervacijos', label: 'Rezervacijos' },
  { to: '/admin/tekstai', label: 'Tekstai' },
]

// Administravimo skydelio maketas. Neadministratoriams turinio nerodo.
// Tikroji apsauga yra serveryje (PHP require_admin), čia tik patogumas.
export function AdminLayout() {
  const { user, loading } = useAuth()

  if (loading) return null
  if (!user) return <Navigate to="/prisijungti" replace />

  if (!user.is_admin) {
    return (
      <div className="page">
        <Header />
        <main className="page-main admin-denied">
          <h1>Neturite teisių</h1>
          <p>Šis skyrius skirtas tik bibliotekos administratoriams.</p>
          <Link to="/" className="btn btn-green">
            Į pradžią
          </Link>
        </main>
      </div>
    )
  }

  return (
    <div className="page">
      <Header />
      <nav className="admin-tabs" aria-label="Administravimo skyriai">
        <div className="admin-tabs-inner">
          {SECTIONS.map((section) => (
            <NavLink key={section.to} to={section.to} className={({ isActive }) => `admin-tab${isActive ? ' admin-tab-active' : ''}`}>
              {section.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <main className="page-main admin-main">
        <Outlet />
      </main>
    </div>
  )
}

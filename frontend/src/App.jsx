import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from './components/layouts/AdminLayout.jsx'
import { AuthLayout } from './components/layouts/AuthLayout.jsx'
import { MainLayout } from './components/layouts/MainLayout.jsx'
import AdminLibrariesPage from './pages/admin/AdminLibrariesPage.jsx'
import AdminRoomsPage from './pages/admin/AdminRoomsPage.jsx'
import AdminUsersPage from './pages/admin/AdminUsersPage.jsx'
import CalendarPage from './pages/CalendarPage.jsx'
import ComingSoonPage from './pages/ComingSoonPage.jsx'
import HomePage from './pages/HomePage.jsx'
import MapPage from './pages/MapPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import RoomDetailPage from './pages/RoomDetailPage.jsx'
import RoomsPage from './pages/RoomsPage.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/kambariai" element={<RoomsPage />} />
        <Route path="/kambariai/:id" element={<RoomDetailPage />} />
        <Route path="/zemelapis" element={<MapPage />} />
        <Route path="/kalendorius" element={<CalendarPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="kambariai" replace />} />
        <Route path="kambariai" element={<AdminRoomsPage />} />
        <Route path="bibliotekos" element={<AdminLibrariesPage />} />
        <Route path="vartotojai" element={<AdminUsersPage />} />
        <Route path="rezervacijos" element={<ComingSoonPage title="Rezervacijos" />} />
        <Route path="tekstai" element={<ComingSoonPage title="Tekstai" />} />
      </Route>
      <Route element={<AuthLayout />}>
        <Route path="/prisijungti" element={<LoginPage />} />
        <Route path="/registruotis" element={<RegisterPage />} />
      </Route>
    </Routes>
  )
}

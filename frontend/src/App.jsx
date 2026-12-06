import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from './components/layouts/AdminLayout.jsx'
import { AuthLayout } from './components/layouts/AuthLayout.jsx'
import { MainLayout } from './components/layouts/MainLayout.jsx'
import AdminLibrariesPage from './pages/admin/AdminLibrariesPage.jsx'
import AdminRoomsPage from './pages/admin/AdminRoomsPage.jsx'
import AdminReservationsPage from './pages/admin/AdminReservationsPage.jsx'
import AdminUsersPage from './pages/admin/AdminUsersPage.jsx'
import CalendarPage from './pages/CalendarPage.jsx'
import ConfirmPage from './pages/ConfirmPage.jsx'
import HomePage from './pages/HomePage.jsx'
import MapPage from './pages/MapPage.jsx'
import MyReservationsPage from './pages/MyReservationsPage.jsx'
import NotificationReservationsPage from './pages/NotificationReservationsPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import ReservationPage from './pages/ReservationPage.jsx'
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
        <Route path="/rezervuoti" element={<ReservationPage />} />
        <Route path="/patvirtinti" element={<ConfirmPage />} />
        <Route path="/mano-rezervacijos" element={<MyReservationsPage />} />
        <Route path="/pranesimu-rezervacijos" element={<NotificationReservationsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="kambariai" replace />} />
        <Route path="kambariai" element={<AdminRoomsPage />} />
        <Route path="bibliotekos" element={<AdminLibrariesPage />} />
        <Route path="vartotojai" element={<AdminUsersPage />} />
        <Route path="rezervacijos" element={<AdminReservationsPage />} />
      </Route>
      <Route element={<AuthLayout />}>
        <Route path="/prisijungti" element={<LoginPage />} />
        <Route path="/registruotis" element={<RegisterPage />} />
      </Route>
    </Routes>
  )
}

import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './auth/ProtectedRoute'
import Layout from './components/Layout'
import { Spinner } from './components/ui'
import { LoginPage, SignupPage } from './pages/AuthPages'

// Route-level code splitting keeps the initial bundle small
const FeedPage = lazy(() => import('./pages/FeedPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const NetworkPage = lazy(() => import('./pages/NetworkPage'))
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'))
const AskAiPage = lazy(() => import('./pages/AskAiPage'))
const DiscoverPage = lazy(() => import('./pages/DiscoverPage'))

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Spinner />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/" element={<FeedPage />} />
              <Route path="/profile/:userId" element={<ProfilePage />} />
              <Route path="/network" element={<NetworkPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/ask" element={<AskAiPage />} />
              <Route path="/discover" element={<DiscoverPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

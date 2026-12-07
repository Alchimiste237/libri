import { Navigate, Route, Routes } from 'react-router-dom'
import { PublicLayout, ScrollToTop } from './components/Layout'
import { AccountLayout, AdminLayout, AuthorLayout } from './components/layouts'
import { ProtectedRoute, RoleRoute } from './components/ProtectedRoute'

import Home from './pages/Home'
import Catalogue from './pages/Catalogue'
import BookDetail from './pages/BookDetail'
import Preview from './pages/Preview'
import Reader from './pages/Reader'
import Login from './pages/Login'
import Register from './pages/Register'
import VerifyEmail from './pages/VerifyEmail'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import TwoFactorChallenge from './pages/TwoFactorChallenge'
import TwoFactorSetup from './pages/TwoFactorSetup'
import Plans from './pages/Plans'
import AuthorPublic from './pages/AuthorPublic'
import Copyright from './pages/Copyright'
import NotFound from './pages/NotFound'

import AccountLibrary from './pages/account/Library'
import SubscriptionPage from './pages/account/SubscriptionPage'
import Payments from './pages/account/Payments'
import Profile from './pages/account/Profile'

import AuthorDashboard from './pages/author/Dashboard'
import AuthorBooks from './pages/author/Books'
import AuthorBookForm from './pages/author/BookForm'
import AuthorBookStats from './pages/author/BookStats'
import AuthorEarnings from './pages/author/Earnings'
import AuthorProfilePage from './pages/author/ProfilePage'

import AdminDashboard from './pages/admin/Dashboard'
import Moderation from './pages/admin/Moderation'
import AdminBooks from './pages/admin/Books'
import AdminUsers from './pages/admin/Users'
import AdminCategories from './pages/admin/Categories'
import AdminPayments from './pages/admin/Payments'
import AdminSubscriptions from './pages/admin/Subscriptions'
import AdminEarnings from './pages/admin/Earnings'
import AdminPayouts from './pages/admin/Payouts'
import AdminComplaints from './pages/admin/Complaints'
import AdminReviews from './pages/admin/Reviews'
import AdminSettings from './pages/admin/Settings'

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="catalogue" element={<Catalogue />} />
          <Route path="books/:slug" element={<BookDetail />} />
          <Route path="books/:slug/preview" element={<Preview />} />
          <Route path="plans" element={<Plans />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="verify-email" element={<VerifyEmail />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="two-factor/challenge" element={<TwoFactorChallenge />} />
          <Route path="two-factor/setup" element={<TwoFactorSetup />} />
          <Route path="authors/:id" element={<AuthorPublic />} />
          <Route path="copyright" element={<Copyright />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route
          path="/read/:slug"
          element={
            <ProtectedRoute>
              <Reader />
            </ProtectedRoute>
          }
        />

        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <AccountLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/account/library" replace />} />
          <Route path="library" element={<AccountLibrary />} />
          <Route path="subscription" element={<SubscriptionPage />} />
          <Route path="payments" element={<Payments />} />
          <Route path="profile" element={<Profile />} />
        </Route>

        <Route
          path="/author"
          element={
            <RoleRoute role="author">
              <AuthorLayout />
            </RoleRoute>
          }
        >
          <Route index element={<AuthorDashboard />} />
          <Route path="books" element={<AuthorBooks />} />
          <Route path="books/new" element={<AuthorBookForm />} />
          <Route path="books/:slug/edit" element={<AuthorBookForm />} />
          <Route path="books/:slug/stats" element={<AuthorBookStats />} />
          <Route path="earnings" element={<AuthorEarnings />} />
          <Route path="profile" element={<AuthorProfilePage />} />
        </Route>

        <Route
          path="/admin"
          element={
            <RoleRoute role="admin">
              <AdminLayout />
            </RoleRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="moderation" element={<Moderation />} />
          <Route path="books" element={<AdminBooks />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="subscriptions" element={<AdminSubscriptions />} />
          <Route path="earnings" element={<AdminEarnings />} />
          <Route path="payouts" element={<AdminPayouts />} />
          <Route path="complaints" element={<AdminComplaints />} />
          <Route path="reviews" element={<AdminReviews />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
      </Routes>
    </>
  )
}

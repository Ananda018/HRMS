import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthLayout } from '../layouts/AuthLayout';
import { MainLayout } from '../layouts/MainLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { Login } from '../pages/AuthPages/Login/Login';
import { Register } from '../pages/AuthPages/Register/Register';
import { ForgotPassword } from '../pages/AuthPages/ForgotPassword/ForgotPassword';
import { ResetPassword } from '../pages/AuthPages/ResetPassword/ResetPassword';
import { Dashboard } from '../pages/MainPages/Dashboard/Dashboard';
import { Employees } from '../pages/MainPages/Employees/Employees';
import { Roles } from '../pages/MainPages/Roles/Roles';
import { Tasks } from '../pages/MainPages/Tasks/Tasks';
import { Leaves } from '../pages/MainPages/Leaves/Leaves';
import { Account } from '../pages/MainPages/Account/Account';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/employees" element={<Employees />} />
          <Route path="/roles" element={<Roles />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/leaves" element={<Leaves />} />
          <Route path="/account" element={<Account />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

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
import { Departments } from '../pages/MainPages/Departments/Departments';
import { Roles } from '../pages/MainPages/Roles/Roles';
import { Tasks } from '../pages/MainPages/Tasks/Tasks';
import { Efforts } from '../pages/MainPages/Efforts/Efforts';
import { Projects } from '../pages/MainPages/Projects/Projects';
import { ProjectTasks } from '../pages/MainPages/Projects/ProjectTasks';
import { ProjectTaskBoard } from '../pages/MainPages/Projects/ProjectTaskBoard';
import { Clients } from '../pages/MainPages/Clients/Clients';
import { MasterSettings } from '../pages/MainPages/Masters/MasterSettings';
import { Leaves } from '../pages/MainPages/Leaves/Leaves';
import { ScreenshotSettings } from '../pages/MainPages/Screenshots/ScreenshotSettings';
import { ScreenshotReport } from '../pages/MainPages/Screenshots/ScreenshotReport';
import { UserScreenshots } from '../pages/MainPages/Screenshots/UserScreenshots';
import { MyAttendance } from '../pages/MainPages/Attendance/MyAttendance';
import { AttendanceReport } from '../pages/MainPages/Attendance/AttendanceReport';
import { AttendanceSettings } from '../pages/MainPages/Attendance/AttendanceSettings';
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
          <Route path="/departments" element={<Departments />} />
          <Route path="/roles" element={<Roles />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:projectId/tasks" element={<ProjectTasks />} />
          <Route path="/project-task-board" element={<ProjectTaskBoard />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/efforts" element={<Efforts />} />
          <Route
            path="/masters/project-statuses"
            element={<MasterSettings type="project-statuses" />}
          />
          <Route
            path="/masters/effort-types"
            element={<MasterSettings type="effort-types" />}
          />
          <Route
            path="/masters/work-statuses"
            element={<MasterSettings type="work-statuses" />}
          />
          <Route path="/leaves" element={<Leaves />} />
          <Route path="/screenshots/my" element={<UserScreenshots isSelfView />} />
          <Route path="/screenshots/user/:userId" element={<UserScreenshots />} />
          <Route path="/screenshots/report" element={<ScreenshotReport />} />
          <Route path="/screenshots/settings" element={<ScreenshotSettings />} />
          <Route path="/attendance/my" element={<MyAttendance />} />
          <Route path="/attendance/report" element={<AttendanceReport />} />
          <Route path="/attendance/settings" element={<AttendanceSettings />} />
          <Route path="/account" element={<Account />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

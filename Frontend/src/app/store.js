import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/auth/authSlice';
import employeesReducer from '../features/employees/employeesSlice';
import rolesReducer from '../features/roles/rolesSlice';
import dashboardReducer from '../features/dashboard/dashboardSlice';
import tasksReducer from '../features/tasks/tasksSlice';
import mastersReducer from '../features/masters/mastersSlice';
import projectsReducer from '../features/projects/projectsSlice';
import effortsReducer from '../features/efforts/effortsSlice';
import leavesReducer from '../features/leaves/leavesSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    employees: employeesReducer,
    roles: rolesReducer,
    dashboard: dashboardReducer,
    tasks: tasksReducer,
    masters: mastersReducer,
    projects: projectsReducer,
    efforts: effortsReducer,
    leaves: leavesReducer,
  },
});

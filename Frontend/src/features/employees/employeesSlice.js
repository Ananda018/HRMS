import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { userService } from '../../services/userService';

export const fetchTeamData = createAsyncThunk(
  'employees/fetchTeamData',
  async (_, { rejectWithValue }) => {
    try {
      const [usersRes, rolesRes, deptRes] = await Promise.all([
        userService.listUsers(),
        userService.listRoles(),
        userService.listDepartments(),
      ]);
      return {
        users: usersRes.data.users,
        roles: rolesRes.data.roles,
        departments: deptRes.data.departments,
      };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const createEmployee = createAsyncThunk(
  'employees/createEmployee',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await userService.createUser(payload);
      return res.data.user;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const updateEmployee = createAsyncThunk(
  'employees/updateEmployee',
  async ({ id, ...payload }, { rejectWithValue }) => {
    try {
      const res = await userService.updateUser(id, payload);
      return res.data.user;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const deleteEmployee = createAsyncThunk(
  'employees/deleteEmployee',
  async (id, { rejectWithValue }) => {
    try {
      await userService.deleteUser(id);
      return id;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const createDepartment = createAsyncThunk(
  'employees/createDepartment',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await userService.createDepartment(payload);
      return res.data.department;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

const employeesSlice = createSlice({
  name: 'employees',
  initialState: {
    users: [],
    roles: [],
    departments: [],
    loading: false,
    saving: false,
    error: null,
  },
  reducers: {
    clearEmployeesError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTeamData.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTeamData.fulfilled, (state, action) => {
        state.loading = false;
        state.users = action.payload.users;
        state.roles = action.payload.roles;
        state.departments = action.payload.departments;
      })
      .addCase(fetchTeamData.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(createEmployee.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(createEmployee.fulfilled, (state, action) => {
        state.saving = false;
        state.users.push(action.payload);
      })
      .addCase(createEmployee.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload;
      })
      .addCase(updateEmployee.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(updateEmployee.fulfilled, (state, action) => {
        state.saving = false;
        const idx = state.users.findIndex((u) => u.id === action.payload.id);
        if (idx !== -1) {
          state.users[idx] = action.payload;
        }
      })
      .addCase(updateEmployee.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload;
      })
      .addCase(deleteEmployee.pending, (state) => {
        state.error = null;
      })
      .addCase(deleteEmployee.fulfilled, (state, action) => {
        state.users = state.users
          .filter((u) => u.id !== action.payload)
          .map((u) => (u.managerId === action.payload ? { ...u, managerId: null, managerName: null } : u));
      })
      .addCase(deleteEmployee.rejected, (state, action) => {
        state.error = action.payload;
      })
      .addCase(createDepartment.fulfilled, (state, action) => {
        state.departments.push(action.payload);
      });
  },
});

export const { clearEmployeesError } = employeesSlice.actions;
export default employeesSlice.reducer;

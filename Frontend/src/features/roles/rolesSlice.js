import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { roleService } from '../../services/roleService';

export const fetchRoles = createAsyncThunk(
  'roles/fetchRoles',
  async (_, { rejectWithValue }) => {
    try {
      const res = await roleService.listRoles();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const createRole = createAsyncThunk(
  'roles/createRole',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await roleService.createRole(payload);
      return res.data.role;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const updateRole = createAsyncThunk(
  'roles/updateRole',
  async ({ id, ...payload }, { rejectWithValue }) => {
    try {
      const res = await roleService.updateRole(id, payload);
      return res.data.role;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const deleteRole = createAsyncThunk(
  'roles/deleteRole',
  async (id, { rejectWithValue }) => {
    try {
      await roleService.deleteRole(id);
      return id;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

const rolesSlice = createSlice({
  name: 'roles',
  initialState: {
    items: [],
    catalog: [],
    loading: false,
    saving: false,
    error: null,
  },
  reducers: {
    clearRolesError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchRoles.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchRoles.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.roles;
        state.catalog = action.payload.catalog;
      })
      .addCase(fetchRoles.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(createRole.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(createRole.fulfilled, (state, action) => {
        state.saving = false;
        state.items.push(action.payload);
      })
      .addCase(createRole.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload;
      })
      .addCase(updateRole.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(updateRole.fulfilled, (state, action) => {
        state.saving = false;
        const idx = state.items.findIndex((r) => r.id === action.payload.id);
        if (idx !== -1) {
          state.items[idx] = action.payload;
        }
      })
      .addCase(updateRole.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload;
      })
      .addCase(deleteRole.pending, (state) => {
        state.error = null;
      })
      .addCase(deleteRole.fulfilled, (state, action) => {
        state.items = state.items.filter((r) => r.id !== action.payload);
      })
      .addCase(deleteRole.rejected, (state, action) => {
        state.error = action.payload;
      });
  },
});

export const { clearRolesError } = rolesSlice.actions;
export default rolesSlice.reducer;

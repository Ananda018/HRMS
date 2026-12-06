import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { masterService } from '../../services/masterService';

export const fetchBootstrapMasters = createAsyncThunk(
  'masters/fetchBootstrap',
  async (_, { rejectWithValue }) => {
    try {
      const res = await masterService.getBootstrap();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

const mastersSlice = createSlice({
  name: 'masters',
  initialState: {
    projectStatuses: [],
    effortTypes: [],
    workStatuses: [],
    clients: [],
    projects: [],
    loading: false,
    error: null,
  },
  reducers: {
    clearMastersError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBootstrapMasters.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchBootstrapMasters.fulfilled, (state, action) => {
        state.loading = false;
        state.projectStatuses = action.payload.projectStatuses || [];
        state.effortTypes = action.payload.effortTypes || [];
        state.workStatuses = action.payload.workStatuses || [];
        state.clients = action.payload.clients || [];
        state.projects = action.payload.projects || [];
      })
      .addCase(fetchBootstrapMasters.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Failed to load masters';
      });
  },
});

export const { clearMastersError } = mastersSlice.actions;
export default mastersSlice.reducer;

import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { leaveService } from '../../services/leaveService';

export const fetchApplyOverview = createAsyncThunk(
  'leaves/fetchApplyOverview',
  async (_, { rejectWithValue }) => {
    try {
      const res = await leaveService.getApplyOverview();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const fetchMyLeaveHistory = createAsyncThunk(
  'leaves/fetchMyHistory',
  async (_, { rejectWithValue }) => {
    try {
      const res = await leaveService.getMyHistory();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const fetchTeamLeaveRequests = createAsyncThunk(
  'leaves/fetchTeamRequests',
  async (_, { rejectWithValue }) => {
    try {
      const res = await leaveService.listTeamRequests();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

const leavesSlice = createSlice({
  name: 'leaves',
  initialState: {
    applyOverview: null,
    history: { counts: { total: 0, pending: 0, approved: 0, rejected: 0 }, items: [], settings: null },
    teamRequests: { rows: [], stats: { pending: 0, approved: 0, rejected: 0, withdrawRequested: 0 } },
    loading: false,
    error: null,
  },
  reducers: {
    clearLeavesError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchApplyOverview.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchApplyOverview.fulfilled, (state, action) => {
        state.loading = false;
        state.applyOverview = action.payload;
      })
      .addCase(fetchApplyOverview.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchMyLeaveHistory.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMyLeaveHistory.fulfilled, (state, action) => {
        state.loading = false;
        state.history = action.payload;
      })
      .addCase(fetchMyLeaveHistory.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchTeamLeaveRequests.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTeamLeaveRequests.fulfilled, (state, action) => {
        state.loading = false;
        state.teamRequests = action.payload;
      })
      .addCase(fetchTeamLeaveRequests.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearLeavesError } = leavesSlice.actions;
export default leavesSlice.reducer;

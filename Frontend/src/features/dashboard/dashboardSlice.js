import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { dashboardService } from '../../services/dashboardService';

export const fetchDashboardSummary = createAsyncThunk(
  'dashboard/fetchSummary',
  async (_, { rejectWithValue }) => {
    try {
      const res = await dashboardService.getSummary();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState: {
    stats: {
      activeEmployees: 0,
      inactiveEmployees: 0,
      departmentsCount: 0,
      rolesCount: 0,
      directReportsCount: 0,
      myPendingTasks: 0,
      companyPendingTasks: 0,
      waitingApprovalTasks: 0,
    },
    reportingTo: null,
    upcomingWishes: [],
    recentTeam: [],
    loading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchDashboardSummary.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDashboardSummary.fulfilled, (state, action) => {
        state.loading = false;
        state.stats = action.payload.stats;
        state.reportingTo = action.payload.reportingTo;
        state.upcomingWishes = action.payload.upcomingWishes || [];
        state.recentTeam = action.payload.recentTeam || [];
      })
      .addCase(fetchDashboardSummary.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export default dashboardSlice.reducer;

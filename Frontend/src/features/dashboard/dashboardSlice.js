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
    permissions: {
      canApproveLeaves: false,
      canViewAttendanceTeam: false,
      canViewMyAttendance: true,
      canViewProjects: true,
      canViewClients: true,
      canViewScreenshotInsight: false,
      canViewTeamScreenshots: false,
      canViewAllTasks: false,
    },
    stats: {
      activeEmployees: 0,
      inactiveEmployees: 0,
      departmentsCount: 0,
      rolesCount: 0,
      directReportsCount: 0,
      myPendingTasks: 0,
      companyPendingTasks: 0,
      waitingApprovalTasks: 0,
      myPendingLeaves: 0,
      myApprovedLeaves: 0,
      pendingLeaveApprovalsCount: 0,
      activeProjects: 0,
      billableProjects: 0,
      nonBillableProjects: 0,
      activeClients: 0,
      presentToday: 0,
      lateToday: 0,
      absentToday: 0,
      onLeaveToday: 0,
      weekOffToday: 0,
      myEffortTodayMins: 0,
      companyEffortTodayMins: 0,
      myEffortMonthMins: 0,
      companyEffortMonthMins: 0,
    },
    canApproveLeaves: false,
    pendingLeaveNotifications: [],
    latestLeave: null,
    reportingTo: null,
    upcomingWishes: [],
    upcomingHolidays: [],
    myTodayAttendance: null,
    myShiftSchedule: [],
    attendanceTrend: { avgPct: 0, totalEmployees: 0, days: [] },
    offToday: null,
    attendanceModalLists: null,
    activityInsight: null,
    taskBuckets: { yesterday: [], today: [], upcoming: [] },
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
        const p = action.payload || {};
        state.loading = false;
        state.permissions = { ...state.permissions, ...(p.permissions || {}) };
        state.stats = { ...state.stats, ...(p.stats || {}) };
        state.canApproveLeaves = Boolean(p.canApproveLeaves);
        state.pendingLeaveNotifications = p.pendingLeaveNotifications || [];
        state.latestLeave = p.latestLeave || null;
        state.reportingTo = p.reportingTo || null;
        state.upcomingWishes = p.upcomingWishes || [];
        state.upcomingHolidays = p.upcomingHolidays || [];
        state.myTodayAttendance = p.myTodayAttendance || null;
        state.myShiftSchedule = p.myShiftSchedule || [];
        state.attendanceTrend = p.attendanceTrend || { avgPct: 0, totalEmployees: 0, days: [] };
        state.offToday = p.offToday || null;
        state.attendanceModalLists = p.attendanceModalLists || null;
        state.activityInsight = p.activityInsight || null;
        state.taskBuckets = p.taskBuckets || { yesterday: [], today: [], upcoming: [] };
        state.recentTeam = p.recentTeam || [];
      })
      .addCase(fetchDashboardSummary.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export default dashboardSlice.reducer;

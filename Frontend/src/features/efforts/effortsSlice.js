import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { effortService } from '../../services/effortService';

export const fetchEfforts = createAsyncThunk(
  'efforts/fetchList',
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await effortService.listEfforts(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

const effortsSlice = createSlice({
  name: 'efforts',
  initialState: {
    rows: [],
    summary: { totalMinutes: 0, totalTimeFormatted: '0:00', entryCount: 0 },
    dateFrom: '',
    dateTo: '',
    loading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchEfforts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchEfforts.fulfilled, (state, action) => {
        state.loading = false;
        state.rows = action.payload.rows || [];
        state.summary = action.payload.summary || state.summary;
        state.dateFrom = action.payload.dateFrom || '';
        state.dateTo = action.payload.dateTo || '';
      })
      .addCase(fetchEfforts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Failed to load effort history';
      });
  },
});

export default effortsSlice.reducer;

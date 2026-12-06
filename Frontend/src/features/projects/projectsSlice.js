import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { projectService } from '../../services/projectService';

export const fetchProjects = createAsyncThunk(
  'projects/fetchList',
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await projectService.listProjects(params);
      return res.data.projects;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

const projectsSlice = createSlice({
  name: 'projects',
  initialState: {
    items: [],
    loading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjects.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProjects.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload || [];
      })
      .addCase(fetchProjects.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Failed to load projects';
      });
  },
});

export default projectsSlice.reducer;

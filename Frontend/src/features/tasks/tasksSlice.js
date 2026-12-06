import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { taskService } from '../../services/taskService';

export const fetchTaskWorkspace = createAsyncThunk(
  'tasks/fetchWorkspace',
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await taskService.listTasks(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const fetchDailyBoard = createAsyncThunk(
  'tasks/fetchDailyBoard',
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await taskService.getDailyBoard(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const fetchTaskBoard = createAsyncThunk(
  'tasks/fetchBoard',
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await taskService.getBoard(params);
      return res.data.board;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const fetchTaskCalendar = createAsyncThunk(
  'tasks/fetchCalendar',
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await taskService.getCalendar(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const createTasks = createAsyncThunk(
  'tasks/create',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await taskService.createTasks(payload);
      return res;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const completeTask = createAsyncThunk(
  'tasks/complete',
  async ({ id, ...payload }, { rejectWithValue }) => {
    try {
      const res = await taskService.completeTask(id, payload);
      return res.data.task;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const reviewTask = createAsyncThunk(
  'tasks/review',
  async ({ id, ...payload }, { rejectWithValue }) => {
    try {
      const res = await taskService.reviewTask(id, payload);
      return res.data.task;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const closeTask = createAsyncThunk(
  'tasks/close',
  async ({ id, reason }, { rejectWithValue }) => {
    try {
      const res = await taskService.closeTask(id, { reason });
      return res.data.task;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const deleteTask = createAsyncThunk('tasks/delete', async (id, { rejectWithValue }) => {
  try {
    await taskService.deleteTask(id);
    return id;
  } catch (err) {
    return rejectWithValue(err.message);
  }
});

export const fetchTaskComments = createAsyncThunk(
  'tasks/fetchComments',
  async (taskId, { rejectWithValue }) => {
    try {
      const res = await taskService.listComments(taskId);
      return { taskId, comments: res.data.comments };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const addTaskComment = createAsyncThunk(
  'tasks/addComment',
  async ({ taskId, comment }, { rejectWithValue }) => {
    try {
      const res = await taskService.addComment(taskId, comment);
      return { taskId, comment: res.data.comment };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

const tasksSlice = createSlice({
  name: 'tasks',
  initialState: {
    items: [],
    counts: {
      ongoing: 0,
      approval: 0,
      overdue: 0,
      today: 0,
      upcoming: 0,
      completed: 0,
      notdone: 0,
      closed: 0,
    },
    assignees: [],
    permissions: {
      canCreate: false,
      canAssignOthers: false,
      canApprove: false,
      canClose: false,
      isSuperAdmin: false,
    },
    board: { todo: [], upcoming: [], approval: [], done: [] },
    dailyBoard: { date: '', today: '', allDepartments: [], members: [], permissions: {} },
    calendar: { month: '', tasks: [] },
    commentsByTask: {},
    requests: {},
    loading: false,
    saving: false,
    error: null,
  },
  reducers: {
    clearTasksError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTaskWorkspace.pending, (state, action) => {
        state.requests.workspace = action.meta.requestId;
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTaskWorkspace.fulfilled, (state, action) => {
        if (state.requests.workspace !== action.meta.requestId) return;
        delete state.requests.workspace;
        state.loading = Object.keys(state.requests).length > 0;
        state.items = action.payload.tasks || [];
        state.counts = action.payload.counts || state.counts;
        state.assignees = action.payload.assignees || [];
        state.permissions = action.payload.permissions || state.permissions;
      })
      .addCase(fetchTaskWorkspace.rejected, (state, action) => {
        if (state.requests.workspace !== action.meta.requestId) return;
        delete state.requests.workspace;
        state.loading = Object.keys(state.requests).length > 0;
        state.error = action.payload;
      })
      .addCase(fetchDailyBoard.pending, (state, action) => {
        state.requests.dailyBoard = action.meta.requestId;
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDailyBoard.fulfilled, (state, action) => {
        if (state.requests.dailyBoard !== action.meta.requestId) return;
        delete state.requests.dailyBoard;
        state.loading = Object.keys(state.requests).length > 0;
        state.dailyBoard = action.payload;
        if (action.payload?.permissions) {
          state.permissions = action.payload.permissions;
        }
      })
      .addCase(fetchDailyBoard.rejected, (state, action) => {
        if (state.requests.dailyBoard !== action.meta.requestId) return;
        delete state.requests.dailyBoard;
        state.loading = Object.keys(state.requests).length > 0;
        state.error = action.payload;
      })
      .addCase(fetchTaskBoard.pending, (state, action) => {
        state.requests.board = action.meta.requestId;
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTaskBoard.fulfilled, (state, action) => {
        if (state.requests.board !== action.meta.requestId) return;
        delete state.requests.board;
        state.loading = Object.keys(state.requests).length > 0;
        state.board = action.payload || { todo: [], upcoming: [], approval: [], done: [] };
      })
      .addCase(fetchTaskBoard.rejected, (state, action) => {
        if (state.requests.board !== action.meta.requestId) return;
        delete state.requests.board;
        state.loading = Object.keys(state.requests).length > 0;
        state.error = action.payload;
      })
      .addCase(fetchTaskCalendar.pending, (state, action) => {
        state.requests.calendar = action.meta.requestId;
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTaskCalendar.fulfilled, (state, action) => {
        if (state.requests.calendar !== action.meta.requestId) return;
        delete state.requests.calendar;
        state.loading = Object.keys(state.requests).length > 0;
        state.calendar = action.payload || { month: '', tasks: [] };
      })
      .addCase(fetchTaskCalendar.rejected, (state, action) => {
        if (state.requests.calendar !== action.meta.requestId) return;
        delete state.requests.calendar;
        state.loading = Object.keys(state.requests).length > 0;
        state.error = action.payload;
      })
      .addCase(createTasks.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(createTasks.fulfilled, (state) => {
        state.saving = false;
      })
      .addCase(createTasks.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload;
      })
      .addCase(completeTask.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(completeTask.fulfilled, (state) => {
        state.saving = false;
      })
      .addCase(completeTask.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload;
      })
      .addCase(reviewTask.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(reviewTask.fulfilled, (state) => {
        state.saving = false;
      })
      .addCase(reviewTask.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload;
      })
      .addCase(closeTask.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(closeTask.fulfilled, (state) => {
        state.saving = false;
      })
      .addCase(closeTask.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload;
      })
      .addCase(deleteTask.rejected, (state, action) => {
        state.error = action.payload;
      })
      .addCase(fetchTaskComments.fulfilled, (state, action) => {
        state.commentsByTask[action.payload.taskId] = action.payload.comments;
      })
      .addCase(addTaskComment.fulfilled, (state, action) => {
        const list = state.commentsByTask[action.payload.taskId] || [];
        state.commentsByTask[action.payload.taskId] = [...list, action.payload.comment];
        const item = state.items.find((t) => t.id === action.payload.taskId);
        if (item) item.commentsCount = (item.commentsCount || 0) + 1;
      });
  },
});

export const { clearTasksError } = tasksSlice.actions;
export default tasksSlice.reducer;

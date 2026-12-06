const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const taskService = require('../services/task.service');

const listWorkspace = asyncHandler(async (req, res) => {
  const data = await taskService.listWorkspace(req.user.companyId, req.user, req.query);
  return sendSuccess(res, data);
});

const getDailyBoard = asyncHandler(async (req, res) => {
  const data = await taskService.getDailyBoard(req.user.companyId, req.user, req.query);
  return sendSuccess(res, data);
});

const getOldPending = asyncHandler(async (req, res) => {
  const data = await taskService.getOldPendingTasks(req.user.companyId, req.user, req.query);
  return sendSuccess(res, data);
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.user.companyId, req.user, req.params.id, req.body);
  return sendSuccess(res, { task }, 'Task updated.');
});

const getBoard = asyncHandler(async (req, res) => {
  const board = await taskService.getBoardData(req.user.companyId, req.user, req.query);
  return sendSuccess(res, { board });
});

const getCalendar = asyncHandler(async (req, res) => {
  const data = await taskService.getCalendarData(
    req.user.companyId,
    req.user,
    req.query.month,
    req.query
  );
  return sendSuccess(res, data);
});

const createTasks = asyncHandler(async (req, res) => {
  const result = await taskService.createTasks(req.user.companyId, req.user, req.body, req.files);
  return sendCreated(
    res,
    result,
    result.count === 1
      ? 'Task created successfully.'
      : `${result.count} tasks created successfully.`
  );
});

const completeTask = asyncHandler(async (req, res) => {
  const task = await taskService.completeTask(
    req.user.companyId,
    req.user,
    req.params.id,
    req.body,
    req.files
  );
  return sendSuccess(res, { task }, 'Task updated.');
});

const reviewTask = asyncHandler(async (req, res) => {
  const task = await taskService.reviewTask(req.user.companyId, req.user, req.params.id, req.body);
  return sendSuccess(res, { task }, 'Task review recorded.');
});

const closeTask = asyncHandler(async (req, res) => {
  const task = await taskService.closeTask(req.user.companyId, req.user, req.params.id, req.body);
  return sendSuccess(res, { task }, 'Task closed.');
});

const deleteTask = asyncHandler(async (req, res) => {
  const result = await taskService.deleteTasks(req.user.companyId, req.user, [req.params.id]);
  return sendSuccess(res, result, 'Task deleted.');
});

const bulkDeleteTasks = asyncHandler(async (req, res) => {
  const result = await taskService.deleteTasks(req.user.companyId, req.user, req.body.taskIds);
  return sendSuccess(res, result, `${result.deletedIds.length} task(s) deleted.`);
});

const listComments = asyncHandler(async (req, res) => {
  const comments = await taskService.listComments(req.user.companyId, req.user, req.params.id);
  return sendSuccess(res, { comments });
});

const addComment = asyncHandler(async (req, res) => {
  const comment = await taskService.addComment(
    req.user.companyId,
    req.user,
    req.params.id,
    req.body
  );
  return sendCreated(res, { comment }, 'Comment added.');
});

const listImages = asyncHandler(async (req, res) =>
  sendSuccess(res, {
    images: await taskService.listImages(req.user.companyId, req.user, req.params.id),
  })
);

module.exports = {
  listImages,
  listWorkspace,
  getDailyBoard,
  getOldPending,
  getBoard,
  getCalendar,
  createTasks,
  updateTask,
  completeTask,
  reviewTask,
  closeTask,
  deleteTask,
  bulkDeleteTasks,
  listComments,
  addComment,
};

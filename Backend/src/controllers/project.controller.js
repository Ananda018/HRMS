const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const projectService = require('../services/project.service');

const listProjects = asyncHandler(async (req, res) => {
  const projects = await projectService.listProjects(req.user.companyId, req.query);
  return sendSuccess(res, { projects });
});

const getProject = asyncHandler(async (req, res) => {
  const project = await projectService.getProjectById(req.user.companyId, req.params.id);
  return sendSuccess(res, { project });
});

const getProjectBookingInfo = asyncHandler(async (req, res) => {
  const bookingInfo = await projectService.getProjectBookingInfo(req.user.companyId, req.params.id);
  return sendSuccess(res, bookingInfo);
});

const createProject = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.user.companyId, req.user.id, req.body);
  return sendCreated(res, { project }, 'Project created successfully.');
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.user.companyId, req.params.id, req.body);
  return sendSuccess(res, { project }, 'Project updated successfully.');
});

const deleteProject = asyncHandler(async (req, res) => {
  const data = await projectService.deleteProject(req.user.companyId, req.params.id);
  return sendSuccess(res, data, 'Project deleted.');
});

const getTaskBoard = asyncHandler(async (req, res) => {
  const board = await projectService.getProjectTaskBoard(req.user.companyId, req.query);
  return sendSuccess(res, board);
});

const listProjectTasks = asyncHandler(async (req, res) => {
  const data = await projectService.listProjectTasks(
    req.user.companyId,
    req.params.projectId,
    req.query.month
  );
  return sendSuccess(res, data);
});

const getProjectTasksForDropdown = asyncHandler(async (req, res) => {
  const data = await projectService.getProjectTasksForDropdown(
    req.user.companyId,
    req.params.projectId,
    req.query
  );
  return sendSuccess(res, data);
});

const createProjectTask = asyncHandler(async (req, res) => {
  const task = await projectService.createProjectTask(
    req.user.companyId,
    req.params.projectId,
    req.user.id,
    req.body
  );
  return sendCreated(res, { task }, 'Task added to project list.');
});

const updateProjectTask = asyncHandler(async (req, res) => {
  const task = await projectService.updateProjectTask(req.user.companyId, req.params.taskId, req.body);
  return sendSuccess(res, { task }, 'Project task updated.');
});

const deleteProjectTask = asyncHandler(async (req, res) => {
  const data = await projectService.deleteProjectTask(req.user.companyId, req.params.taskId);
  return sendSuccess(res, data, 'Project task removed.');
});

module.exports = {
  listProjects,
  getProject,
  getProjectBookingInfo,
  createProject,
  updateProject,
  deleteProject,
  getTaskBoard,
  listProjectTasks,
  getProjectTasksForDropdown,
  createProjectTask,
  updateProjectTask,
  deleteProjectTask,
};

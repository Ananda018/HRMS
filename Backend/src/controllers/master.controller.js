const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const masterService = require('../services/master.service');

const getDropdownBootstrap = asyncHandler(async (req, res) => {
  const data = await masterService.getAllDropdownMasters(req.user.companyId);
  return sendSuccess(res, data);
});

const listProjectStatuses = asyncHandler(async (req, res) => {
  const items = await masterService.listProjectStatuses(req.user.companyId);
  return sendSuccess(res, { items });
});

const createProjectStatus = asyncHandler(async (req, res) => {
  const item = await masterService.createProjectStatus(req.user.companyId, req.body);
  return sendCreated(res, { item }, 'Project status created.');
});

const updateProjectStatus = asyncHandler(async (req, res) => {
  const item = await masterService.updateProjectStatus(req.user.companyId, req.params.id, req.body);
  return sendSuccess(res, { item }, 'Project status updated.');
});

const deleteProjectStatus = asyncHandler(async (req, res) => {
  const data = await masterService.deleteProjectStatus(req.user.companyId, req.params.id);
  return sendSuccess(res, data, 'Project status deleted.');
});

const listEffortTypes = asyncHandler(async (req, res) => {
  const items = await masterService.listEffortTypes(req.user.companyId);
  return sendSuccess(res, { items });
});

const createEffortType = asyncHandler(async (req, res) => {
  const item = await masterService.createEffortType(req.user.companyId, req.body);
  return sendCreated(res, { item }, 'Effort type created.');
});

const updateEffortType = asyncHandler(async (req, res) => {
  const item = await masterService.updateEffortType(req.user.companyId, req.params.id, req.body);
  return sendSuccess(res, { item }, 'Effort type updated.');
});

const deleteEffortType = asyncHandler(async (req, res) => {
  const data = await masterService.deleteEffortType(req.user.companyId, req.params.id);
  return sendSuccess(res, data, 'Effort type deleted.');
});

const listWorkStatuses = asyncHandler(async (req, res) => {
  const items = await masterService.listWorkStatuses(req.user.companyId);
  return sendSuccess(res, { items });
});

const createWorkStatus = asyncHandler(async (req, res) => {
  const item = await masterService.createWorkStatus(req.user.companyId, req.body);
  return sendCreated(res, { item }, 'Work status created.');
});

const updateWorkStatus = asyncHandler(async (req, res) => {
  const item = await masterService.updateWorkStatus(req.user.companyId, req.params.id, req.body);
  return sendSuccess(res, { item }, 'Work status updated.');
});

const deleteWorkStatus = asyncHandler(async (req, res) => {
  const data = await masterService.deleteWorkStatus(req.user.companyId, req.params.id);
  return sendSuccess(res, data, 'Work status deleted.');
});

module.exports = {
  getDropdownBootstrap,
  listProjectStatuses,
  createProjectStatus,
  updateProjectStatus,
  deleteProjectStatus,
  listEffortTypes,
  createEffortType,
  updateEffortType,
  deleteEffortType,
  listWorkStatuses,
  createWorkStatus,
  updateWorkStatus,
  deleteWorkStatus,
};

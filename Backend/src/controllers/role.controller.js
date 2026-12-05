const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const roleService = require('../services/role.service');

const listRoles = asyncHandler(async (req, res) => {
  const data = await roleService.listRoles(req.user.companyId);
  return sendSuccess(res, data);
});

const createRole = asyncHandler(async (req, res) => {
  const role = await roleService.createRole(req.user.companyId, req.body);
  return sendCreated(res, { role }, 'Role created successfully.');
});

const updateRole = asyncHandler(async (req, res) => {
  const role = await roleService.updateRole(req.user.companyId, req.params.id, req.body);
  return sendSuccess(res, { role }, 'Role updated successfully.');
});

const deleteRole = asyncHandler(async (req, res) => {
  const result = await roleService.deleteRole(req.user.companyId, req.params.id);
  return sendSuccess(res, result, 'Role deleted successfully.');
});

module.exports = {
  listRoles,
  createRole,
  updateRole,
  deleteRole,
};

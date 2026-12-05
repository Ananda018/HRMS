const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const userService = require('../services/user.service');

const listUsers = asyncHandler(async (req, res) => {
  const users = await userService.listUsers(req.user.companyId);
  return sendSuccess(res, { users });
});

const listRoles = asyncHandler(async (req, res) => {
  const roles = await userService.listRoles(req.user.companyId);
  return sendSuccess(res, { roles });
});

const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.user.companyId, req.body);
  return sendCreated(res, { user }, 'Employee created successfully.');
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(req.user.companyId, req.user.id, req.params.id, req.body);
  return sendSuccess(res, { user }, 'Employee updated successfully.');
});

const deleteUser = asyncHandler(async (req, res) => {
  const result = await userService.deleteUser(req.user.companyId, req.user.id, req.params.id);
  return sendSuccess(res, result, 'Employee deleted successfully.');
});

module.exports = {
  listUsers,
  listRoles,
  createUser,
  updateUser,
  deleteUser,
};

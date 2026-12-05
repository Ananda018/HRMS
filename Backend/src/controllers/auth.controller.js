const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const authService = require('../services/auth.service');

const registerCompany = asyncHandler(async (req, res) => {
  const result = await authService.registerCompany(req.body);
  return sendCreated(res, result, 'Company workspace created successfully.');
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  return sendSuccess(res, result, 'Logged in successfully.');
});

const me = asyncHandler(async (req, res) => {
  return sendSuccess(res, { user: req.user }, 'Session active.');
});

const updateMe = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.user.companyId, req.user.id, req.body);
  return sendSuccess(res, { user }, 'Profile updated successfully.');
});

module.exports = {
  registerCompany,
  login,
  me,
  updateMe,
};

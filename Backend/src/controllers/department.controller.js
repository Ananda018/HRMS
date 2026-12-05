const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const departmentService = require('../services/department.service');

const listDepartments = asyncHandler(async (req, res) => {
  const departments = await departmentService.listDepartments(req.user.companyId);
  return sendSuccess(res, { departments });
});

const createDepartment = asyncHandler(async (req, res) => {
  const department = await departmentService.createDepartment(req.user.companyId, req.body);
  return sendCreated(res, { department }, 'Department created successfully.');
});

module.exports = {
  listDepartments,
  createDepartment,
};

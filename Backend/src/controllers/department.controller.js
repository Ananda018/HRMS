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

const updateDepartment = asyncHandler(async (req, res) => {
  const department = await departmentService.updateDepartment(
    req.user.companyId,
    Number(req.params.id),
    req.body
  );
  return sendSuccess(res, { department }, 'Department updated successfully.');
});

const deleteDepartment = asyncHandler(async (req, res) => {
  const result = await departmentService.deleteDepartment(req.user.companyId, Number(req.params.id));
  return sendSuccess(res, result, 'Department deleted successfully.');
});

module.exports = {
  listDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
};

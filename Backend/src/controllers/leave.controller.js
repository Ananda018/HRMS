const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const leaveService = require('../services/leave.service');

// Settings
const getSettings = asyncHandler(async (req, res) => {
  const settings = await leaveService.getLeaveSettings(req.user.companyId);
  return sendSuccess(res, { settings });
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await leaveService.updateLeaveSettings(req.user.companyId, req.body);
  return sendSuccess(res, { settings }, 'Leave settings updated.');
});

// Holidays
const listHolidays = asyncHandler(async (req, res) => {
  const holidays = await leaveService.listHolidays(req.user.companyId, req.query.fyId);
  return sendSuccess(res, { holidays });
});

const createHoliday = asyncHandler(async (req, res) => {
  const holiday = await leaveService.createHoliday(req.user.companyId, req.body);
  return sendCreated(res, { holiday }, 'Holiday added successfully.');
});

const updateHoliday = asyncHandler(async (req, res) => {
  const holiday = await leaveService.updateHoliday(req.user.companyId, req.params.id, req.body);
  return sendSuccess(res, { holiday }, 'Holiday updated successfully.');
});

const deleteHoliday = asyncHandler(async (req, res) => {
  const data = await leaveService.deleteHoliday(req.user.companyId, req.params.id);
  return sendSuccess(res, data, 'Holiday removed.');
});

// Leave Types & FY Policies
const listTypesWithPolicies = asyncHandler(async (req, res) => {
  const data = await leaveService.listLeaveTypesWithPolicies(req.user.companyId, req.query.fyId);
  return sendSuccess(res, data);
});

const createLeaveType = asyncHandler(async (req, res) => {
  const data = await leaveService.createLeaveType(req.user.companyId, req.body);
  return sendCreated(res, data, 'Leave type added.');
});

const updateLeaveType = asyncHandler(async (req, res) => {
  const data = await leaveService.updateLeaveType(req.user.companyId, req.params.id, req.body);
  return sendSuccess(res, data, 'Leave type updated.');
});

const deleteLeaveType = asyncHandler(async (req, res) => {
  const data = await leaveService.deleteLeaveType(req.user.companyId, req.params.id);
  return sendSuccess(res, data, 'Leave type deleted.');
});

const saveFyPolicy = asyncHandler(async (req, res) => {
  const data = await leaveService.saveFyPolicy(req.user.companyId, req.body);
  return sendSuccess(res, data, 'FY policy saved and balances synced.');
});

// Apply & My History
const getApplyOverview = asyncHandler(async (req, res) => {
  const data = await leaveService.getApplyOverview(req.user.companyId, req.user.id);
  return sendSuccess(res, data);
});

const applyLeave = asyncHandler(async (req, res) => {
  const data = await leaveService.applyLeave(req.user.companyId, req.user.id, req.body);
  return sendCreated(res, data, 'Leave application submitted successfully.');
});

const getMyHistory = asyncHandler(async (req, res) => {
  const data = await leaveService.listMyHistory(req.user.companyId, req.user.id);
  return sendSuccess(res, data);
});

const cancelLeave = asyncHandler(async (req, res) => {
  const data = await leaveService.cancelOwnLeave(req.user.companyId, req.user.id, req.params.id);
  return sendSuccess(res, data, 'Leave request cancelled.');
});

const requestWithdraw = asyncHandler(async (req, res) => {
  const data = await leaveService.requestWithdraw(
    req.user.companyId,
    req.user.id,
    req.params.id,
    req.body.reason
  );
  const msg =
    data.status === 'withdrawn'
      ? 'Leave withdrawn successfully.'
      : 'Leave withdraw request submitted.';
  return sendSuccess(res, data, msg);
});

// Team Requests & Approvals
const listTeamRequests = asyncHandler(async (req, res) => {
  const data = await leaveService.listTeamRequests(req.user.companyId, req.user);
  return sendSuccess(res, data);
});

const approveLeave = asyncHandler(async (req, res) => {
  const data = await leaveService.decideLeave(req.user.companyId, req.user, req.params.id, 'approve');
  return sendSuccess(res, data, 'Leave request approved.');
});

const rejectLeave = asyncHandler(async (req, res) => {
  const data = await leaveService.decideLeave(
    req.user.companyId,
    req.user,
    req.params.id,
    'reject',
    req.body.reason
  );
  return sendSuccess(res, data, 'Leave request rejected.');
});

const bulkAction = asyncHandler(async (req, res) => {
  const data = await leaveService.bulkDecideLeaves(req.user.companyId, req.user, req.body);
  return sendSuccess(res, data, `${data.processed} leave request(s) processed.`);
});

const approveWithdraw = asyncHandler(async (req, res) => {
  const data = await leaveService.decideWithdraw(req.user.companyId, req.user, req.params.id, 'approve');
  return sendSuccess(res, data, 'Leave withdraw request approved.');
});

const rejectWithdraw = asyncHandler(async (req, res) => {
  const data = await leaveService.decideWithdraw(
    req.user.companyId,
    req.user,
    req.params.id,
    'reject',
    req.body.reason
  );
  return sendSuccess(res, data, 'Leave withdraw request rejected.');
});

const adminWithdraw = asyncHandler(async (req, res) => {
  const data = await leaveService.adminForceWithdraw(
    req.user.companyId,
    req.user,
    req.params.id,
    req.body.reason
  );
  return sendSuccess(res, data, 'Approved leave withdrawn successfully.');
});

// Balances
const getBalanceMatrix = asyncHandler(async (req, res) => {
  const data = await leaveService.getLeaveBalanceMatrix(req.user.companyId, req.query.fyId);
  return sendSuccess(res, data);
});

const adjustBalance = asyncHandler(async (req, res) => {
  const data = await leaveService.adjustBalance(req.user.companyId, req.user, req.body);
  return sendSuccess(res, data, 'Leave balance adjusted.');
});

const bulkAdjustBalances = asyncHandler(async (req, res) => {
  const data = await leaveService.bulkAdjustBalances(req.user.companyId, req.user, req.body);
  return sendSuccess(res, data, `${data.count} balance record(s) adjusted.`);
});

const getBalanceLogs = asyncHandler(async (req, res) => {
  const logs = await leaveService.getBalanceLogs(req.user.companyId, req.params.userId);
  return sendSuccess(res, { logs });
});

// Calendar
const getCalendar = asyncHandler(async (req, res) => {
  const calendar = await leaveService.getLeaveCalendar(req.user.companyId, req.query.month);
  return sendSuccess(res, calendar);
});

module.exports = {
  getSettings,
  updateSettings,
  listHolidays,
  createHoliday,
  updateHoliday,
  deleteHoliday,
  listTypesWithPolicies,
  createLeaveType,
  updateLeaveType,
  deleteLeaveType,
  saveFyPolicy,
  getApplyOverview,
  applyLeave,
  getMyHistory,
  cancelLeave,
  requestWithdraw,
  listTeamRequests,
  approveLeave,
  rejectLeave,
  bulkAction,
  approveWithdraw,
  rejectWithdraw,
  adminWithdraw,
  getBalanceMatrix,
  adjustBalance,
  bulkAdjustBalances,
  getBalanceLogs,
  getCalendar,
};

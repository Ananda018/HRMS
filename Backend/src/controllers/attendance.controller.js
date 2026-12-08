const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const attendanceService = require('../services/attendance.service');

const getProfile = asyncHandler(async (req, res) => {
  const profile = await attendanceService.getAttendanceProfile(
    req.user.companyId,
    req.user.id,
    req.user
  );
  return sendSuccess(res, { profile });
});

const listEmployees = asyncHandler(async (req, res) => {
  const employees = await attendanceService.listAttendanceEmployees(req.user.companyId);
  return sendSuccess(res, { employees });
});

const listShifts = asyncHandler(async (req, res) => {
  const shifts = await attendanceService.listShifts(req.user.companyId);
  return sendSuccess(res, { shifts });
});

const createShift = asyncHandler(async (req, res) => {
  const shift = await attendanceService.createShift(req.user.companyId, req.body);
  return sendSuccess(res, { shift }, 'Shift created successfully.', 201);
});

const updateShift = asyncHandler(async (req, res) => {
  const shift = await attendanceService.updateShift(req.user.companyId, Number(req.params.id), req.body);
  return sendSuccess(res, { shift }, 'Shift updated successfully.');
});

const deleteShift = asyncHandler(async (req, res) => {
  const result = await attendanceService.deleteShift(req.user.companyId, Number(req.params.id));
  return sendSuccess(res, result, 'Shift deleted successfully.');
});

const listWeekoffPolicies = asyncHandler(async (req, res) => {
  const policies = await attendanceService.listWeekoffPolicies(req.user.companyId);
  return sendSuccess(res, { policies });
});

const createWeekoffPolicy = asyncHandler(async (req, res) => {
  const policy = await attendanceService.createWeekoffPolicy(req.user.companyId, req.body);
  return sendSuccess(res, { policy }, 'Week-off policy created successfully.', 201);
});

const updateWeekoffPolicy = asyncHandler(async (req, res) => {
  const policy = await attendanceService.updateWeekoffPolicy(
    req.user.companyId,
    Number(req.params.id),
    req.body
  );
  return sendSuccess(res, { policy }, 'Week-off policy updated successfully.');
});

const deleteWeekoffPolicy = asyncHandler(async (req, res) => {
  const result = await attendanceService.deleteWeekoffPolicy(
    req.user.companyId,
    Number(req.params.id)
  );
  return sendSuccess(res, result, 'Week-off policy deleted successfully.');
});

const assignWeekoffPolicy = asyncHandler(async (req, res) => {
  const result = await attendanceService.bulkAssignWeekoffPolicy(req.user.companyId, req.body);
  return sendSuccess(res, result, 'Week-off policy assigned successfully.');
});

const updateSettings = asyncHandler(async (req, res) => {
  await attendanceService.updateAttendanceSettings(req.user.companyId, req.body);
  const profile = await attendanceService.getAttendanceProfile(
    req.user.companyId,
    req.user.id,
    req.user
  );
  return sendSuccess(res, { profile }, 'Attendance settings saved.');
});

const checkDistance = asyncHandler(async (req, res) => {
  const result = await attendanceService.checkGeolocationDistance(
    req.user.companyId,
    req.user.id,
    req.body
  );
  return sendSuccess(res, result, result.message);
});

const markAttendance = asyncHandler(async (req, res) => {
  const result = await attendanceService.markAttendance(
    req.user.companyId,
    req.user.id,
    req.body,
    req.file
  );
  return sendSuccess(res, result, result.message);
});

const getDayAttendance = asyncHandler(async (req, res) => {
  const targetUserId = req.query.userId || req.user.id;
  const data = await attendanceService.getSingleDayAttendance(
    req.user.companyId,
    req.user,
    targetUserId,
    req.query.date
  );
  return sendSuccess(res, data);
});

const getMonthAttendance = asyncHandler(async (req, res) => {
  const targetUserId = req.query.userId || req.user.id;
  const data = await attendanceService.getMonthAttendance(
    req.user.companyId,
    req.user,
    targetUserId,
    req.query.month
  );
  return sendSuccess(res, data);
});

const getAttendanceReport = asyncHandler(async (req, res) => {
  const data = await attendanceService.getAttendanceReport(req.user.companyId, {
    reportType: req.query.reportType || 'today_report',
    month: req.query.month,
    date: req.query.date,
    search: req.query.search,
  });
  return sendSuccess(res, data);
});

const saveNote = asyncHandler(async (req, res) => {
  const result = await attendanceService.saveDayNote(
    req.user.companyId,
    req.user.id,
    req.body
  );
  return sendSuccess(res, result, 'Note saved successfully.');
});

const streamImage = asyncHandler(async (req, res) => {
  const filePath = await attendanceService.resolveAttendanceImagePath(
    req.user.companyId,
    req.user,
    req.params.id,
    req.params.side
  );
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  return res.sendFile(filePath);
});

module.exports = {
  getProfile,
  listEmployees,
  listShifts,
  createShift,
  updateShift,
  deleteShift,
  listWeekoffPolicies,
  createWeekoffPolicy,
  updateWeekoffPolicy,
  deleteWeekoffPolicy,
  assignWeekoffPolicy,
  updateSettings,
  checkDistance,
  markAttendance,
  getDayAttendance,
  getMonthAttendance,
  getAttendanceReport,
  saveNote,
  streamImage,
};

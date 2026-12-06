const express = require('express');
const leaveController = require('../controllers/leave.controller');
const { authenticate, authorize, authorizeAny } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  createLeaveTypeSchema,
  updateLeaveTypeSchema,
  saveFyPolicySchema,
  updateLeaveSettingsSchema,
  applyLeaveSchema,
  rejectLeaveSchema,
  withdrawLeaveSchema,
  bulkLeaveActionSchema,
  adjustBalanceSchema,
  bulkAdjustBalancesSchema,
  createHolidaySchema,
  updateHolidaySchema,
} = require('../validators/leave.validator');

const router = express.Router();

router.use(authenticate);

// Employee Apply & Own History
router.get('/apply-overview', authorize('leaves', 'apply'), leaveController.getApplyOverview);
router.post('/apply', authorize('leaves', 'apply'), validate(applyLeaveSchema), leaveController.applyLeave);
router.get('/my-history', authorize('leaves', 'apply'), leaveController.getMyHistory);
router.post('/:id/cancel', authorize('leaves', 'apply'), leaveController.cancelLeave);
router.post('/:id/withdraw', authorize('leaves', 'apply'), validate(withdrawLeaveSchema), leaveController.requestWithdraw);

// Leave Calendar (available to any employee with leave access)
router.get('/calendar', leaveController.getCalendar);

// Holidays
router.get('/holidays', leaveController.listHolidays);
router.post('/holidays', authorize('leaves', 'manage_types'), validate(createHolidaySchema), leaveController.createHoliday);
router.patch('/holidays/:id', authorize('leaves', 'manage_types'), validate(updateHolidaySchema), leaveController.updateHoliday);
router.delete('/holidays/:id', authorize('leaves', 'manage_types'), leaveController.deleteHoliday);

// Leave Types, FY Policies & Company Leave Settings
router.get('/settings', leaveController.getSettings);
router.patch('/settings', authorize('leaves', 'manage_types'), validate(updateLeaveSettingsSchema), leaveController.updateSettings);
router.get('/types', leaveController.listTypesWithPolicies);
router.post('/types', authorize('leaves', 'manage_types'), validate(createLeaveTypeSchema), leaveController.createLeaveType);
router.patch('/types/:id', authorize('leaves', 'manage_types'), validate(updateLeaveTypeSchema), leaveController.updateLeaveType);
router.delete('/types/:id', authorize('leaves', 'manage_types'), leaveController.deleteLeaveType);
router.post('/policies', authorize('leaves', 'manage_types'), validate(saveFyPolicySchema), leaveController.saveFyPolicy);

// Team Leave Requests & Approvals
router.get('/requests', authorizeAny('leaves', ['view_team', 'approve']), leaveController.listTeamRequests);
router.post('/requests/bulk', authorize('leaves', 'approve'), validate(bulkLeaveActionSchema), leaveController.bulkAction);
router.post('/requests/:id/approve', authorize('leaves', 'approve'), leaveController.approveLeave);
router.post('/requests/:id/reject', authorize('leaves', 'approve'), validate(rejectLeaveSchema), leaveController.rejectLeave);
router.post('/requests/:id/approve-withdraw', authorize('leaves', 'approve'), leaveController.approveWithdraw);
router.post('/requests/:id/reject-withdraw', authorize('leaves', 'approve'), validate(rejectLeaveSchema), leaveController.rejectWithdraw);
router.post('/requests/:id/admin-withdraw', authorize('leaves', 'approve'), validate(withdrawLeaveSchema), leaveController.adminWithdraw);

// Leave Balances & Adjustments
router.get('/balances', authorize('leaves', 'manage_balances'), leaveController.getBalanceMatrix);
router.post('/balances/adjust', authorize('leaves', 'manage_balances'), validate(adjustBalanceSchema), leaveController.adjustBalance);
router.post('/balances/bulk-adjust', authorize('leaves', 'manage_balances'), validate(bulkAdjustBalancesSchema), leaveController.bulkAdjustBalances);
router.get('/balances/logs/:userId', authorize('leaves', 'manage_balances'), leaveController.getBalanceLogs);

module.exports = router;

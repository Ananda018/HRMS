const express = require('express');
const { authenticate, authorize, authorizeAny } = require('../middlewares/auth.middleware');
const { authenticateImageStream } = require('../middlewares/desktopAuth.middleware');
const attendanceUpload = require('../middlewares/attendanceUpload.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  checkDistanceSchema,
  markAttendanceSchema,
  saveNoteSchema,
  updateAttendanceSettingsSchema,
  createShiftSchema,
  updateShiftSchema,
  createWeekoffPolicySchema,
  updateWeekoffPolicySchema,
  assignWeekoffPolicySchema,
} = require('../validators/attendance.validator');
const attendanceController = require('../controllers/attendance.controller');

const router = express.Router();

router.get('/image/:id/:side', authenticateImageStream, attendanceController.streamImage);

router.use(authenticate);

router.get('/profile', attendanceController.getProfile);
router.get('/employees', authorize('attendance', 'view_team'), attendanceController.listEmployees);
router.get(
  '/shifts',
  authorizeAny('attendance', ['view_own', 'view_team', 'manage_settings']),
  attendanceController.listShifts
);
router.post(
  '/shifts',
  authorize('attendance', 'manage_settings'),
  validate(createShiftSchema),
  attendanceController.createShift
);
router.put(
  '/shifts/:id',
  authorize('attendance', 'manage_settings'),
  validate(updateShiftSchema),
  attendanceController.updateShift
);
router.delete(
  '/shifts/:id',
  authorize('attendance', 'manage_settings'),
  attendanceController.deleteShift
);
router.get(
  '/weekoff-policies',
  authorizeAny('attendance', ['view_own', 'view_team', 'manage_settings']),
  attendanceController.listWeekoffPolicies
);
router.post(
  '/weekoff-policies',
  authorize('attendance', 'manage_settings'),
  validate(createWeekoffPolicySchema),
  attendanceController.createWeekoffPolicy
);
router.put(
  '/weekoff-policies/:id',
  authorize('attendance', 'manage_settings'),
  validate(updateWeekoffPolicySchema),
  attendanceController.updateWeekoffPolicy
);
router.delete(
  '/weekoff-policies/:id',
  authorize('attendance', 'manage_settings'),
  attendanceController.deleteWeekoffPolicy
);
router.post(
  '/weekoff-policies/assign',
  authorize('attendance', 'manage_settings'),
  validate(assignWeekoffPolicySchema),
  attendanceController.assignWeekoffPolicy
);
router.put(
  '/settings',
  authorize('attendance', 'manage_settings'),
  validate(updateAttendanceSettingsSchema),
  attendanceController.updateSettings
);
router.post(
  '/check-distance',
  authorize('attendance', 'mark'),
  validate(checkDistanceSchema),
  attendanceController.checkDistance
);
router.post(
  '/mark',
  authorize('attendance', 'mark'),
  attendanceUpload,
  validate(markAttendanceSchema),
  attendanceController.markAttendance
);
router.get(
  '/day',
  authorizeAny('attendance', ['view_own', 'mark', 'view_team']),
  attendanceController.getDayAttendance
);
router.get(
  '/month',
  authorizeAny('attendance', ['view_own', 'mark', 'view_team']),
  attendanceController.getMonthAttendance
);
router.get(
  '/report',
  authorize('attendance', 'view_team'),
  attendanceController.getAttendanceReport
);
router.post(
  '/note',
  authorizeAny('attendance', ['view_own', 'mark', 'view_team']),
  validate(saveNoteSchema),
  attendanceController.saveNote
);

module.exports = router;

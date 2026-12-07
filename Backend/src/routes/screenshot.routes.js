const express = require('express');
const { authenticate, authorize, authorizeAny } = require('../middlewares/auth.middleware');
const { authenticateImageStream } = require('../middlewares/desktopAuth.middleware');
const validate = require('../middlewares/validate.middleware');
const { updateScreenshotSettingsSchema } = require('../validators/screenshot.validator');
const screenshotController = require('../controllers/screenshot.controller');

const router = express.Router();

router.get('/image/:id', authenticateImageStream, screenshotController.streamImage);

router.use(authenticate);

router.get(
  '/settings',
  authorizeAny('screenshots', ['manage_settings', 'view_report', 'view_own', 'view_team']),
  screenshotController.getSettings
);

router.put(
  '/settings',
  authorize('screenshots', 'manage_settings'),
  validate(updateScreenshotSettingsSchema),
  screenshotController.updateSettings
);

router.get(
  '/report',
  authorize('screenshots', 'view_report'),
  screenshotController.getReport
);

router.get(
  '/my',
  authorizeAny('screenshots', ['view_own', 'view_team', 'view_report']),
  screenshotController.getMyScreenshots
);

router.get(
  '/user/:userId',
  authorizeAny('screenshots', ['view_own', 'view_team', 'view_report']),
  screenshotController.getUserScreenshots
);

module.exports = router;

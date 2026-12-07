const express = require('express');
const validate = require('../middlewares/validate.middleware');
const { desktopSignInSchema } = require('../validators/screenshot.validator');
const { verifyDesktopKey, authenticateDesktop } = require('../middlewares/desktopAuth.middleware');
const screenshotUpload = require('../middlewares/screenshotUpload.middleware');
const screenshotController = require('../controllers/screenshot.controller');

const router = express.Router();

router.post(
  '/signin',
  verifyDesktopKey,
  validate(desktopSignInSchema),
  screenshotController.desktopSignIn
);

router.post('/screenshot/settings', authenticateDesktop, screenshotController.desktopSettings);

router.post(
  '/screenshot/upload',
  authenticateDesktop,
  screenshotUpload,
  screenshotController.desktopUpload
);

module.exports = router;

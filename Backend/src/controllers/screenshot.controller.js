const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const screenshotService = require('../services/screenshot.service');

/**
 * Desktop Agent API handlers (/api/apiv2/*)
 */
const desktopSignIn = asyncHandler(async (req, res) => {
  const users = await screenshotService.desktopSignIn({
    email: req.body.email,
    password: req.body.password,
    deviceType: req.headers.source || req.headers.Source || 'WINDOWS',
    deviceToken: req.body.device_token,
    fcmToken: req.body.fcm_token,
  });

  return res.status(200).json({
    success: true,
    status: true,
    message: 'SignIn Successfully!',
    data: users,
  });
});

const desktopSettings = asyncHandler(async (req, res) => {
  const settings = await screenshotService.getCompanySettings(req.user.companyId);
  return res.status(200).json({
    status: true,
    success: true,
    message: 'Screenshot settings fetched successfully.',
    data: screenshotService.toDesktopSettingsPayload(settings),
  });
});

const desktopUpload = asyncHandler(async (req, res) => {
  const saved = await screenshotService.uploadDesktopScreenshot(req.user, req.body, req.file);
  return res.status(200).json({
    status: true,
    success: true,
    message: 'Screenshot uploaded successfully.',
    data: saved,
  });
});

/**
 * Web Portal API handlers (/api/screenshots/*)
 */
const getSettings = asyncHandler(async (req, res) => {
  const settings = await screenshotService.getCompanySettings(req.user.companyId);
  return sendSuccess(res, {
    settings,
    presets: screenshotService.RESOLUTION_PRESETS,
  });
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await screenshotService.updateCompanySettings(req.user.companyId, req.body);
  return sendSuccess(
    res,
    { settings, presets: screenshotService.RESOLUTION_PRESETS },
    'Screenshot settings saved.'
  );
});

const getReport = asyncHandler(async (req, res) => {
  const report = await screenshotService.getScreenshotReport(req.user.companyId, req.query);
  return sendSuccess(res, report);
});

const getMyScreenshots = asyncHandler(async (req, res) => {
  const data = await screenshotService.getUserScreenshots(
    req.user.companyId,
    req.user,
    req.user.id,
    req.query
  );
  return sendSuccess(res, data);
});

const getUserScreenshots = asyncHandler(async (req, res) => {
  const data = await screenshotService.getUserScreenshots(
    req.user.companyId,
    req.user,
    req.params.userId,
    req.query
  );
  return sendSuccess(res, data);
});

const streamImage = asyncHandler(async (req, res) => {
  const filePath = await screenshotService.resolveScreenshotFilePath(
    req.user.companyId,
    req.user,
    req.params.id
  );
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  return res.sendFile(filePath);
});

module.exports = {
  desktopSignIn,
  desktopSettings,
  desktopUpload,
  getSettings,
  updateSettings,
  getReport,
  getMyScreenshots,
  getUserScreenshots,
  streamImage,
};

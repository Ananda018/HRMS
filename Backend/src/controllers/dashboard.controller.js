const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const dashboardService = require('../services/dashboard.service');

const getSummary = asyncHandler(async (req, res) => {
  const summary = await dashboardService.getDashboardSummary(req.user.companyId, req.user.id, req.user);
  return sendSuccess(res, summary);
});

module.exports = {
  getSummary,
};

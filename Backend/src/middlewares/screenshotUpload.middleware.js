const multer = require('multer');
const AppError = require('../utils/AppError');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fileSize: 12 * 1024 * 1024,
    fields: 30,
    fieldSize: 2 * 1024 * 1024,
  },
}).single('image');

module.exports = (req, res, next) => {
  upload(req, res, (err) => {
    if (err) {
      return next(
        new AppError(err.message || 'Invalid screenshot upload payload.', 400, 'INVALID_UPLOAD')
      );
    }
    return next();
  });
};

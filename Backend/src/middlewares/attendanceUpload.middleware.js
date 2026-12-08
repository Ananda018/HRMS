const multer = require('multer');
const AppError = require('../utils/AppError');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fileSize: 10 * 1024 * 1024,
    fields: 15,
    fieldSize: 100 * 1024,
  },
}).single('userImage');

module.exports = (req, res, next) => {
  upload(req, res, (err) => {
    if (err) {
      return next(
        new AppError(err.message || 'Invalid attendance image payload.', 400, 'INVALID_UPLOAD')
      );
    }
    return next();
  });
};

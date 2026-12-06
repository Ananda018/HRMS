const multer = require('multer');
const sharp = require('sharp');
const AppError = require('../utils/AppError');
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 10, fileSize: 8 * 1024 * 1024, fields: 1, fieldSize: 20000 },
}).array('images', 10);

module.exports = (req, res, next) => {
  if (!req.is('multipart/form-data')) return next();
  upload(req, res, async (error) => {
    if (error)
      return next(
        new AppError('Choose up to 10 photos, each no larger than 8 MB.', 400, 'INVALID_IMAGES')
      );
    try {
      req.body = JSON.parse(req.body.data || '{}');
      for (const file of req.files || []) {
        const b = file.buffer;
        const mime = b.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
          ? 'image/jpeg'
          : b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
            ? 'image/png'
            : b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP'
              ? 'image/webp'
              : null;
        if (!mime) throw new Error('Invalid image');
        file.buffer = await sharp(b, { limitInputPixels: 40000000 })
          .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
          .flatten({ background: '#ffffff' })
          .jpeg({ quality: 80 })
          .toBuffer();
        file.mimetype = 'image/jpeg';
      }
      next();
    } catch {
      next(
        new AppError('Use valid JPEG, PNG or WebP photos and task data.', 400, 'INVALID_UPLOAD')
      );
    }
  });
};

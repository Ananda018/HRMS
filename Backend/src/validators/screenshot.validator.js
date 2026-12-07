const { z } = require('zod');

const RESOLUTION_REGEX = /^(\d{3,4})x(\d{3,4})$/;

const updateScreenshotSettingsSchema = z.object({
  screenshotResolution: z
    .string()
    .trim()
    .regex(RESOLUTION_REGEX, 'Use WIDTHxHEIGHT format (e.g. 1280x720)')
    .refine((val) => {
      const [w, h] = val.split('x').map(Number);
      return w >= 640 && w <= 3840 && h >= 480 && h <= 2160;
    }, 'Resolution must be between 640x480 and 3840x2160'),
  idleTime: z.coerce
    .number()
    .int()
    .min(60, 'Idle threshold must be at least 60 seconds')
    .max(7200, 'Idle threshold cannot exceed 7200 seconds'),
  screenshotTime: z.coerce
    .number()
    .int()
    .min(60, 'Screenshot interval must be at least 60 seconds')
    .max(3600, 'Screenshot interval cannot exceed 3600 seconds'),
  blurScreenshot: z.boolean(),
});

const desktopSignInSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  device_token: z.string().optional(),
  fcm_token: z.string().optional(),
});

module.exports = {
  updateScreenshotSettingsSchema,
  desktopSignInSchema,
};

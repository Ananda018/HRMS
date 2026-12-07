const dotenv = require('dotenv');

dotenv.config();

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/HRMS',
  jwtSecret: process.env.JWT_SECRET || 'dev_hrms_jwt_secret_change_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  projectKey: process.env.PROJECT_KEY || '4e1c3ee6861ac425437fa8b662651cde',
};

module.exports = env;

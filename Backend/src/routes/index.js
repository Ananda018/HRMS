const express = require('express');
const { query } = require('../config/db');
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const departmentRoutes = require('./department.routes');
const roleRoutes = require('./role.routes');
const dashboardRoutes = require('./dashboard.routes');

const router = express.Router();

router.get('/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    return res.json({ success: true, status: 'ok', database: 'connected' });
  } catch (err) {
    return res.status(503).json({ success: false, status: 'degraded', database: err.message });
  }
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/departments', departmentRoutes);
router.use('/roles', roleRoutes);
router.use('/dashboard', dashboardRoutes);

module.exports = router;

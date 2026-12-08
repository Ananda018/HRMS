const express = require('express');
const { query } = require('../config/db');
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const departmentRoutes = require('./department.routes');
const roleRoutes = require('./role.routes');
const dashboardRoutes = require('./dashboard.routes');
const taskRoutes = require('./task.routes');
const masterRoutes = require('./master.routes');
const clientRoutes = require('./client.routes');
const projectRoutes = require('./project.routes');
const effortRoutes = require('./effort.routes');
const leaveRoutes = require('./leave.routes');
const screenshotRoutes = require('./screenshot.routes');
const apiv2Routes = require('./apiv2.routes');
const attendanceRoutes = require('./attendance.routes');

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
router.use('/tasks', taskRoutes);
router.use('/masters', masterRoutes);
router.use('/clients', clientRoutes);
router.use('/projects', projectRoutes);
router.use('/efforts', effortRoutes);
router.use('/leaves', leaveRoutes);
router.use('/screenshots', screenshotRoutes);
router.use('/apiv2', apiv2Routes);
router.use('/attendance', attendanceRoutes);

module.exports = router;

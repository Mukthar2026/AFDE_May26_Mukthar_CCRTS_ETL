const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const authCtrl      = require('../controllers/authController');
const complaintCtrl = require('../controllers/complaintController');
const userCtrl      = require('../controllers/userController');
const notifCtrl     = require('../controllers/notificationController');
const catCtrl       = require('../controllers/categoryController');
const analyticsCtrl = require('../controllers/analyticsController');
const multer = require('multer');
const path = require('path');
const pool = require('../config/db');

// Multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// ─── AUTH ROUTES ────────────────────────────────────────────────────────────
router.post('/auth/register', authCtrl.register);
router.post('/auth/login', authCtrl.login);
router.get('/auth/profile', authenticate, authCtrl.getProfile);
router.put('/auth/profile', authenticate, authCtrl.updateProfile);
router.post('/auth/change-password', authenticate, authCtrl.changePassword);

// ─── COMPLAINT ROUTES ────────────────────────────────────────────────────────
router.get('/complaints/stats', authenticate, complaintCtrl.getDashboardStats);
router.get('/complaints/escalations', authenticate, authorize('Admin', 'Supervisor'), complaintCtrl.getEscalations);
router.get('/complaints', authenticate, complaintCtrl.getComplaints);
router.post('/complaints', authenticate, authorize('Customer', 'Admin', 'Support Agent'), complaintCtrl.createComplaint);
router.get('/complaints/:id', authenticate, complaintCtrl.getComplaintById);
router.put('/complaints/:id/assign', authenticate, authorize('Admin', 'Supervisor'), complaintCtrl.assignComplaint);
router.put('/complaints/:id/status', authenticate, authorize('Support Agent', 'Admin', 'Supervisor'), complaintCtrl.updateStatus);
router.put('/complaints/:id/escalate', authenticate, authorize('Support Agent', 'Admin', 'Supervisor'), complaintCtrl.escalateComplaint);
router.post('/complaints/:id/feedback', authenticate, authorize('Customer'), complaintCtrl.submitFeedback);

// Attachment upload
router.post('/complaints/:id/attachments', authenticate, upload.array('files', 5), async (req, res) => {
  try {
    const { id } = req.params;
    const files = req.files;
    if (!files?.length) return res.status(400).json({ success: false, message: 'No files uploaded' });

    const results = await Promise.all(files.map(file =>
      pool.query(
        `INSERT INTO attachments (complaint_id, file_name, file_path, file_size, uploaded_by)
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [id, file.originalname, file.path, file.size, req.user.user_id]
      )
    ));

    res.json({ success: true, message: 'Files uploaded', data: results.map(r => r.rows[0]) });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Upload failed' });
  }
});

// ─── USER ROUTES ────────────────────────────────────────────────────────────
router.get('/users', authenticate, authorize('Admin', 'Supervisor'), userCtrl.getUsers);
router.post('/users', authenticate, authorize('Admin'), userCtrl.createUser);
// Static sub-paths must come before parameterized routes
router.get('/users/agents', authenticate, authorize('Admin', 'Supervisor'), userCtrl.getAgents);
router.get('/users/roles', authenticate, userCtrl.getRoles);
router.put('/users/:id', authenticate, authorize('Admin'), userCtrl.updateUser);
router.put('/users/:id/toggle-status', authenticate, authorize('Admin'), userCtrl.toggleUserStatus);

// ─── CATEGORY ROUTES ─────────────────────────────────────────────────────────
router.get('/categories', authenticate, catCtrl.getCategories);
router.post('/categories', authenticate, authorize('Admin'), catCtrl.createCategory);
router.put('/categories/:id', authenticate, authorize('Admin'), catCtrl.updateCategory);

// ─── NOTIFICATION ROUTES ──────────────────────────────────────────────────────
router.get('/notifications', authenticate, notifCtrl.getNotifications);
router.put('/notifications/read-all', authenticate, notifCtrl.markAllAsRead);
router.put('/notifications/:id/read', authenticate, notifCtrl.markAsRead);

// ─── SLA RULES ────────────────────────────────────────────────────────────────
router.get('/sla-rules', authenticate, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM sla_rules ORDER BY resolution_hours');
    res.json({ success: true, data: result.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/sla-rules/:priority', authenticate, authorize('Admin'), async (req, res) => {
  const { resolution_hours, escalation_hours } = req.body;
  try {
    await pool.query(
      'UPDATE sla_rules SET resolution_hours=?, escalation_hours=? WHERE priority=?',
      [resolution_hours, escalation_hours, req.params.priority]
    );
    const result = await pool.query('SELECT * FROM sla_rules WHERE priority=?', [req.params.priority]);
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ─── ANALYTICS ROUTES (Phase 2) ──────────────────────────────────────────────
router.get('/analytics/dashboard',          authenticate, authorize('Admin','Supervisor','Quality Team'), analyticsCtrl.getAnalyticsDashboard);
router.get('/analytics/sla-report',         authenticate, authorize('Admin','Supervisor','Quality Team'), analyticsCtrl.getSLAReport);
router.get('/analytics/category-analysis',  authenticate, authorize('Admin','Supervisor','Quality Team'), analyticsCtrl.getCategoryAnalysis);
router.get('/analytics/resolution-trends',  authenticate, authorize('Admin','Supervisor','Quality Team'), analyticsCtrl.getResolutionTrends);
router.get('/analytics/agent-performance',  authenticate, authorize('Admin','Supervisor','Quality Team'), analyticsCtrl.getAgentPerformance);
router.get('/analytics/etl/status',         authenticate, authorize('Admin','Supervisor'),                analyticsCtrl.getETLStatus);
router.post('/analytics/etl/run',           authenticate, authorize('Admin','Supervisor'),                analyticsCtrl.runETL);

module.exports = router;

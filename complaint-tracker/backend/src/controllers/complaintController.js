const pool   = require('../config/db');
const { v4: uuidv4 } = require('uuid');
const { createNotification } = require('../utils/notifications');

// Generate unique complaint number
const generateComplaintNumber = async () => {
  const date   = new Date();
  const prefix = `CMP-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
  const result = await pool.query(
    'SELECT COUNT(*) AS count FROM complaints WHERE complaint_number LIKE ?',
    [`${prefix}%`]
  );
  const count = parseInt(result.rows[0].count) + 1;
  return `${prefix}-${String(count).padStart(4, '0')}`;
};

// Get SLA deadline
const getSLADeadline = async (priority) => {
  const result = await pool.query('SELECT resolution_hours FROM sla_rules WHERE priority = ?', [priority]);
  if (!result.rows.length) return null;
  const deadline = new Date();
  deadline.setHours(deadline.getHours() + result.rows[0].resolution_hours);
  return deadline;
};

// POST /api/complaints
const createComplaint = async (req, res) => {
  const { title, description, category_id, priority } = req.body;
  try {
    const complaintNumber = await generateComplaintNumber();
    const slaDeadline     = await getSLADeadline(priority || 'Medium');
    const complaintId     = uuidv4();

    await pool.query(
      `INSERT INTO complaints (complaint_id, complaint_number, customer_id, category_id, title, description, priority, sla_deadline)
       VALUES (?,?,?,?,?,?,?,?)`,
      [complaintId, complaintNumber, req.user.user_id, category_id, title, description, priority || 'Medium', slaDeadline]
    );

    const complaint = (await pool.query('SELECT * FROM complaints WHERE complaint_id = ?', [complaintId])).rows[0];

    await pool.query(
      `INSERT INTO complaint_history (complaint_id, updated_by, old_status, new_status, comment)
       VALUES (?,?,NULL,'Open','Complaint registered')`,
      [complaintId, req.user.user_id]
    );

    const supervisors = await pool.query(
      `SELECT u.user_id FROM users u JOIN roles r ON u.role_id = r.role_id
       WHERE r.role_name IN ('Admin','Supervisor') AND u.is_active = 1`
    );
    for (const sup of supervisors.rows) {
      await createNotification(sup.user_id, complaintId, 'New Complaint Registered', `Complaint ${complaintNumber} has been registered`, 'info');
    }

    res.status(201).json({ success: true, message: 'Complaint created successfully', data: complaint });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /api/complaints
const getComplaints = async (req, res) => {
  const { status, priority, category_id, page = 1, limit = 10, search } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const role   = req.user.role_name;
  const userId = req.user.user_id;

  try {
    const conditions = [];
    const params     = [];

    if (role === 'Customer')     { conditions.push('c.customer_id = ?'); params.push(userId); }
    else if (role === 'Support Agent') { conditions.push('c.agent_id = ?'); params.push(userId); }

    if (status)      { conditions.push('c.status = ?');      params.push(status); }
    if (priority)    { conditions.push('c.priority = ?');     params.push(priority); }
    if (category_id) { conditions.push('c.category_id = ?'); params.push(category_id); }
    if (search)      {
      conditions.push('(c.title LIKE ? OR c.complaint_number LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const dataQuery = `
      SELECT c.*,
        cu.name  AS customer_name, cu.email AS customer_email,
        ag.name  AS agent_name,
        cat.category_name,
        (c.sla_deadline < NOW() AND c.status NOT IN ('Resolved','Closed')) AS sla_breached
      FROM complaints c
      LEFT JOIN users      cu  ON c.customer_id = cu.user_id
      LEFT JOIN users      ag  ON c.agent_id    = ag.user_id
      LEFT JOIN categories cat ON c.category_id = cat.category_id
      ${where}
      ORDER BY c.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const [data, countResult] = await Promise.all([
      pool.query(dataQuery, [...params, parseInt(limit), offset]),
      pool.query(`SELECT COUNT(*) AS count FROM complaints c ${where}`, params),
    ]);

    res.json({
      success: true,
      data: data.rows,
      pagination: {
        total:      parseInt(countResult.rows[0].count),
        page:       parseInt(page),
        limit:      parseInt(limit),
        totalPages: Math.ceil(countResult.rows[0].count / parseInt(limit)),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /api/complaints/:id
const getComplaintById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT c.*,
        cu.name  AS customer_name, cu.email AS customer_email, cu.phone AS customer_phone,
        ag.name  AS agent_name, ag.email AS agent_email,
        cat.category_name,
        (c.sla_deadline < NOW() AND c.status NOT IN ('Resolved','Closed')) AS sla_breached
       FROM complaints c
       LEFT JOIN users      cu  ON c.customer_id = cu.user_id
       LEFT JOIN users      ag  ON c.agent_id    = ag.user_id
       LEFT JOIN categories cat ON c.category_id = cat.category_id
       WHERE c.complaint_id = ?`,
      [id]
    );
    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Complaint not found' });

    const [history, attachments, feedback] = await Promise.all([
      pool.query(
        `SELECT ch.*, u.name AS updated_by_name FROM complaint_history ch
         LEFT JOIN users u ON ch.updated_by = u.user_id
         WHERE ch.complaint_id = ? ORDER BY ch.updated_at DESC`,
        [id]
      ),
      pool.query('SELECT * FROM attachments WHERE complaint_id = ? ORDER BY uploaded_at DESC', [id]),
      pool.query('SELECT * FROM feedback WHERE complaint_id = ?', [id]),
    ]);

    res.json({
      success: true,
      data: {
        ...result.rows[0],
        history:     history.rows,
        attachments: attachments.rows,
        feedback:    feedback.rows[0] || null,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// PUT /api/complaints/:id/assign
const assignComplaint = async (req, res) => {
  const { id }       = req.params;
  const { agent_id } = req.body;
  try {
    const complaint = await pool.query('SELECT * FROM complaints WHERE complaint_id = ?', [id]);
    if (!complaint.rows.length) return res.status(404).json({ success: false, message: 'Complaint not found' });

    const oldStatus = complaint.rows[0].status;
    await pool.query(
      `UPDATE complaints SET agent_id = ?, status = 'Assigned', updated_at = NOW() WHERE complaint_id = ?`,
      [agent_id, id]
    );

    const result = (await pool.query('SELECT * FROM complaints WHERE complaint_id = ?', [id])).rows[0];

    await pool.query(
      `INSERT INTO complaint_history (complaint_id, updated_by, old_status, new_status, comment)
       VALUES (?,?,?,'Assigned','Complaint assigned to agent')`,
      [id, req.user.user_id, oldStatus]
    );
    await createNotification(agent_id, id, 'Complaint Assigned', `Complaint ${complaint.rows[0].complaint_number} has been assigned to you`, 'assignment');

    res.json({ success: true, message: 'Complaint assigned successfully', data: result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// PUT /api/complaints/:id/status
const updateStatus = async (req, res) => {
  const { id }           = req.params;
  const { status, comment } = req.body;
  try {
    const complaint = await pool.query('SELECT * FROM complaints WHERE complaint_id = ?', [id]);
    if (!complaint.rows.length) return res.status(404).json({ success: false, message: 'Complaint not found' });

    const oldStatus = complaint.rows[0].status;
    let sql    = 'UPDATE complaints SET status=?, updated_at=NOW()';
    const args = [status];
    if (status === 'Resolved') { sql += ', resolved_at=NOW()'; }
    else if (status === 'Closed') { sql += ', closed_at=NOW()'; }
    sql += ' WHERE complaint_id=?';
    args.push(id);

    await pool.query(sql, args);
    const result = (await pool.query('SELECT * FROM complaints WHERE complaint_id = ?', [id])).rows[0];

    await pool.query(
      `INSERT INTO complaint_history (complaint_id, updated_by, old_status, new_status, comment) VALUES (?,?,?,?,?)`,
      [id, req.user.user_id, oldStatus, status, comment || `Status updated to ${status}`]
    );
    await createNotification(complaint.rows[0].customer_id, id, 'Complaint Status Updated', `Your complaint ${complaint.rows[0].complaint_number} status changed to ${status}`, 'update');

    res.json({ success: true, message: 'Status updated', data: result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// PUT /api/complaints/:id/escalate
const escalateComplaint = async (req, res) => {
  const { id }      = req.params;
  const { comment } = req.body;
  try {
    const complaint = await pool.query('SELECT * FROM complaints WHERE complaint_id = ?', [id]);
    if (!complaint.rows.length) return res.status(404).json({ success: false, message: 'Complaint not found' });

    const oldStatus = complaint.rows[0].status;
    await pool.query(`UPDATE complaints SET status='Escalated', updated_at=NOW() WHERE complaint_id=?`, [id]);
    await pool.query(
      `INSERT INTO complaint_history (complaint_id, updated_by, old_status, new_status, comment) VALUES (?,?,?,'Escalated',?)`,
      [id, req.user.user_id, oldStatus, comment || 'Complaint escalated']
    );

    const supervisors = await pool.query(
      `SELECT u.user_id FROM users u JOIN roles r ON u.role_id = r.role_id WHERE r.role_name IN ('Admin','Supervisor')`
    );
    for (const sup of supervisors.rows) {
      await createNotification(sup.user_id, id, 'Complaint Escalated', `Complaint ${complaint.rows[0].complaint_number} has been escalated`, 'escalation');
    }

    res.json({ success: true, message: 'Complaint escalated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /api/complaints/stats
const getDashboardStats = async (req, res) => {
  const role   = req.user.role_name;
  const userId = req.user.user_id;

  try {
    let filterClause = '';
    let params       = [];

    if (role === 'Customer')     { filterClause = 'WHERE customer_id = ?'; params = [userId]; }
    else if (role === 'Support Agent') { filterClause = 'WHERE agent_id = ?';    params = [userId]; }

    const [stats, priority, category, trend] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)                                                                     AS total,
          SUM(status = 'Open')                                                        AS open,
          SUM(status = 'Assigned')                                                    AS assigned,
          SUM(status = 'In Progress')                                                 AS in_progress,
          SUM(status = 'Escalated')                                                   AS escalated,
          SUM(status = 'Resolved')                                                    AS resolved,
          SUM(status = 'Closed')                                                      AS closed,
          SUM(sla_deadline < NOW() AND status NOT IN ('Resolved','Closed'))           AS sla_breached,
          ROUND(AVG(TIMESTAMPDIFF(SECOND, created_at, COALESCE(resolved_at, NOW()))) / 3600, 2) AS avg_resolution_hours
        FROM complaints ${filterClause}
      `, params),

      pool.query(
        `SELECT priority, COUNT(*) AS count FROM complaints ${filterClause} GROUP BY priority`,
        params
      ),

      pool.query(`
        SELECT cat.category_name, COUNT(c.complaint_id) AS count
        FROM complaints c JOIN categories cat ON c.category_id = cat.category_id
        ${filterClause}
        GROUP BY cat.category_name ORDER BY count DESC LIMIT 5
      `, params),

      pool.query(`
        SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count
        FROM complaints ${filterClause}
        GROUP BY month ORDER BY month DESC LIMIT 6
      `, params),
    ]);

    res.json({
      success: true,
      data: {
        summary:    stats.rows[0],
        byPriority: priority.rows,
        byCategory: category.rows,
        trend:      trend.rows.reverse(),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// POST /api/complaints/:id/feedback
const submitFeedback = async (req, res) => {
  const { id }               = req.params;
  const { rating, comments } = req.body;
  try {
    await pool.query(
      'INSERT IGNORE INTO feedback (complaint_id, customer_id, rating, comments) VALUES (?,?,?,?)',
      [id, req.user.user_id, rating, comments]
    );
    await pool.query(
      `UPDATE complaints SET status='Closed', closed_at=NOW(), updated_at=NOW() WHERE complaint_id=?`,
      [id]
    );
    res.json({ success: true, message: 'Feedback submitted and complaint closed' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /api/complaints/escalations
const getEscalations = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.*,
        cu.name  AS customer_name,
        ag.name  AS agent_name,
        cat.category_name,
        (c.sla_deadline < NOW() AND c.status NOT IN ('Resolved','Closed')) AS sla_breached
      FROM complaints c
      LEFT JOIN users      cu  ON c.customer_id = cu.user_id
      LEFT JOIN users      ag  ON c.agent_id    = ag.user_id
      LEFT JOIN categories cat ON c.category_id = cat.category_id
      WHERE c.status = 'Escalated'
         OR (c.sla_deadline < NOW() AND c.status NOT IN ('Resolved','Closed'))
      ORDER BY c.updated_at DESC
    `);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = {
  createComplaint, getComplaints, getComplaintById,
  assignComplaint, updateStatus, escalateComplaint,
  getDashboardStats, submitFeedback, getEscalations,
};

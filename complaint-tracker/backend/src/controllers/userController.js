const pool   = require('../config/db');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

// GET /api/users
const getUsers = async (req, res) => {
  const { role, search, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  try {
    const conditions = [];
    const params     = [];

    if (role)   { conditions.push('r.role_name = ?');                  params.push(role); }
    if (search) { conditions.push('(u.name LIKE ? OR u.email LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await pool.query(
      `SELECT u.user_id, u.name, u.email, u.phone, u.is_active, u.created_at, r.role_name
       FROM users u JOIN roles r ON u.role_id = r.role_id
       ${where} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), parseInt(offset)]
    );

    const count = await pool.query(
      `SELECT COUNT(*) AS count FROM users u JOIN roles r ON u.role_id = r.role_id ${where}`,
      params
    );

    res.json({
      success: true,
      data: result.rows,
      pagination: { total: parseInt(count.rows[0].count), page: parseInt(page), limit: parseInt(limit) },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// POST /api/users
const createUser = async (req, res) => {
  const { name, email, password, phone, role_name } = req.body;
  try {
    const exists = await pool.query('SELECT user_id FROM users WHERE email = ?', [email]);
    if (exists.rows.length) {
      return res.status(409).json({ success: false, message: 'Email already exists' });
    }

    const roleResult = await pool.query('SELECT role_id FROM roles WHERE role_name = ?', [role_name]);
    if (!roleResult.rows.length) {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }

    const hashed = await bcrypt.hash(password, 12);
    const userId = uuidv4();
    await pool.query(
      'INSERT INTO users (user_id, name, email, password, phone, role_id) VALUES (?,?,?,?,?,?)',
      [userId, name, email, hashed, phone || null, roleResult.rows[0].role_id]
    );

    res.status(201).json({ success: true, message: 'User created', data: { user_id: userId, name, email, phone, is_active: true } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// PUT /api/users/:id/toggle-status
const toggleUserStatus = async (req, res) => {
  const { id } = req.params;
  try {
    const upd = await pool.query(
      'UPDATE users SET is_active = NOT is_active, updated_at = NOW() WHERE user_id = ?',
      [id]
    );
    if (upd.affectedRows === 0) return res.status(404).json({ success: false, message: 'User not found' });

    const result = await pool.query('SELECT user_id, name, email, is_active FROM users WHERE user_id = ?', [id]);
    const user   = result.rows[0];
    res.json({ success: true, message: `User ${user.is_active ? 'activated' : 'deactivated'}`, data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /api/users/agents
const getAgents = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.user_id, u.name, u.email,
         SUM(CASE WHEN c.status NOT IN ('Resolved','Closed') AND c.complaint_id IS NOT NULL THEN 1 ELSE 0 END) AS active_complaints
       FROM users u
       JOIN roles r ON u.role_id = r.role_id
       LEFT JOIN complaints c ON c.agent_id = u.user_id
       WHERE r.role_name = 'Support Agent' AND u.is_active = 1
       GROUP BY u.user_id, u.name, u.email
       ORDER BY active_complaints ASC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /api/users/roles
const getRoles = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM roles ORDER BY role_id');
    res.json({ success: true, data: result.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// PUT /api/users/:id
const updateUser = async (req, res) => {
  const { id }               = req.params;
  const { name, phone, role_name } = req.body;
  try {
    const roleResult = await pool.query('SELECT role_id FROM roles WHERE role_name = ?', [role_name]);
    if (!roleResult.rows.length) {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }

    const upd = await pool.query(
      'UPDATE users SET name=?, phone=?, role_id=?, updated_at=NOW() WHERE user_id=?',
      [name, phone, roleResult.rows[0].role_id, id]
    );
    if (upd.affectedRows === 0) return res.status(404).json({ success: false, message: 'User not found' });

    const result = await pool.query('SELECT user_id, name, email, phone, is_active FROM users WHERE user_id = ?', [id]);
    res.json({ success: true, message: 'User updated', data: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = { getUsers, createUser, toggleUserStatus, updateUser, getAgents, getRoles };

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const pool   = require('../config/db');

// POST /api/auth/register
const register = async (req, res) => {
  const { name, email, password, phone } = req.body;
  try {
    const exists = await pool.query('SELECT user_id FROM users WHERE email = ?', [email]);
    if (exists.rows.length) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    const hashed     = await bcrypt.hash(password, 12);
    const roleResult = await pool.query(`SELECT role_id FROM roles WHERE role_name = 'Customer'`);
    const roleId     = roleResult.rows[0].role_id;
    const userId     = uuidv4();

    await pool.query(
      'INSERT INTO users (user_id, name, email, password, phone, role_id) VALUES (?,?,?,?,?,?)',
      [userId, name, email, hashed, phone || null, roleId]
    );

    res.status(201).json({ success: true, message: 'Registration successful', data: { user_id: userId, name, email, phone } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query(
      'SELECT u.*, r.role_name FROM users u JOIN roles r ON u.role_id = r.role_id WHERE u.email = ? AND u.is_active = 1',
      [email]
    );

    if (!result.rows.length) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const user    = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user.user_id, role: user.role_name },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: { user_id: user.user_id, name: user.name, email: user.email, phone: user.phone, role: user.role_name },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /api/auth/profile
const getProfile = async (req, res) => {
  const { password, ...user } = req.user;
  res.json({ success: true, data: user });
};

// PUT /api/auth/profile
const updateProfile = async (req, res) => {
  const { name, phone } = req.body;
  try {
    await pool.query(
      'UPDATE users SET name = ?, phone = ?, updated_at = NOW() WHERE user_id = ?',
      [name, phone, req.user.user_id]
    );
    res.json({ success: true, message: 'Profile updated', data: { user_id: req.user.user_id, name, email: req.user.email, phone } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// POST /api/auth/change-password
const changePassword = async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  try {
    const result  = await pool.query('SELECT password FROM users WHERE user_id = ?', [req.user.user_id]);
    const isMatch = await bcrypt.compare(oldPassword, result.rows[0].password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    const hashed = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE users SET password = ?, updated_at = NOW() WHERE user_id = ?', [hashed, req.user.user_id]);
    res.json({ success: true, message: 'Password changed successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = { register, login, getProfile, updateProfile, changePassword };

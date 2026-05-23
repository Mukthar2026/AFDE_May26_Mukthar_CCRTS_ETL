const pool = require('../config/db');

const getCategories = async (req, res) => {
  try {
    const isAdmin = req.user.role_name === 'Admin';
    const query   = isAdmin
      ? 'SELECT * FROM categories ORDER BY category_name'
      : 'SELECT * FROM categories WHERE is_active = 1 ORDER BY category_name';
    const result = await pool.query(query);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const createCategory = async (req, res) => {
  const { category_name, description } = req.body;
  try {
    const ins    = await pool.query('INSERT INTO categories (category_name, description) VALUES (?,?)', [category_name, description]);
    const result = await pool.query('SELECT * FROM categories WHERE category_id = ?', [ins.insertId]);
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const updateCategory = async (req, res) => {
  const { category_name, description, is_active } = req.body;
  try {
    const upd = await pool.query(
      'UPDATE categories SET category_name=?, description=?, is_active=? WHERE category_id=?',
      [category_name, description, is_active ? 1 : 0, req.params.id]
    );
    if (upd.affectedRows === 0) return res.status(404).json({ success: false, message: 'Category not found' });
    const result = await pool.query('SELECT * FROM categories WHERE category_id = ?', [req.params.id]);
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = { getCategories, createCategory, updateCategory };

const pool = require('../config/db');

const createNotification = async (userId, complaintId, title, message, type = 'info') => {
  try {
    await pool.query(
      `INSERT INTO notifications (user_id, complaint_id, title, message, type)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, complaintId, title, message, type]
    );
  } catch (err) {
    console.error('Notification error:', err.message);
  }
};

module.exports = { createNotification };

const pool = require('./db');

const createTables = async () => {
  // MySQL DDL — each statement runs independently (DDL causes implicit commit)
  const statements = [

    `CREATE TABLE IF NOT EXISTS roles (
      role_id     INT AUTO_INCREMENT PRIMARY KEY,
      role_name   VARCHAR(50) UNIQUE NOT NULL,
      description TEXT,
      created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,

    `CREATE TABLE IF NOT EXISTS users (
      user_id    VARCHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
      name       VARCHAR(100) NOT NULL,
      email      VARCHAR(150) UNIQUE NOT NULL,
      password   VARCHAR(255) NOT NULL,
      phone      VARCHAR(20),
      role_id    INT,
      is_active  BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (role_id) REFERENCES roles(role_id)
    )`,

    `CREATE TABLE IF NOT EXISTS categories (
      category_id   INT AUTO_INCREMENT PRIMARY KEY,
      category_name VARCHAR(100) NOT NULL,
      description   TEXT,
      is_active     BOOLEAN DEFAULT TRUE,
      created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,

    `CREATE TABLE IF NOT EXISTS complaints (
      complaint_id     VARCHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
      complaint_number VARCHAR(20) UNIQUE NOT NULL,
      customer_id      VARCHAR(36),
      agent_id         VARCHAR(36),
      category_id      INT,
      title            VARCHAR(200) NOT NULL,
      description      TEXT NOT NULL,
      priority         VARCHAR(20) DEFAULT 'Medium',
      status           VARCHAR(50) DEFAULT 'Open',
      sla_deadline     TIMESTAMP NULL,
      resolved_at      TIMESTAMP NULL,
      closed_at        TIMESTAMP NULL,
      created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id)  REFERENCES users(user_id),
      FOREIGN KEY (agent_id)     REFERENCES users(user_id),
      FOREIGN KEY (category_id)  REFERENCES categories(category_id),
      CHECK (priority IN ('Low','Medium','High','Critical')),
      CHECK (status   IN ('Open','Assigned','In Progress','Pending Customer Response','Escalated','Resolved','Closed'))
    )`,

    `CREATE TABLE IF NOT EXISTS complaint_history (
      history_id   INT AUTO_INCREMENT PRIMARY KEY,
      complaint_id VARCHAR(36),
      updated_by   VARCHAR(36),
      old_status   VARCHAR(50),
      new_status   VARCHAR(50),
      comment      TEXT,
      updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (complaint_id) REFERENCES complaints(complaint_id),
      FOREIGN KEY (updated_by)   REFERENCES users(user_id)
    )`,

    `CREATE TABLE IF NOT EXISTS attachments (
      attachment_id INT AUTO_INCREMENT PRIMARY KEY,
      complaint_id  VARCHAR(36),
      file_name     VARCHAR(255) NOT NULL,
      file_path     VARCHAR(500) NOT NULL,
      file_size     INT,
      uploaded_by   VARCHAR(36),
      uploaded_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (complaint_id) REFERENCES complaints(complaint_id),
      FOREIGN KEY (uploaded_by)  REFERENCES users(user_id)
    )`,

    `CREATE TABLE IF NOT EXISTS notifications (
      notification_id INT AUTO_INCREMENT PRIMARY KEY,
      user_id         VARCHAR(36),
      complaint_id    VARCHAR(36),
      title           VARCHAR(200) NOT NULL,
      message         TEXT NOT NULL,
      type            VARCHAR(50) DEFAULT 'info',
      is_read         BOOLEAN DEFAULT FALSE,
      created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id)      REFERENCES users(user_id),
      FOREIGN KEY (complaint_id) REFERENCES complaints(complaint_id)
    )`,

    `CREATE TABLE IF NOT EXISTS feedback (
      feedback_id  INT AUTO_INCREMENT PRIMARY KEY,
      complaint_id VARCHAR(36),
      customer_id  VARCHAR(36),
      rating       INT CHECK (rating BETWEEN 1 AND 5),
      comments     TEXT,
      submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_feedback (complaint_id, customer_id),
      FOREIGN KEY (complaint_id) REFERENCES complaints(complaint_id),
      FOREIGN KEY (customer_id)  REFERENCES users(user_id)
    )`,

    `CREATE TABLE IF NOT EXISTS sla_rules (
      sla_id           INT AUTO_INCREMENT PRIMARY KEY,
      priority         VARCHAR(20) UNIQUE NOT NULL,
      resolution_hours INT NOT NULL,
      escalation_hours INT NOT NULL,
      created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
  ];

  try {
    for (const sql of statements) {
      await pool.query(sql);
    }
    console.log('✅ All tables created successfully');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    throw err;
  }
};

createTables()
  .then(() => { console.log('Migration complete'); process.exit(0); })
  .catch(() => process.exit(1));

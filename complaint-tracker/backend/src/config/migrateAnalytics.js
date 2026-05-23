const pool = require('./db');

const createAnalyticsTables = async () => {
  const statements = [

    `CREATE TABLE IF NOT EXISTS etl_job_log (
      id                  INT AUTO_INCREMENT PRIMARY KEY,
      job_name            VARCHAR(100),
      status              VARCHAR(20),
      records_extracted   INT DEFAULT 0,
      records_transformed INT DEFAULT 0,
      records_loaded      INT DEFAULT 0,
      error_message       TEXT,
      started_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      completed_at        TIMESTAMP NULL,
      duration_seconds    DECIMAL(10,2),
      CHECK (status IN ('running','completed','failed'))
    )`,

    `CREATE TABLE IF NOT EXISTS analytics_complaints (
      id               INT AUTO_INCREMENT PRIMARY KEY,
      complaint_id     VARCHAR(36) UNIQUE,
      complaint_number VARCHAR(20),
      category_name    VARCHAR(100),
      priority         VARCHAR(20),
      status           VARCHAR(50),
      created_date     DATE,
      resolved_date    DATE,
      resolution_hours DECIMAL(10,2),
      sla_hours        INT,
      sla_deadline     TIMESTAMP NULL,
      is_sla_breached  TINYINT(1) DEFAULT 0,
      breach_hours     DECIMAL(10,2) DEFAULT 0,
      agent_id         VARCHAR(36),
      agent_name       VARCHAR(255),
      customer_id      VARCHAR(36),
      customer_name    VARCHAR(255),
      customer_rating  INT,
      month_year       VARCHAR(7),
      quarter          VARCHAR(10),
      year             INT,
      etl_run_id       INT,
      etl_processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (etl_run_id) REFERENCES etl_job_log(id)
    )`,

    `CREATE TABLE IF NOT EXISTS analytics_sla_reports (
      id                   INT AUTO_INCREMENT PRIMARY KEY,
      report_date          DATE NOT NULL,
      priority             VARCHAR(20) NOT NULL,
      total_complaints     INT DEFAULT 0,
      sla_met              INT DEFAULT 0,
      sla_breached         INT DEFAULT 0,
      breach_rate          DECIMAL(5,2) DEFAULT 0,
      avg_resolution_hours DECIMAL(10,2),
      avg_breach_hours     DECIMAL(10,2),
      etl_run_id           INT,
      created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_sla_report (report_date, priority),
      FOREIGN KEY (etl_run_id) REFERENCES etl_job_log(id)
    )`,

    `CREATE TABLE IF NOT EXISTS analytics_agent_performance (
      id                   INT AUTO_INCREMENT PRIMARY KEY,
      report_month         VARCHAR(7) NOT NULL,
      agent_id             VARCHAR(36),
      agent_name           VARCHAR(255),
      total_assigned       INT DEFAULT 0,
      total_resolved       INT DEFAULT 0,
      resolution_rate      DECIMAL(5,2) DEFAULT 0,
      avg_resolution_hours DECIMAL(10,2),
      sla_compliance_rate  DECIMAL(5,2) DEFAULT 0,
      avg_customer_rating  DECIMAL(3,2),
      escalation_count     INT DEFAULT 0,
      etl_run_id           INT,
      created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_agent_perf (report_month, agent_id),
      FOREIGN KEY (etl_run_id) REFERENCES etl_job_log(id)
    )`,

    `CREATE INDEX idx_ac_month_year    ON analytics_complaints(month_year)`,
    `CREATE INDEX idx_ac_priority      ON analytics_complaints(priority)`,
    `CREATE INDEX idx_ac_category      ON analytics_complaints(category_name)`,
    `CREATE INDEX idx_ac_sla_breach    ON analytics_complaints(is_sla_breached)`,
    `CREATE INDEX idx_asr_date         ON analytics_sla_reports(report_date)`,
    `CREATE INDEX idx_aap_month        ON analytics_agent_performance(report_month)`,
  ];

  try {
    for (const sql of statements) {
      try {
        await pool.query(sql);
      } catch (err) {
        if (err.errno === 1061) continue; // index already exists — skip on re-run
        throw err;
      }
    }
    console.log('✅ Analytics tables created successfully');
  } catch (err) {
    console.error('❌ Analytics migration failed:', err.message);
    throw err;
  }
};

createAnalyticsTables()
  .then(() => { console.log('Analytics migration complete'); process.exit(0); })
  .catch(() => process.exit(1));

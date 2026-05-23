const pool = require('../config/db');

async function extract() {
  const result = await pool.query(`
    SELECT
      c.complaint_id,
      c.complaint_number,
      c.priority,
      c.status,
      c.created_at,
      c.resolved_at,
      c.sla_deadline,
      cat.category_name,
      u_agent.user_id  AS agent_id,
      u_agent.name     AS agent_name,
      u_cust.user_id   AS customer_id,
      u_cust.name      AS customer_name,
      sr.resolution_hours AS sla_hours,
      f.rating         AS customer_rating
    FROM complaints c
    LEFT JOIN categories  cat     ON c.category_id  = cat.category_id
    LEFT JOIN users       u_agent ON c.agent_id     = u_agent.user_id
    LEFT JOIN users       u_cust  ON c.customer_id  = u_cust.user_id
    LEFT JOIN sla_rules   sr      ON c.priority     = sr.priority
    LEFT JOIN feedback    f       ON c.complaint_id = f.complaint_id
    ORDER BY c.created_at ASC
  `);
  return result.rows;
}

module.exports = { extract };

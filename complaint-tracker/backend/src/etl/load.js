const pool = require('../config/db');

async function load(records, etlRunId) {
  const client = await pool.connect();
  let loadedCount = 0;
  try {
    await client.query('BEGIN');

    // ── 1. Upsert analytics_complaints ────────────────────────────────────────
    for (const r of records) {
      await client.query(`
        INSERT INTO analytics_complaints (
          complaint_id, complaint_number, category_name, priority, status,
          created_date, resolved_date, resolution_hours, sla_hours, sla_deadline,
          is_sla_breached, breach_hours, agent_id, agent_name,
          customer_id, customer_name, customer_rating,
          month_year, quarter, year, etl_run_id, etl_processed_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NOW())
        ON DUPLICATE KEY UPDATE
          status           = VALUES(status),
          resolved_date    = VALUES(resolved_date),
          resolution_hours = VALUES(resolution_hours),
          is_sla_breached  = VALUES(is_sla_breached),
          breach_hours     = VALUES(breach_hours),
          agent_id         = VALUES(agent_id),
          agent_name       = VALUES(agent_name),
          customer_rating  = VALUES(customer_rating),
          etl_run_id       = VALUES(etl_run_id),
          etl_processed_at = NOW()
      `, [
        r.complaint_id, r.complaint_number, r.category_name, r.priority, r.status,
        r.created_date, r.resolved_date, r.resolution_hours, r.sla_hours, r.sla_deadline,
        r.is_sla_breached ? 1 : 0, r.breach_hours,
        r.agent_id, r.agent_name, r.customer_id, r.customer_name, r.customer_rating,
        r.month_year, r.quarter, r.year, etlRunId,
      ]);
      loadedCount++;
    }

    // ── 2. Re-aggregate SLA reports by date + priority ─────────────────────────
    await client.query(`
      INSERT INTO analytics_sla_reports
        (report_date, priority, total_complaints, sla_met, sla_breached,
         breach_rate, avg_resolution_hours, avg_breach_hours, etl_run_id)
      SELECT
        created_date                                                    AS report_date,
        priority,
        COUNT(*)                                                        AS total_complaints,
        SUM(1 - is_sla_breached)                                       AS sla_met,
        SUM(is_sla_breached)                                           AS sla_breached,
        ROUND(SUM(is_sla_breached) / NULLIF(COUNT(*),0) * 100, 2)     AS breach_rate,
        ROUND(AVG(resolution_hours), 2)                                AS avg_resolution_hours,
        ROUND(AVG(CASE WHEN is_sla_breached=1 THEN breach_hours ELSE NULL END), 2) AS avg_breach_hours,
        ? AS etl_run_id
      FROM analytics_complaints
      GROUP BY created_date, priority
      ON DUPLICATE KEY UPDATE
        total_complaints     = VALUES(total_complaints),
        sla_met              = VALUES(sla_met),
        sla_breached         = VALUES(sla_breached),
        breach_rate          = VALUES(breach_rate),
        avg_resolution_hours = VALUES(avg_resolution_hours),
        avg_breach_hours     = VALUES(avg_breach_hours),
        etl_run_id           = VALUES(etl_run_id)
    `, [etlRunId]);

    // ── 3. Re-aggregate agent performance by month ─────────────────────────────
    await client.query(`
      INSERT INTO analytics_agent_performance
        (report_month, agent_id, agent_name,
         total_assigned, total_resolved, resolution_rate,
         avg_resolution_hours, sla_compliance_rate,
         avg_customer_rating, escalation_count, etl_run_id)
      SELECT
        ac.month_year                                                                        AS report_month,
        ac.agent_id,
        ac.agent_name,
        COUNT(*)                                                                             AS total_assigned,
        SUM(ac.status IN ('Resolved','Closed'))                                             AS total_resolved,
        ROUND(SUM(ac.status IN ('Resolved','Closed')) / NULLIF(COUNT(*),0) * 100, 2)       AS resolution_rate,
        ROUND(AVG(ac.resolution_hours), 2)                                                  AS avg_resolution_hours,
        ROUND(SUM(1 - ac.is_sla_breached) / NULLIF(COUNT(*),0) * 100, 2)                  AS sla_compliance_rate,
        ROUND(AVG(ac.customer_rating), 2)                                                   AS avg_customer_rating,
        SUM(ac.status = 'Escalated')                                                        AS escalation_count,
        ?                                                                                   AS etl_run_id
      FROM analytics_complaints ac
      WHERE ac.agent_id IS NOT NULL
      GROUP BY ac.month_year, ac.agent_id, ac.agent_name
      ON DUPLICATE KEY UPDATE
        total_assigned       = VALUES(total_assigned),
        total_resolved       = VALUES(total_resolved),
        resolution_rate      = VALUES(resolution_rate),
        avg_resolution_hours = VALUES(avg_resolution_hours),
        sla_compliance_rate  = VALUES(sla_compliance_rate),
        avg_customer_rating  = VALUES(avg_customer_rating),
        escalation_count     = VALUES(escalation_count),
        etl_run_id           = VALUES(etl_run_id)
    `, [etlRunId]);

    await client.query('COMMIT');
    return loadedCount;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { load };

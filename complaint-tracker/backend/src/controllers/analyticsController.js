const pool            = require('../config/db');
const { runPipeline } = require('../etl/pipeline');

// GET /api/analytics/dashboard
const getAnalyticsDashboard = async (req, res) => {
  try {
    const [summary, slaByPriority, categoryStats, monthlyTrend, topAgents] = await Promise.all([

      pool.query(`
        SELECT
          COUNT(*)                                                AS total,
          SUM(is_sla_breached)                                   AS sla_breached,
          SUM(1 - is_sla_breached)                               AS sla_met,
          ROUND(AVG(resolution_hours), 2)                        AS avg_resolution_hours,
          ROUND(SUM(is_sla_breached) / NULLIF(COUNT(*),0) * 100, 2) AS breach_rate,
          COUNT(DISTINCT agent_id)                               AS active_agents
        FROM analytics_complaints
      `),

      pool.query(`
        SELECT
          priority,
          COUNT(*)                                               AS total,
          SUM(is_sla_breached)                                   AS breached,
          ROUND(SUM(is_sla_breached) / NULLIF(COUNT(*),0) * 100, 2) AS breach_rate,
          ROUND(AVG(resolution_hours), 2)                        AS avg_resolution_hours
        FROM analytics_complaints
        GROUP BY priority
        ORDER BY FIELD(priority,'Critical','High','Medium','Low')
      `),

      pool.query(`
        SELECT
          category_name,
          COUNT(*)                                               AS total,
          SUM(is_sla_breached)                                   AS breached,
          ROUND(AVG(resolution_hours), 2)                        AS avg_resolution_hours,
          ROUND(SUM(is_sla_breached) / NULLIF(COUNT(*),0) * 100, 2) AS breach_rate
        FROM analytics_complaints
        GROUP BY category_name
        ORDER BY total DESC
        LIMIT 10
      `),

      pool.query(`
        SELECT
          month_year,
          COUNT(*)                   AS total,
          SUM(is_sla_breached)       AS breached,
          ROUND(AVG(resolution_hours), 2) AS avg_resolution_hours
        FROM analytics_complaints
        GROUP BY month_year
        ORDER BY month_year
        LIMIT 12
      `),

      pool.query(`
        SELECT
          agent_name,
          SUM(total_assigned)              AS total_assigned,
          SUM(total_resolved)              AS total_resolved,
          ROUND(AVG(sla_compliance_rate), 2) AS sla_compliance_rate,
          ROUND(AVG(avg_resolution_hours), 2) AS avg_resolution_hours,
          ROUND(AVG(avg_customer_rating), 2)  AS avg_rating,
          SUM(escalation_count)            AS escalation_count
        FROM analytics_agent_performance
        WHERE agent_name IS NOT NULL
        GROUP BY agent_name
        ORDER BY total_resolved DESC
        LIMIT 10
      `),
    ]);

    res.json({
      success: true,
      data: {
        summary:       summary.rows[0],
        slaByPriority: slaByPriority.rows,
        categoryStats: categoryStats.rows,
        monthlyTrend:  monthlyTrend.rows,
        topAgents:     topAgents.rows,
      },
    });
  } catch (err) {
    console.error('Analytics dashboard error:', err);
    res.status(500).json({ success: false, message: 'Server error fetching analytics' });
  }
};

// GET /api/analytics/sla-report?from=YYYY-MM-DD&to=YYYY-MM-DD&priority=High
const getSLAReport = async (req, res) => {
  const { from, to, priority } = req.query;
  try {
    let where  = '1=1';
    const params = [];
    if (from)     { params.push(from);     where += ' AND report_date >= ?'; }
    if (to)       { params.push(to);       where += ' AND report_date <= ?'; }
    if (priority) { params.push(priority); where += ' AND priority = ?'; }

    const [records, summary] = await Promise.all([
      pool.query(`
        SELECT report_date, priority, total_complaints, sla_met, sla_breached,
               breach_rate, avg_resolution_hours, avg_breach_hours
        FROM analytics_sla_reports WHERE ${where}
        ORDER BY report_date DESC, priority LIMIT 500
      `, params),

      pool.query(`
        SELECT
          priority,
          SUM(total_complaints)                                       AS total,
          SUM(sla_met)                                                AS met,
          SUM(sla_breached)                                           AS breached,
          ROUND(SUM(sla_breached) / NULLIF(SUM(total_complaints),0) * 100, 2) AS breach_rate,
          ROUND(AVG(avg_resolution_hours), 2)                         AS avg_resolution_hours
        FROM analytics_sla_reports WHERE ${where}
        GROUP BY priority
        ORDER BY FIELD(priority,'Critical','High','Medium','Low')
      `, params),
    ]);

    res.json({ success: true, data: { records: records.rows, summary: summary.rows } });
  } catch (err) {
    console.error('SLA report error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /api/analytics/category-analysis
const getCategoryAnalysis = async (req, res) => {
  try {
    const [categories, trend] = await Promise.all([
      pool.query(`
        SELECT
          category_name,
          COUNT(*)                                               AS total,
          SUM(is_sla_breached)                                   AS breached,
          SUM(status IN ('Resolved','Closed'))                   AS resolved,
          ROUND(AVG(resolution_hours), 2)                        AS avg_resolution_hours,
          ROUND(SUM(is_sla_breached) / NULLIF(COUNT(*),0) * 100, 2) AS breach_rate
        FROM analytics_complaints
        GROUP BY category_name
        ORDER BY total DESC
      `),

      pool.query(`
        SELECT category_name, month_year, COUNT(*) AS total
        FROM analytics_complaints
        GROUP BY category_name, month_year
        ORDER BY month_year, category_name
        LIMIT 300
      `),
    ]);

    res.json({ success: true, data: { categories: categories.rows, trend: trend.rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /api/analytics/resolution-trends
const getResolutionTrends = async (req, res) => {
  try {
    const [monthly, byPriority] = await Promise.all([
      pool.query(`
        SELECT
          month_year,
          COUNT(*)                                         AS total,
          SUM(status IN ('Resolved','Closed'))             AS resolved,
          ROUND(AVG(resolution_hours), 2)                  AS avg_resolution_hours,
          ROUND(MIN(resolution_hours), 2)                  AS min_resolution_hours,
          ROUND(MAX(resolution_hours), 2)                  AS max_resolution_hours,
          SUM(is_sla_breached)                             AS breached
        FROM analytics_complaints
        GROUP BY month_year
        ORDER BY month_year
      `),

      pool.query(`
        SELECT
          month_year,
          priority,
          ROUND(AVG(resolution_hours), 2) AS avg_resolution_hours,
          COUNT(*)                        AS total,
          SUM(is_sla_breached)            AS breached
        FROM analytics_complaints
        GROUP BY month_year, priority
        ORDER BY month_year, FIELD(priority,'Critical','High','Medium','Low')
      `),
    ]);

    res.json({ success: true, data: { monthly: monthly.rows, byPriority: byPriority.rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /api/analytics/agent-performance?month=YYYY-MM
const getAgentPerformance = async (req, res) => {
  const { month } = req.query;
  try {
    let where  = 'agent_name IS NOT NULL';
    const params = [];
    if (month) { params.push(month); where += ' AND report_month = ?'; }

    const [agents, monthly] = await Promise.all([
      pool.query(`
        SELECT
          agent_name, agent_id,
          SUM(total_assigned)                                          AS total_assigned,
          SUM(total_resolved)                                          AS total_resolved,
          ROUND(SUM(total_resolved) / NULLIF(SUM(total_assigned),0) * 100, 2) AS resolution_rate,
          ROUND(AVG(avg_resolution_hours), 2)                          AS avg_resolution_hours,
          ROUND(AVG(sla_compliance_rate), 2)                           AS sla_compliance_rate,
          ROUND(AVG(avg_customer_rating), 2)                           AS avg_customer_rating,
          SUM(escalation_count)                                        AS escalation_count
        FROM analytics_agent_performance
        WHERE ${where}
        GROUP BY agent_name, agent_id
        ORDER BY total_resolved DESC
      `, params),

      pool.query(`
        SELECT agent_name, report_month, total_assigned, total_resolved,
               sla_compliance_rate, avg_customer_rating, escalation_count
        FROM analytics_agent_performance
        WHERE agent_name IS NOT NULL
        ORDER BY report_month, agent_name
        LIMIT 300
      `),
    ]);

    res.json({ success: true, data: { agents: agents.rows, monthly: monthly.rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// POST /api/analytics/etl/run
const runETL = async (req, res) => {
  try {
    const result = await runPipeline();
    res.json({ success: true, message: 'ETL pipeline completed successfully', data: result });
  } catch (err) {
    console.error('ETL run error:', err);
    res.status(500).json({ success: false, message: `ETL failed: ${err.message}` });
  }
};

// GET /api/analytics/etl/status
const getETLStatus = async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT id, job_name, status, records_extracted, records_transformed,
             records_loaded, error_message, started_at, completed_at, duration_seconds
      FROM etl_job_log ORDER BY started_at DESC LIMIT 20
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = {
  getAnalyticsDashboard, getSLAReport, getCategoryAnalysis,
  getResolutionTrends, getAgentPerformance, runETL, getETLStatus,
};

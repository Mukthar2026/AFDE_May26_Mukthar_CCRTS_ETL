const pool    = require('../config/db');
const { extract }   = require('./extract');
const { transform } = require('./transform');
const { load }      = require('./load');

async function runPipeline() {
  const startTime = Date.now();

  // Create job log entry — use insertId since etl_job_log.id is AUTO_INCREMENT
  const jobResult = await pool.query(
    `INSERT INTO etl_job_log (job_name, status, started_at) VALUES (?, ?, NOW())`,
    ['complaint_analytics_etl', 'running']
  );
  const jobId = jobResult.insertId;

  try {
    console.log(`[ETL] Job #${jobId} started`);

    const rawRecords         = await extract();
    console.log(`[ETL] Extracted ${rawRecords.length} records`);

    const transformedRecords = transform(rawRecords);
    console.log(`[ETL] Transformed ${transformedRecords.length} records`);

    const loadedCount        = await load(transformedRecords, jobId);
    console.log(`[ETL] Loaded ${loadedCount} records`);

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    await pool.query(
      `UPDATE etl_job_log SET
         status              = 'completed',
         records_extracted   = ?,
         records_transformed = ?,
         records_loaded      = ?,
         completed_at        = NOW(),
         duration_seconds    = ?
       WHERE id = ?`,
      [rawRecords.length, transformedRecords.length, loadedCount, duration, jobId]
    );

    console.log(`[ETL] Job #${jobId} completed in ${duration}s`);
    return { jobId, extracted: rawRecords.length, transformed: transformedRecords.length, loaded: loadedCount, duration };

  } catch (err) {
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    await pool.query(
      `UPDATE etl_job_log SET status='failed', error_message=?, completed_at=NOW(), duration_seconds=? WHERE id=?`,
      [err.message, duration, jobId]
    );
    console.error(`[ETL] Job #${jobId} failed:`, err.message);
    throw err;
  }
}

if (require.main === module) {
  runPipeline()
    .then(r => { console.log('ETL result:', r); process.exit(0); })
    .catch(() => process.exit(1));
}

module.exports = { runPipeline };

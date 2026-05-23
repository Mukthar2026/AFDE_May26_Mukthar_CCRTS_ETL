const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host:              process.env.DB_HOST     || 'localhost',
  port:              parseInt(process.env.DB_PORT) || 3306,
  database:          process.env.DB_NAME     || 'complaint_tracker',
  user:              process.env.DB_USER     || 'root',
  password:          process.env.DB_PASSWORD || '',
  waitForConnections: true,
  connectionLimit:   20,
  queueLimit:        0,
  dateStrings:       false,
});

/**
 * Convert PostgreSQL $1,$2... placeholders to MySQL ?.
 * If SQL already uses ? placeholders, pass params through unchanged.
 * Handles repeated $N references (e.g. $2 appearing twice maps params[1] twice).
 */
function toMySQL(sql, params = []) {
  if (!/\$\d+/.test(sql)) return [sql, params];
  const args = [];
  const query = sql.replace(/\$(\d+)/g, (_, n) => {
    args.push(params[parseInt(n, 10) - 1]);
    return '?';
  });
  return [query, args];
}

// pg-compatible pool wrapper
const db = {
  /**
   * Execute a query.
   * Returns { rows, insertId, affectedRows } — identical shape to pg for SELECT results.
   */
  query: async (sql, params = []) => {
    const [query, args] = toMySQL(sql, params);
    const [result] = await pool.query(query, args);
    if (Array.isArray(result)) return { rows: result };
    return { rows: [], insertId: result.insertId, affectedRows: result.affectedRows };
  },

  /**
   * Acquire a connection for transactions.
   * Translates BEGIN/COMMIT/ROLLBACK to the mysql2 transaction API.
   */
  connect: async () => {
    const conn = await pool.getConnection();
    return {
      query: async (sql, params = []) => {
        const trimmed = sql.trim().toUpperCase();
        if (trimmed === 'BEGIN')    { await conn.beginTransaction(); return { rows: [] }; }
        if (trimmed === 'COMMIT')   { await conn.commit();           return { rows: [] }; }
        if (trimmed === 'ROLLBACK') { await conn.rollback();         return { rows: [] }; }

        const [query, args] = toMySQL(sql, params);
        const [result] = await conn.query(query, args);
        if (Array.isArray(result)) return { rows: result };
        return { rows: [], insertId: result.insertId, affectedRows: result.affectedRows };
      },
      release: () => conn.release(),
    };
  },
};

// Verify connectivity at startup
pool.getConnection()
  .then(conn => { console.log('✅ Connected to MySQL database'); conn.release(); })
  .catch(err  => console.error('❌ MySQL connection error:', err.message));

module.exports = db;

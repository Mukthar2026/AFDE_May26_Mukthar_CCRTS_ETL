/**
 * Phase 2 Dataset Generator — MySQL edition
 * Creates 5 agents, 20 customers, 250+ complaints across 12 months.
 * Run: node src/etl/generateDataset.js
 */
const pool   = require('../config/db');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const addHours   = (date, h) => new Date(date.getTime() + h * 3_600_000);
const randomItem = arr => arr[Math.floor(Math.random() * arr.length)];
const rand       = (min, max) => Math.random() * (max - min) + min;
const randInt    = (min, max) => Math.floor(rand(min, max + 1));

const SLA_HOURS    = { Low: 72, Medium: 48, High: 24, Critical: 4 };
const PRIORITIES   = ['Low','Medium','High','Critical'];
const PRI_WEIGHTS  = [0.25, 0.40, 0.25, 0.10];
const STATUSES     = ['Open','Assigned','In Progress','Pending Customer Response','Escalated','Resolved','Closed'];
const STA_WEIGHTS  = [0.08, 0.08, 0.12, 0.05, 0.07, 0.30, 0.30];

function weighted(items, weights) {
  let acc = 0; const r = Math.random();
  for (let i = 0; i < items.length; i++) { acc += weights[i]; if (r <= acc) return items[i]; }
  return items[items.length - 1];
}

const TITLES = {
  'Billing Issues':               ['Incorrect charge on bill','Double billing for subscription','Unauthorized credit card charge','Invoice amount mismatch','Refund not processed','Overcharged for service plan','Billing cycle error'],
  'Service Disruption':           ['Internet service down','Scheduled maintenance not notified','Intermittent connectivity','Complete service outage','Degraded performance','Network packet loss','Service unavailable during peak hours'],
  'Product Defects':              ['Product arrived damaged','Item not matching description','Defective hardware component','Software bug affecting usage','Product stopped working','Battery draining rapidly','Screen flickering issue'],
  'Technical Problems':           ['Login not working','App crashes on startup','Data sync failing','Integration error','API timeout','Dashboard not loading','Export feature broken'],
  'Delivery Delays':              ['Package not delivered on time','Order status not updated','Wrong item delivered','Package lost in transit','Delivery address mismatch','Courier failed delivery attempt','Delayed due to weather'],
  'Account Issues':               ['Cannot access account','Password reset not working','Account suspended without reason','Profile update failing','Two-factor auth broken','Email verification link expired','Subscription auto-renew failed'],
  'Customer Service Complaints':  ['Rude agent interaction','Long wait times','Issue not resolved after multiple contacts','Promised callback not received','Misinformation provided','Agent disconnected mid-call','Unhelpful response to ticket'],
};

const CUSTOMER_NAMES = ['Priya Sharma','Rahul Gupta','Anita Singh','Vikram Mehta','Sunita Patel','Amit Kumar','Neha Joshi','Rajesh Nair','Kavita Reddy','Suresh Pillai','Meena Iyer','Deepak Verma','Pooja Agarwal','Manoj Tiwari','Swati Bhatt','Kiran Desai','Ritu Saxena','Arun Mishra','Geeta Chandra','Vivek Srivastava'];
const AGENT_NAMES   = ['Alice Nguyen','Ben Carter','Clara Mendes','Daniel Osei','Eva Kowalski'];

function toMySQLDatetime(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

async function generateDataset() {
  try {
    // Fetch roles
    const { rows: roleRows } = await pool.query('SELECT role_id, role_name FROM roles');
    const roleMap = Object.fromEntries(roleRows.map(r => [r.role_name, r.role_id]));

    // Fetch categories
    const { rows: categories } = await pool.query('SELECT category_id, category_name FROM categories WHERE is_active = 1');

    const agentHash = await bcrypt.hash('Agent@1234', 12);
    const custHash  = await bcrypt.hash('Customer@1234', 12);

    // ── Create / resolve 5 agents ──────────────────────────────────────────────
    const agentIds = [];
    for (let i = 0; i < AGENT_NAMES.length; i++) {
      const email = `agent${i + 1}@complainttracker.com`;
      const existing = await pool.query('SELECT user_id FROM users WHERE email = ?', [email]);
      if (existing.rows.length) {
        agentIds.push(existing.rows[0].user_id);
      } else {
        const id = uuidv4();
        await pool.query(
          'INSERT INTO users (user_id, name, email, password, role_id, phone) VALUES (?,?,?,?,?,?)',
          [id, AGENT_NAMES[i], email, agentHash, roleMap['Support Agent'], `+91-9876${500000 + i}`]
        );
        agentIds.push(id);
      }
    }

    // ── Create / resolve 20 customers ─────────────────────────────────────────
    const customerIds = [];
    for (let i = 0; i < CUSTOMER_NAMES.length; i++) {
      const email = `customer${i + 1}@example.com`;
      const existing = await pool.query('SELECT user_id FROM users WHERE email = ?', [email]);
      if (existing.rows.length) {
        customerIds.push(existing.rows[0].user_id);
      } else {
        const id = uuidv4();
        await pool.query(
          'INSERT INTO users (user_id, name, email, password, role_id, phone) VALUES (?,?,?,?,?,?)',
          [id, CUSTOMER_NAMES[i], email, custHash, roleMap['Customer'], `+91-9${String(800000000 + i * 7).slice(0, 9)}`]
        );
        customerIds.push(id);
      }
    }

    // ── Generate complaints across last 12 months ──────────────────────────────
    const now     = new Date();
    let   seqBase = 5000;
    let   inserted = 0;

    for (let mOffset = 11; mOffset >= 0; mOffset--) {
      const refDate     = new Date(now.getFullYear(), now.getMonth() - mOffset, 1);
      const year        = refDate.getFullYear();
      const monthPad    = String(refDate.getMonth() + 1).padStart(2, '0');
      const daysInMonth = new Date(year, refDate.getMonth() + 1, 0).getDate();

      for (let j = 0; j < randInt(20, 25); j++) {
        seqBase++;
        const cat        = randomItem(categories);
        const priority   = weighted(PRIORITIES, PRI_WEIGHTS);
        const status     = weighted(STATUSES, STA_WEIGHTS);
        const slaH       = SLA_HOURS[priority];
        const customerId = randomItem(customerIds);
        const agentId    = status === 'Open' ? null : randomItem(agentIds);

        const day       = randInt(1, Math.min(daysInMonth, 28));
        const createdAt = new Date(year, refDate.getMonth(), day, randInt(8, 21), randInt(0, 59));
        const slaDeadline = addHours(createdAt, slaH);

        let resolvedAt = null;
        if (['Resolved','Closed'].includes(status)) {
          const breached = Math.random() < 0.20;
          resolvedAt = addHours(createdAt, breached ? rand(slaH * 1.05, slaH * 1.80) : rand(slaH * 0.25, slaH * 0.92));
          if (resolvedAt > now) resolvedAt = new Date(now.getTime() - 3_600_000);
        }

        const title           = randomItem(TITLES[cat.category_name] || ['General complaint']);
        const complaintNumber = `CMP-${year}${monthPad}-${String(seqBase).padStart(4,'0')}`;
        const complaintId     = uuidv4();

        // Check for number collision
        const collision = await pool.query('SELECT complaint_id FROM complaints WHERE complaint_number = ?', [complaintNumber]);
        if (collision.rows.length) continue;

        await pool.query(
          `INSERT INTO complaints
             (complaint_id, complaint_number, customer_id, agent_id, category_id,
              title, description, priority, status, sla_deadline, resolved_at, created_at, updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            complaintId, complaintNumber, customerId, agentId, cat.category_id,
            title,
            `Customer reported: ${title}. This is a ${priority.toLowerCase()} priority complaint in the ${cat.category_name} category. Requires attention per SLA of ${slaH}h.`,
            priority, status,
            toMySQLDatetime(slaDeadline),
            resolvedAt ? toMySQLDatetime(resolvedAt) : null,
            toMySQLDatetime(createdAt),
            toMySQLDatetime(resolvedAt || createdAt),
          ]
        );
        inserted++;

        // History entry
        if (agentId) {
          await pool.query(
            `INSERT INTO complaint_history (complaint_id, updated_by, old_status, new_status, comment, updated_at)
             VALUES (?,?,'Open',?,'Assigned to agent',?)`,
            [complaintId, agentId, status === 'Open' ? 'Assigned' : status, toMySQLDatetime(createdAt)]
          );
        }

        // Feedback for 70% of resolved/closed
        if (['Resolved','Closed'].includes(status) && Math.random() < 0.70) {
          const rating  = Math.random() < 0.20 ? randInt(1,2) : randInt(3,5);
          const comment = rating >= 4 ? 'Issue resolved promptly.' : rating === 3 ? 'Resolved but took longer than expected.' : 'Not satisfied with the resolution.';
          await pool.query(
            `INSERT IGNORE INTO feedback (complaint_id, customer_id, rating, comments, submitted_at)
             VALUES (?,?,?,?,?)`,
            [complaintId, customerId, rating, comment, toMySQLDatetime(resolvedAt || createdAt)]
          );
        }
      }
    }

    console.log(`✅ Dataset generated: ${inserted} complaint records over 12 months`);
    console.log(`   Agents: ${agentIds.length} | Customers: ${customerIds.length}`);
    return inserted;
  } catch (err) {
    console.error('❌ Dataset generation failed:', err.message);
    throw err;
  }
}

generateDataset()
  .then(n => { console.log(`\n📊 Complete — ${n} records ready. Run: npm run etl`); process.exit(0); })
  .catch(() => process.exit(1));

const pool   = require('./db');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const seed = async () => {
  try {
    // Roles — INSERT IGNORE skips duplicates
    await pool.query(`
      INSERT IGNORE INTO roles (role_name, description) VALUES
        ('Admin',                    'Full system access'),
        ('Support Agent',            'Handle and resolve complaints'),
        ('Supervisor',               'Monitor escalations and SLA'),
        ('Customer',                 'Register and track complaints'),
        ('Quality Team',             'Analyze complaint trends')
    `);

    // Categories
    await pool.query(`
      INSERT IGNORE INTO categories (category_name, description) VALUES
        ('Billing Issues',              'Payment and billing related complaints'),
        ('Service Disruption',          'Service outages and disruptions'),
        ('Product Defects',             'Defective products and quality issues'),
        ('Technical Problems',          'Technical glitches and errors'),
        ('Delivery Delays',             'Late or missing deliveries'),
        ('Account Issues',              'Account access and management'),
        ('Customer Service Complaints', 'Issues with support staff')
    `);

    // SLA Rules
    await pool.query(`
      INSERT IGNORE INTO sla_rules (priority, resolution_hours, escalation_hours) VALUES
        ('Low',      72, 60),
        ('Medium',   48, 36),
        ('High',     24, 18),
        ('Critical',  4,  2)
    `);

    // Default users — check first to get role IDs, then insert if missing
    const roles = await pool.query('SELECT role_id, role_name FROM roles');
    const roleMap = Object.fromEntries(roles.rows.map(r => [r.role_name, r.role_id]));

    const users = [
      { id: uuidv4(), name: 'System Administrator', email: 'admin@complainttracker.com',      password: 'Admin@1234',      role: 'Admin'         },
      { id: uuidv4(), name: 'John Agent',            email: 'agent@complainttracker.com',      password: 'Agent@1234',      role: 'Support Agent', phone: '+91-9876543210' },
      { id: uuidv4(), name: 'Sarah Supervisor',      email: 'supervisor@complainttracker.com', password: 'Supervisor@1234', role: 'Supervisor',    phone: '+91-9876543211' },
      { id: uuidv4(), name: 'Alice Customer',        email: 'customer@complainttracker.com',   password: 'Customer@1234',   role: 'Customer',      phone: '+91-9876543212' },
    ];

    for (const u of users) {
      const existing = await pool.query('SELECT user_id FROM users WHERE email = ?', [u.email]);
      if (existing.rows.length) continue;
      const hashed = await bcrypt.hash(u.password, 12);
      await pool.query(
        'INSERT INTO users (user_id, name, email, password, role_id, phone) VALUES (?,?,?,?,?,?)',
        [u.id, u.name, u.email, hashed, roleMap[u.role], u.phone || null]
      );
    }

    console.log('✅ Seed data inserted successfully');
    console.log('\n🔐 Default Credentials:');
    console.log('   Admin:      admin@complainttracker.com / Admin@1234');
    console.log('   Agent:      agent@complainttracker.com / Agent@1234');
    console.log('   Supervisor: supervisor@complainttracker.com / Supervisor@1234');
    console.log('   Customer:   customer@complainttracker.com / Customer@1234');
  } catch (err) {
    console.error('❌ Seeding failed:', err.message);
    throw err;
  }
};

seed()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));

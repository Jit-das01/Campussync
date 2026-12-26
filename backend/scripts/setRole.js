// Usage: npm run set-role -- <roll_no> <student|organizer|admin>
require('dotenv').config();
const pool = require('../config/db');

const ROLES = ['student', 'organizer', 'admin'];

async function main() {
  const [rollNo, role] = process.argv.slice(2);
  if (!rollNo || !ROLES.includes(role)) {
    console.error('Usage: npm run set-role -- <roll_no> <student|organizer|admin>');
    process.exitCode = 1;
    return;
  }
  const { rowCount } = await pool.query('UPDATE users SET role = $1 WHERE roll_no = $2', [role, rollNo]);
  console.log(rowCount ? `${rollNo} is now ${role}` : `No user with roll number ${rollNo}`);
  if (!rowCount) process.exitCode = 1;
}

main().catch((err) => { console.error(err.message); process.exitCode = 1; }).finally(() => pool.end());

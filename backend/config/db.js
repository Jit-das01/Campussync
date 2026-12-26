const { Pool } = require('pg');
require('dotenv').config();

// Hosted databases (Render, Neon, ...) need SSL; set DATABASE_SSL=false for a local one.
const ssl = process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false };

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl,
});

module.exports = pool;

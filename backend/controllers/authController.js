const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { validateRegister, validateLogin } = require('../lib/validate');

// Compared against when the roll number is unknown, so a missing user and a
// wrong password take the same time and return the same message.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

function codesMatch(given, expected) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

exports.register = async (req, res) => {
  const { value, errors } = validateRegister(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0], errors });

  // Anyone can sign up as a student. Organizers need the invite code configured
  // on the server; admins can only be created with `npm run set-role`.
  if (value.role === 'organizer') {
    const expected = process.env.ORGANIZER_CODE;
    if (!expected || !codesMatch(value.organizer_code, expected)) {
      return res.status(403).json({ message: 'A valid organizer invite code is required' });
    }
  }

  try {
    const hash = await bcrypt.hash(value.password, 10);
    await db.query(
      'INSERT INTO users (name,roll_no,email,password,department,role) VALUES ($1,$2,$3,$4,$5,$6)',
      [value.name, value.roll_no, value.email, hash, value.department, value.role]
    );
    res.status(201).json({ message: 'Registered successfully' });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Roll number or email is already registered' });
    throw err;
  }
};

exports.login = async (req, res) => {
  const { value, errors } = validateLogin(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0] });

  const result = await db.query('SELECT * FROM users WHERE roll_no = $1', [value.roll_no]);
  const user = result.rows[0];
  const match = await bcrypt.compare(value.password, user ? user.password : DUMMY_HASH);
  if (!user || !match) return res.status(401).json({ message: 'Invalid roll number or password' });

  const token = jwt.sign({ id: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, name: user.name, role: user.role, department: user.department } });
};

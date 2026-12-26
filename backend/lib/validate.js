// Small, dependency-free request validators. Each returns { value, errors }.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const str = (v) => (typeof v === 'string' ? v.trim() : '');

function parseId(v) {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function validateRegister(body = {}) {
  const errors = [];
  const value = {
    name: str(body.name),
    roll_no: str(body.roll_no),
    email: str(body.email).toLowerCase(),
    password: typeof body.password === 'string' ? body.password : '',
    department: str(body.department),
    role: str(body.role) || 'student',
    organizer_code: str(body.organizer_code),
  };
  if (!value.name || value.name.length > 100) errors.push('Name is required (max 100 characters)');
  if (!value.roll_no || value.roll_no.length > 50) errors.push('Roll number is required (max 50 characters)');
  if (!EMAIL_RE.test(value.email) || value.email.length > 100) errors.push('A valid email is required');
  // bcrypt only uses the first 72 bytes, so longer passwords would be silently truncated
  if (value.password.length < 8) errors.push('Password must be at least 8 characters');
  if (Buffer.byteLength(value.password) > 72) errors.push('Password must be at most 72 bytes');
  if (value.department.length > 100) errors.push('Department is too long');
  if (!['student', 'organizer'].includes(value.role)) errors.push('Role must be student or organizer');
  return { value, errors };
}

function validateLogin(body = {}) {
  const value = { roll_no: str(body.roll_no), password: typeof body.password === 'string' ? body.password : '' };
  const errors = [];
  if (!value.roll_no || !value.password) errors.push('Roll number and password are required');
  return { value, errors };
}

function validateEvent(body = {}) {
  const errors = [];
  const capacity = Number(body.capacity);
  const date = new Date(body.date);
  const value = {
    title: str(body.title),
    description: str(body.description),
    date: body.date,
    venue: str(body.venue),
    capacity,
    department: str(body.department) || 'ALL',
  };
  if (!value.title || value.title.length > 200) errors.push('Title is required (max 200 characters)');
  if (value.description.length > 5000) errors.push('Description is too long (max 5000 characters)');
  if (!body.date || Number.isNaN(date.getTime())) errors.push('A valid date is required');
  if (!value.venue || value.venue.length > 200) errors.push('Venue is required (max 200 characters)');
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100000) errors.push('Capacity must be a whole number from 1 to 100000');
  if (value.department.length > 100) errors.push('Department is too long');
  return { value, errors };
}

module.exports = { parseId, validateRegister, validateLogin, validateEvent };

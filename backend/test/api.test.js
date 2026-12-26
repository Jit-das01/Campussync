// Integration tests against a real Postgres. Skipped unless TEST_DATABASE_URL is set.
//   TEST_DATABASE_URL=postgres://user:pass@localhost:5432/campussync_test npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const URL_ = process.env.TEST_DATABASE_URL;
const skip = !URL_ && 'TEST_DATABASE_URL is not set';

let server, base, db;

async function call(method, route, { token, body } = {}) {
  const res = await fetch(base + route, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

async function signUp(n, extra = {}) {
  const user = { name: `User ${n}`, roll_no: `R${n}`, email: `u${n}@example.com`, password: 'password123', department: 'BCA', ...extra };
  const reg = await call('POST', '/api/auth/register', { body: user });
  const login = await call('POST', '/api/auth/login', { body: { roll_no: user.roll_no, password: user.password } });
  return { reg, token: login.body.token, id: login.body.user && login.body.user.id };
}

async function makeOrganizer(n) {
  const u = await signUp(n);
  await db.query("UPDATE users SET role = 'organizer' WHERE id = $1", [u.id]);
  // log in again so the token carries the new role
  const login = await call('POST', '/api/auth/login', { body: { roll_no: `R${n}`, password: 'password123' } });
  return { ...u, token: login.body.token };
}

const event = (capacity = 10) => ({ title: 'Hack Night', date: '2027-03-01T18:00', venue: 'Lab 1', capacity });

test.before(async () => {
  if (skip) return;
  process.env.DATABASE_URL = URL_;
  process.env.DATABASE_SSL = 'false';
  process.env.JWT_SECRET = 'test-secret';
  process.env.ORGANIZER_CODE = 'letmein';
  execFileSync('node', [path.join(__dirname, '../scripts/initDb.js')], { env: process.env, stdio: 'ignore' });
  db = require('../config/db');
  const app = require('../server');
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});

test.beforeEach(async () => {
  if (skip) return;
  await db.query('TRUNCATE registrations, events, users RESTART IDENTITY CASCADE');
});

test.after(async () => {
  if (skip) return;
  await new Promise((resolve) => server.close(resolve));
  await db.end();
});

test('health check reaches the database', { skip }, async () => {
  const r = await call('GET', '/api/health');
  assert.equal(r.status, 200);
});

test('nobody can register as admin, organizers need the invite code', { skip }, async () => {
  assert.equal((await signUp(1, { role: 'admin' })).reg.status, 400);
  assert.equal((await signUp(2, { role: 'organizer' })).reg.status, 403);
  assert.equal((await signUp(3, { role: 'organizer', organizer_code: 'wrong' })).reg.status, 403);
  assert.equal((await signUp(4, { role: 'organizer', organizer_code: 'letmein' })).reg.status, 201);
});

test('duplicate roll number returns 409 and login errors are uniform', { skip }, async () => {
  await signUp(1);
  assert.equal((await signUp(1)).reg.status, 409);
  const unknown = await call('POST', '/api/auth/login', { body: { roll_no: 'nobody', password: 'password123' } });
  const wrong = await call('POST', '/api/auth/login', { body: { roll_no: 'R1', password: 'wrongwrong' } });
  assert.equal(unknown.status, 401);
  assert.deepEqual(unknown.body, wrong.body);
});

test('students cannot create events; organizers can; only the owner can delete', { skip }, async () => {
  const student = await signUp(1);
  assert.equal((await call('POST', '/api/events', { token: student.token, body: event() })).status, 403);

  const owner = await makeOrganizer(2);
  const other = await makeOrganizer(3);
  const created = await call('POST', '/api/events', { token: owner.token, body: event() });
  assert.equal(created.status, 201);
  const id = created.body.event.id;

  assert.equal((await call('DELETE', `/api/events/${id}`, { token: other.token })).status, 403);
  assert.equal((await call('POST', '/api/events', { token: owner.token, body: { ...event(), capacity: 0 } })).status, 400);
  assert.equal((await call('DELETE', `/api/events/${id}`, { token: owner.token })).status, 200);
});

test('the last seat can only be taken once, even with concurrent requests', { skip }, async () => {
  const org = await makeOrganizer(1);
  const { body } = await call('POST', '/api/events', { token: org.token, body: event(1) });
  const students = await Promise.all([10, 11, 12, 13, 14].map((n) => signUp(n)));

  const results = await Promise.all(
    students.map((s) => call('POST', '/api/registrations', { token: s.token, body: { event_id: body.event.id } }))
  );
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  assert.equal(results.filter((r) => r.status === 400).length, 4);

  const after = await call('GET', `/api/events/${body.event.id}`);
  assert.equal(after.body.seats_left, 0);
});

test('duplicate registration is rejected without using a second seat', { skip }, async () => {
  const org = await makeOrganizer(1);
  const { body } = await call('POST', '/api/events', { token: org.token, body: event(5) });
  const s = await signUp(2);
  assert.equal((await call('POST', '/api/registrations', { token: s.token, body: { event_id: body.event.id } })).status, 201);
  assert.equal((await call('POST', '/api/registrations', { token: s.token, body: { event_id: body.event.id } })).status, 409);
  assert.equal((await call('GET', `/api/events/${body.event.id}`)).body.seats_left, 4);
});

test('cancelling frees the seat; checked-in tickets cannot be cancelled', { skip }, async () => {
  const org = await makeOrganizer(1);
  const { body } = await call('POST', '/api/events', { token: org.token, body: event(2) });
  const a = await signUp(2);
  const b = await signUp(3);
  const ra = await call('POST', '/api/registrations', { token: a.token, body: { event_id: body.event.id } });
  const rb = await call('POST', '/api/registrations', { token: b.token, body: { event_id: body.event.id } });

  assert.equal((await call('DELETE', `/api/registrations/${ra.body.id}`, { token: b.token })).status, 404); // not theirs
  assert.equal((await call('DELETE', `/api/registrations/${ra.body.id}`, { token: a.token })).status, 200);
  assert.equal((await call('GET', `/api/events/${body.event.id}`)).body.seats_left, 1);

  assert.equal((await call('PATCH', `/api/registrations/${rb.body.id}/attend`, { token: b.token })).status, 403);
  assert.equal((await call('PATCH', `/api/registrations/${rb.body.id}/attend`, { token: org.token })).status, 200);
  assert.equal((await call('DELETE', `/api/registrations/${rb.body.id}`, { token: b.token })).status, 404);
});

test('deleting an event with registrations works', { skip }, async () => {
  const org = await makeOrganizer(1);
  const { body } = await call('POST', '/api/events', { token: org.token, body: event(5) });
  const s = await signUp(2);
  await call('POST', '/api/registrations', { token: s.token, body: { event_id: body.event.id } });
  assert.equal((await call('DELETE', `/api/events/${body.event.id}`, { token: org.token })).status, 200);
  assert.equal((await call('GET', '/api/registrations/mine', { token: s.token })).body.length, 0);
});

test('bad input and bad ids return 4xx, not 500', { skip }, async () => {
  const s = await signUp(1);
  assert.equal((await call('GET', '/api/events/abc')).status, 400);
  assert.equal((await call('GET', '/api/events/999')).status, 404);
  assert.equal((await call('POST', '/api/registrations', { token: s.token, body: { event_id: 'x' } })).status, 400);
  assert.equal((await call('POST', '/api/registrations', { token: s.token, body: { event_id: 999 } })).status, 404);
  assert.equal((await call('GET', '/api/registrations/mine')).status, 401);
});

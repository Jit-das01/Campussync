const test = require('node:test');
const assert = require('node:assert/strict');
const { parseId, validateRegister, validateLogin, validateEvent } = require('../lib/validate');

const goodUser = { name: 'Asha', roll_no: 'BCA001', email: 'Asha@Example.com', password: 'longenough1', department: 'BCA' };
const goodEvent = { title: 'Hackathon', date: '2027-02-01T10:00', venue: 'Lab 2', capacity: '50' };

test('parseId accepts positive integers only', () => {
  assert.equal(parseId('7'), 7);
  for (const bad of ['0', '-1', '1.5', 'abc', '', undefined, null]) assert.equal(parseId(bad), null);
});

test('validateRegister accepts a good payload and normalises the email', () => {
  const { value, errors } = validateRegister(goodUser);
  assert.deepEqual(errors, []);
  assert.equal(value.email, 'asha@example.com');
  assert.equal(value.role, 'student');
});

test('validateRegister rejects short passwords, bad emails and admin role', () => {
  const { errors } = validateRegister({ ...goodUser, password: 'short', email: 'nope', role: 'admin' });
  assert.equal(errors.length, 3);
});

test('validateRegister rejects missing and non-string fields', () => {
  assert.ok(validateRegister({}).errors.length >= 4);
  assert.ok(validateRegister({ ...goodUser, name: { $ne: 1 } }).errors.length >= 1);
});

test('validateRegister caps password length at 72 bytes', () => {
  assert.ok(validateRegister({ ...goodUser, password: 'x'.repeat(73) }).errors.length >= 1);
});

test('validateLogin needs both fields', () => {
  assert.equal(validateLogin({ roll_no: 'a', password: 'b' }).errors.length, 0);
  assert.equal(validateLogin({ roll_no: 'a' }).errors.length, 1);
});

test('validateEvent accepts a good payload', () => {
  const { value, errors } = validateEvent(goodEvent);
  assert.deepEqual(errors, []);
  assert.equal(value.capacity, 50);
  assert.equal(value.department, 'ALL');
});

test('validateEvent rejects bad dates and capacities', () => {
  assert.ok(validateEvent({ ...goodEvent, date: 'not a date' }).errors.length >= 1);
  for (const capacity of [0, -3, 2.5, 'x', 1e9]) {
    assert.ok(validateEvent({ ...goodEvent, capacity }).errors.length >= 1, `capacity ${capacity}`);
  }
});

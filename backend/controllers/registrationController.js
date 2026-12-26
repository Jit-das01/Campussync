const db = require('../config/db');
const QRCode = require('qrcode');
const { parseId } = require('../lib/validate');

// Reserve a seat and create the registration in one transaction. The seat is
// taken with a conditional UPDATE, so two people can never take the last seat
// (the old check-then-insert-then-decrement could oversell an event).
exports.register = async (req, res) => {
  const eventId = parseId(req.body && req.body.event_id);
  if (!eventId) return res.status(400).json({ message: 'A valid event_id is required' });
  const userId = req.user.id;

  const qr_code = await QRCode.toDataURL(`CAMPUSSYNC|user:${userId}|event:${eventId}|time:${Date.now()}`);

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const seat = await client.query(
      'UPDATE events SET seats_left = seats_left - 1 WHERE id = $1 AND seats_left > 0 RETURNING id',
      [eventId]
    );
    if (!seat.rowCount) {
      const exists = await client.query('SELECT 1 FROM events WHERE id = $1', [eventId]);
      await client.query('ROLLBACK');
      return exists.rowCount
        ? res.status(400).json({ message: 'No seats left' })
        : res.status(404).json({ message: 'Event not found' });
    }
    const reg = await client.query(
      'INSERT INTO registrations (user_id,event_id,qr_code) VALUES ($1,$2,$3) RETURNING id',
      [userId, eventId, qr_code]
    );
    await client.query('COMMIT');
    res.status(201).json({ message: 'Registered!', id: reg.rows[0].id, qr_code });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') return res.status(409).json({ message: 'Already registered' });
    throw err;
  } finally {
    client.release();
  }
};

exports.myRegistrations = async (req, res) => {
  const result = await db.query(
    `SELECT r.*, e.title, e.date, e.venue
       FROM registrations r JOIN events e ON r.event_id = e.id
      WHERE r.user_id = $1
      ORDER BY e.date ASC`,
    [req.user.id]
  );
  res.json(result.rows);
};

// Only the organizer of the event (or an admin) can check people in.
exports.markAttended = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Invalid registration id' });
  const result = await db.query(
    `UPDATE registrations r SET status = 'attended'
       FROM events e
      WHERE r.id = $1 AND r.event_id = e.id AND (e.organizer_id = $2 OR $3 = 'admin')
      RETURNING r.id`,
    [id, req.user.id, req.user.role]
  );
  if (!result.rowCount) return res.status(404).json({ message: 'Registration not found' });
  res.json({ message: 'Marked as attended' });
};

// A student can cancel their own registration before it is checked in; the seat is released.
exports.cancel = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Invalid registration id' });

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const del = await client.query(
      "DELETE FROM registrations WHERE id = $1 AND user_id = $2 AND status = 'registered' RETURNING event_id",
      [id, req.user.id]
    );
    if (!del.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Registration not found or already checked in' });
    }
    await client.query(
      'UPDATE events SET seats_left = LEAST(capacity, seats_left + 1) WHERE id = $1',
      [del.rows[0].event_id]
    );
    await client.query('COMMIT');
    res.json({ message: 'Registration cancelled' });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};

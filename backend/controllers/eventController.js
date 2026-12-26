const db = require('../config/db');
const { parseId, validateEvent } = require('../lib/validate');

const EVENT_SELECT = 'SELECT e.*, u.name as organizer_name FROM events e LEFT JOIN users u ON e.organizer_id = u.id';

exports.getAllEvents = async (req, res) => {
  const result = await db.query(`${EVENT_SELECT} ORDER BY e.date ASC`);
  res.json(result.rows);
};

exports.getEventById = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Invalid event id' });
  const result = await db.query(`${EVENT_SELECT} WHERE e.id = $1`, [id]);
  if (!result.rows.length) return res.status(404).json({ message: 'Event not found' });
  res.json(result.rows[0]);
};

exports.createEvent = async (req, res) => {
  const { value, errors } = validateEvent(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0], errors });
  const result = await db.query(
    `INSERT INTO events (title,description,date,venue,capacity,seats_left,department,organizer_id)
     VALUES ($1,$2,$3,$4,$5,$5,$6,$7) RETURNING *`,
    [value.title, value.description, value.date, value.venue, value.capacity, value.department, req.user.id]
  );
  res.status(201).json({ message: 'Event created', event: result.rows[0] });
};

// Organizers can delete their own events, admins can delete any.
// Registrations reference the event, so they are removed in the same transaction
// (previously deleting an event that had registrations failed with a 500).
exports.deleteEvent = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Invalid event id' });

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query('SELECT organizer_id FROM events WHERE id = $1 FOR UPDATE', [id]);
    if (!found.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Event not found' });
    }
    if (req.user.role !== 'admin' && found.rows[0].organizer_id !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'You can only delete your own events' });
    }
    await client.query('DELETE FROM registrations WHERE event_id = $1', [id]);
    await client.query('DELETE FROM events WHERE id = $1', [id]);
    await client.query('COMMIT');
    res.json({ message: 'Event deleted' });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};

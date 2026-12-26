const router = require('express').Router();
const auth = require('../middleware/auth');
const requireRole = require('../middleware/roles');
const { getAllEvents, getEventById, createEvent, deleteEvent } = require('../controllers/eventController');
router.get('/', getAllEvents);
router.get('/:id', getEventById);
router.post('/', auth, requireRole('organizer', 'admin'), createEvent);
router.delete('/:id', auth, requireRole('organizer', 'admin'), deleteEvent);
module.exports = router;

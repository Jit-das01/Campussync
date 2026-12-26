const router = require('express').Router();
const auth = require('../middleware/auth');
const requireRole = require('../middleware/roles');
const { register, myRegistrations, markAttended, cancel } = require('../controllers/registrationController');
router.post('/', auth, register);
router.get('/mine', auth, myRegistrations);
router.patch('/:id/attend', auth, requireRole('organizer', 'admin'), markAttended);
router.delete('/:id', auth, cancel);
module.exports = router;

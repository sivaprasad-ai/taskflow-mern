const router = require('express').Router();
const { register, login, me, registerSchema, loginSchema } = require('../controllers/auth');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');

router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.get('/me', protect, me);

module.exports = router;

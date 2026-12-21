const router = require('express').Router();
const c = require('../controllers/tasks');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/stats', c.stats); // must be before '/:id'
router.route('/').get(validate(c.querySchema, 'query'), c.listTasks).post(validate(c.createSchema), c.createTask);
router
  .route('/:id')
  .get(c.getTask)
  .patch(validate(c.updateSchema), c.updateTask)
  .delete(c.deleteTask);

module.exports = router;

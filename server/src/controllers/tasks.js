const { z } = require('zod');
const Task = require('../models/Task');
const { STATUSES, PRIORITIES } = require('../models/Task');
const { ApiError, asyncHandler } = require('../utils/ApiError');

const dueDate = z.preprocess(
  (v) => (v === '' ? null : v),
  z.coerce.date({ error: 'Invalid date' }).nullable().optional()
);

const createSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  description: z.string().trim().max(1000).optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  dueDate,
});

// Partial update; at least one field required
const updateSchema = createSchema
  .partial()
  .refine((o) => Object.keys(o).length > 0, { message: 'Provide at least one field to update' });

const querySchema = z.object({
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['createdAt', '-createdAt', 'dueDate', '-dueDate', 'priority']).default('-createdAt'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const listTasks = asyncHandler(async (req, res) => {
  const { status, priority, search, sort, page, limit } = req.validatedQuery;
  const filter = { user: req.user._id };
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: re }, { description: re }];
  }

  let tasks;
  const total = await Task.countDocuments(filter);
  if (sort === 'priority') {
    // Priority is a string enum, so rank it explicitly: high > medium > low
    tasks = await Task.aggregate([
      { $match: filter },
      { $addFields: { rank: { $indexOfArray: [['high', 'medium', 'low'], '$priority'] } } },
      { $sort: { rank: 1, createdAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $project: { rank: 0, __v: 0 } },
    ]);
    tasks = tasks.map(({ _id, ...t }) => ({ ...t, id: _id }));
  } else {
    tasks = await Task.find(filter)
      .sort(sort.startsWith('-') ? { [sort.slice(1)]: -1 } : { [sort]: 1 })
      .skip((page - 1) * limit)
      .limit(limit);
  }

  res.json({ tasks, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });
});

const getOwnedTask = async (req) => {
  const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
  if (!task) throw new ApiError(404, 'Task not found');
  return task;
};

const getTask = asyncHandler(async (req, res) => res.json({ task: await getOwnedTask(req) }));

const createTask = asyncHandler(async (req, res) => {
  const task = await Task.create({ ...req.body, user: req.user._id });
  res.status(201).json({ task });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await getOwnedTask(req);
  task.set(req.body);
  await task.save();
  res.json({ task });
});

const deleteTask = asyncHandler(async (req, res) => {
  const task = await getOwnedTask(req);
  await task.deleteOne();
  res.status(204).end();
});

const stats = asyncHandler(async (req, res) => {
  const rows = await Task.aggregate([
    { $match: { user: req.user._id } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  const byStatus = { todo: 0, 'in-progress': 0, done: 0 };
  rows.forEach((r) => (byStatus[r._id] = r.count));
  const overdue = await Task.countDocuments({
    user: req.user._id,
    status: { $ne: 'done' },
    dueDate: { $lt: new Date() },
  });
  res.json({ total: Object.values(byStatus).reduce((a, b) => a + b, 0), byStatus, overdue });
});

module.exports = {
  listTasks, getTask, createTask, updateTask, deleteTask, stats,
  createSchema, updateSchema, querySchema,
};

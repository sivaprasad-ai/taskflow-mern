const jwt = require('jsonwebtoken');
const { z } = require('zod');
const User = require('../models/User');
const { ApiError, asyncHandler } = require('../utils/ApiError');

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  email: z.string().trim().toLowerCase().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email'),
  password: z.string().min(1, 'Password is required'),
});

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

const register = asyncHandler(async (req, res) => {
  if (await User.exists({ email: req.body.email })) throw new ApiError(409, 'Email already registered');
  const user = await User.create(req.body);
  res.status(201).json({ token: signToken(user), user });
});

const login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  // Same message for unknown email and wrong password to avoid user enumeration
  if (!user || !(await user.matchPassword(req.body.password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  res.json({ token: signToken(user), user });
});

const me = (req, res) => res.json({ user: req.user });

module.exports = { register, login, me, registerSchema, loginSchema };

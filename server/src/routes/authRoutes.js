import express from 'express';
import { User } from '../models/User.js';
import { protect, signToken } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { recordActivity } from '../utils/helpers.js';

const router = express.Router();

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      throw new AppError('Email and password are required', 400);
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+passwordHash');
    if (!user || !(await user.comparePassword(password))) {
      throw new AppError('Invalid email or password', 401);
    }
    if (user.status === 'suspended') {
      throw new AppError('This account has been suspended', 403);
    }

    user.lastActiveAt = new Date();
    await user.save();

    const token = signToken(user);
    await recordActivity({
      actor: user,
      action: 'login',
      resource: 'auth',
      targetId: user._id,
      summary: `${user.name} signed in to the admin console`,
    });

    res.json({ token, user: user.toJSON() });
  })
);

router.post(
  '/demo',
  asyncHandler(async (_req, res) => {
    let admin = await User.findOne({ role: 'admin', status: 'active' }).sort({ createdAt: 1 });
    if (!admin) {
      admin = await User.findOne({ status: 'active' }).sort({ createdAt: 1 });
    }
    if (!admin) {
      throw new AppError('No active demo user available', 404);
    }

    admin.lastActiveAt = new Date();
    await admin.save();

    const token = signToken(admin);
    res.json({ token, user: admin.toJSON() });
  })
);

router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user });
  })
);

export default router;

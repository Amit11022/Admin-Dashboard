import express from 'express';
import { User, USER_ROLES, USER_STATUSES } from '../models/User.js';
import { Order } from '../models/Order.js';
import { protect, requireRole } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { buildSearchRegex, parseListQuery, recordActivity } from '../utils/helpers.js';

const router = express.Router();

router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort, sortBy, sortOrder } = parseListQuery(
      req.query,
      ['name', 'email', 'role', 'status', 'department', 'createdAt', 'lastActiveAt'],
      'createdAt'
    );

    const filter = {};
    const searchRegex = buildSearchRegex(req.query.search);
    if (searchRegex) {
      filter.$or = [{ name: searchRegex }, { email: searchRegex }, { department: searchRegex }];
    }
    if (req.query.role && USER_ROLES.includes(req.query.role)) {
      filter.role = req.query.role;
    }
    if (req.query.status && USER_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const [items, total, statusCountsAgg] = await Promise.all([
      User.find(filter).sort(sort).skip(skip).limit(limit),
      User.countDocuments(filter),
      User.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    const statusCounts = { total: 0, active: 0, pending: 0, suspended: 0 };
    for (const s of statusCountsAgg) {
      statusCounts[s._id] = s.count;
      statusCounts.total += s.count;
    }

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      sort: { sortBy, sortOrder },
      summary: statusCounts,
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }
    const recentOrders = await Order.find({ customer: user._id }).sort({ orderedAt: -1 }).limit(5);
    res.json({ user, recentOrders });
  })
);

router.post(
  '/',
  requireRole('admin', 'manager'),
  asyncHandler(async (req, res) => {
    const { name, email, password, role, status, department, phone } = req.body || {};

    if (!name || !email) {
      throw new AppError('Name and email are required', 400);
    }

    const passwordHash = await User.hashPassword(password && password.length >= 6 ? password : 'Password123!');

    const created = await User.create({
      name,
      email,
      passwordHash,
      role: USER_ROLES.includes(role) ? role : 'viewer',
      status: USER_STATUSES.includes(status) ? status : 'active',
      department: department || 'Operations',
      phone: phone || '',
    });

    await recordActivity({
      actor: req.user,
      action: 'create',
      resource: 'user',
      targetId: created._id,
      summary: `Created user ${created.name} (${created.role})`,
    });

    res.status(201).json({ user: created });
  })
);

router.patch(
  '/bulk-status',
  requireRole('admin', 'manager'),
  asyncHandler(async (req, res) => {
    const { ids, status } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new AppError('Select at least one user', 400);
    }
    if (!USER_STATUSES.includes(status)) {
      throw new AppError('Invalid status value', 400);
    }

    const filteredIds = ids.filter((id) => String(id) !== String(req.user._id));
    if (filteredIds.length === 0) {
      throw new AppError('Cannot change your own account status in bulk', 400);
    }

    const result = await User.updateMany({ _id: { $in: filteredIds } }, { $set: { status } });

    await recordActivity({
      actor: req.user,
      action: 'bulk_update',
      resource: 'user',
      summary: `Updated status to "${status}" for ${result.modifiedCount} user(s)`,
    });

    res.json({ modifiedCount: result.modifiedCount });
  })
);

router.delete(
  '/bulk',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { ids } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new AppError('Select at least one user to delete', 400);
    }

    const filteredIds = ids.filter((id) => String(id) !== String(req.user._id));
    if (filteredIds.length === 0) {
      throw new AppError('Cannot delete your own active admin account', 400);
    }

    const result = await User.deleteMany({ _id: { $in: filteredIds } });

    await recordActivity({
      actor: req.user,
      action: 'delete',
      resource: 'user',
      summary: `Bulk deleted ${result.deletedCount} user(s)`,
    });

    res.json({ deletedCount: result.deletedCount });
  })
);

router.put(
  '/:id',
  requireRole('admin', 'manager'),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const { name, email, role, status, department, phone, password } = req.body || {};

    if (String(user._id) === String(req.user._id) && status === 'suspended') {
      throw new AppError('You cannot suspend your own account', 400);
    }

    if (name !== undefined) user.name = name;
    if (email !== undefined) user.email = email;
    if (role !== undefined && USER_ROLES.includes(role)) user.role = role;
    if (status !== undefined && USER_STATUSES.includes(status)) user.status = status;
    if (department !== undefined) user.department = department;
    if (phone !== undefined) user.phone = phone;
    if (password && String(password).length >= 6) {
      user.passwordHash = await User.hashPassword(password);
    }

    await user.save();

    await recordActivity({
      actor: req.user,
      action: 'update',
      resource: 'user',
      targetId: user._id,
      summary: `Updated user ${user.name} (${user.role}, ${user.status})`,
    });

    res.json({ user });
  })
);

router.delete(
  '/:id',
  requireRole('admin', 'manager'),
  asyncHandler(async (req, res) => {
    if (String(req.params.id) === String(req.user._id)) {
      throw new AppError('You cannot delete your own active account', 400);
    }

    const deleted = await User.findByIdAndDelete(req.params.id);
    if (!deleted) {
      throw new AppError('User not found', 404);
    }

    await recordActivity({
      actor: req.user,
      action: 'delete',
      resource: 'user',
      targetId: deleted._id,
      summary: `Deleted user ${deleted.name} (${deleted.email})`,
    });

    res.json({ message: 'User deleted', id: deleted._id });
  })
);

export default router;

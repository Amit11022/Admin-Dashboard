import express from 'express';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

function calcPercentDelta(current, previous) {
  if (previous === 0) {
    return current > 0 ? 100 : 0;
  }
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

function buildMonthBuckets(monthsCount) {
  const now = new Date();
  const buckets = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    buckets.push({
      monthKey: key,
      label,
      revenue: 0,
      orders: 0,
      completedOrders: 0,
      newUsers: 0,
    });
  }
  return buckets;
}

router.get(
  '/stats',
  protect,
  asyncHandler(async (req, res) => {
    const months = Math.min(24, Math.max(3, Number.parseInt(req.query.months, 10) || 12));
    const now = new Date();
    const startOfRange = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const [
      totalUsers,
      activeUsers,
      usersThisMonth,
      usersLastMonth,
      totalProducts,
      activeProducts,
      lowStockProducts,
      outOfStockProducts,
      orderTotalsAgg,
      thisMonthOrdersAgg,
      lastMonthOrdersAgg,
      monthlyOrdersAgg,
      monthlyUsersAgg,
      revenueByCategoryAgg,
      usersByRoleAgg,
      recentOrders,
      recentActivity,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ status: 'active' }),
      User.countDocuments({ createdAt: { $gte: startOfThisMonth } }),
      User.countDocuments({ createdAt: { $gte: startOfLastMonth, $lt: startOfThisMonth } }),
      Product.countDocuments(),
      Product.countDocuments({ status: 'active' }),
      Product.countDocuments({ stock: { $gt: 0, $lte: 10 }, status: { $ne: 'archived' } }),
      Product.countDocuments({ stock: 0, status: { $ne: 'archived' } }),
      Order.aggregate([
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            completedOrders: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
            },
            pendingOrders: {
              $sum: { $cond: [{ $in: ['$status', ['pending', 'processing']] }, 1, 0] },
            },
            totalRevenue: {
              $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$totalAmount', 0] },
            },
          },
        },
      ]),
      Order.aggregate([
        { $match: { orderedAt: { $gte: startOfThisMonth }, status: { $ne: 'cancelled' } } },
        { $group: { _id: null, revenue: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        {
          $match: {
            orderedAt: { $gte: startOfLastMonth, $lt: startOfThisMonth },
            status: { $ne: 'cancelled' },
          },
        },
        { $group: { _id: null, revenue: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        { $match: { orderedAt: { $gte: startOfRange } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$orderedAt' } },
            revenue: {
              $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$totalAmount', 0] },
            },
            orders: { $sum: 1 },
            completedOrders: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
            },
          },
        },
      ]),
      User.aggregate([
        { $match: { createdAt: { $gte: startOfRange } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            newUsers: { $sum: 1 },
          },
        },
      ]),
      Order.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.category',
            revenue: { $sum: { $multiply: ['$items.quantity', '$items.unitPrice'] } },
            units: { $sum: '$items.quantity' },
          },
        },
        { $sort: { revenue: -1 } },
      ]),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      Order.find().sort({ orderedAt: -1 }).limit(5).lean(),
      ActivityLog.find().sort({ createdAt: -1 }).limit(8).lean(),
    ]);

    const orderTotals = orderTotalsAgg[0] || {
      totalOrders: 0,
      completedOrders: 0,
      pendingOrders: 0,
      totalRevenue: 0,
    };
    const thisMonthRev = thisMonthOrdersAgg[0]?.revenue || 0;
    const thisMonthOrd = thisMonthOrdersAgg[0]?.count || 0;
    const lastMonthRev = lastMonthOrdersAgg[0]?.revenue || 0;
    const lastMonthOrd = lastMonthOrdersAgg[0]?.count || 0;

    const buckets = buildMonthBuckets(months);
    const bucketMap = new Map(buckets.map((b) => [b.monthKey, b]));

    for (const row of monthlyOrdersAgg) {
      const target = bucketMap.get(row._id);
      if (target) {
        target.revenue = row.revenue;
        target.orders = row.orders;
        target.completedOrders = row.completedOrders;
      }
    }

    for (const row of monthlyUsersAgg) {
      const target = bucketMap.get(row._id);
      if (target) {
        target.newUsers = row.newUsers;
      }
    }

    const avgOrderValue =
      orderTotals.totalOrders > 0 ? Math.round(orderTotals.totalRevenue / orderTotals.totalOrders) : 0;

    res.json({
      kpis: {
        totalRevenue: orderTotals.totalRevenue,
        thisMonthRevenue: thisMonthRev,
        revenueDeltaPct: calcPercentDelta(thisMonthRev, lastMonthRev),
        totalUsers,
        activeUsers,
        newUsersThisMonth: usersThisMonth,
        usersDeltaPct: calcPercentDelta(usersThisMonth, usersLastMonth),
        totalOrders: orderTotals.totalOrders,
        completedOrders: orderTotals.completedOrders,
        pendingOrders: orderTotals.pendingOrders,
        ordersDeltaPct: calcPercentDelta(thisMonthOrd, lastMonthOrd),
        avgOrderValue,
        totalProducts,
        activeProducts,
        lowStockProducts,
        outOfStockProducts,
      },
      monthlySeries: buckets,
      revenueByCategory: revenueByCategoryAgg.map((r) => ({
        category: r._id,
        revenue: r.revenue,
        units: r.units,
      })),
      usersByRole: usersByRoleAgg.map((r) => ({ role: r._id, count: r.count })),
      recentOrders,
      recentActivity,
    });
  })
);

export default router;

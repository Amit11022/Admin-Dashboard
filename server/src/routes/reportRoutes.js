import express from 'express';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { protect } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { recordActivity } from '../utils/helpers.js';

const router = express.Router();

router.use(protect);

function toCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsv(headers, rows) {
  const headerLine = headers.map((h) => toCsvCell(h.label)).join(',');
  const dataLines = rows.map((row) => headers.map((h) => toCsvCell(row[h.key])).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const months = Math.min(24, Math.max(3, Number.parseInt(req.query.months, 10) || 12));
    const now = new Date();
    const startOfRange = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);

    const [
      monthlyRevenue,
      departmentBreakdown,
      topProducts,
      paymentBreakdown,
    ] = await Promise.all([
      Order.aggregate([
        { $match: { orderedAt: { $gte: startOfRange } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$orderedAt' } },
            grossRevenue: { $sum: '$totalAmount' },
            netRevenue: {
              $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$totalAmount', 0] },
            },
            ordersCount: { $sum: 1 },
            cancelledCount: {
              $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      User.aggregate([
        {
          $group: {
            _id: '$department',
            total: { $sum: 1 },
            active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } },
          },
        },
        { $sort: { total: -1 } },
      ]),
      Order.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.productName',
            category: { $first: '$items.category' },
            unitsSold: { $sum: '$items.quantity' },
            revenue: { $sum: { $multiply: ['$items.quantity', '$items.unitPrice'] } },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 8 },
      ]),
      Order.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: '$paymentMethod',
            count: { $sum: 1 },
            amount: { $sum: '$totalAmount' },
          },
        },
        { $sort: { amount: -1 } },
      ]),
    ]);

    res.json({
      monthlyRevenue: monthlyRevenue.map((m) => ({
        month: m._id,
        grossRevenue: m.grossRevenue,
        netRevenue: m.netRevenue,
        ordersCount: m.ordersCount,
        cancelledCount: m.cancelledCount,
      })),
      departmentBreakdown: departmentBreakdown.map((d) => ({
        department: d._id || 'Unassigned',
        total: d.total,
        active: d.active,
      })),
      topProducts: topProducts.map((p) => ({
        productName: p._id,
        category: p.category,
        unitsSold: p.unitsSold,
        revenue: p.revenue,
      })),
      paymentBreakdown: paymentBreakdown.map((p) => ({
        method: p._id,
        count: p.count,
        amount: p.amount,
      })),
    });
  })
);

router.get(
  '/export',
  asyncHandler(async (req, res) => {
    const type = req.query.type || 'revenue';
    const format = req.query.format === 'json' ? 'json' : 'csv';

    let headers = [];
    let rows = [];
    let filename = `${type}-report`;

    if (type === 'users') {
      const users = await User.find().sort({ createdAt: -1 }).lean();
      headers = [
        { key: 'name', label: 'Name' },
        { key: 'email', label: 'Email' },
        { key: 'role', label: 'Role' },
        { key: 'status', label: 'Status' },
        { key: 'department', label: 'Department' },
        { key: 'createdAt', label: 'Joined' },
      ];
      rows = users.map((u) => ({
        name: u.name,
        email: u.email,
        role: u.role,
        status: u.status,
        department: u.department,
        createdAt: new Date(u.createdAt).toISOString().slice(0, 10),
      }));
    } else if (type === 'products') {
      const products = await Product.find().sort({ createdAt: -1 }).lean();
      headers = [
        { key: 'sku', label: 'SKU' },
        { key: 'name', label: 'Name' },
        { key: 'category', label: 'Category' },
        { key: 'price', label: 'Price' },
        { key: 'stock', label: 'Stock' },
        { key: 'status', label: 'Status' },
      ];
      rows = products.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category,
        price: p.price,
        stock: p.stock,
        status: p.status,
      }));
    } else if (type === 'orders') {
      const orders = await Order.find().sort({ orderedAt: -1 }).lean();
      headers = [
        { key: 'orderNumber', label: 'Order Number' },
        { key: 'customerName', label: 'Customer' },
        { key: 'customerEmail', label: 'Email' },
        { key: 'totalAmount', label: 'Total Amount' },
        { key: 'status', label: 'Status' },
        { key: 'paymentMethod', label: 'Payment Method' },
        { key: 'orderedAt', label: 'Ordered Date' },
      ];
      rows = orders.map((o) => ({
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        customerEmail: o.customerEmail,
        totalAmount: o.totalAmount,
        status: o.status,
        paymentMethod: o.paymentMethod,
        orderedAt: new Date(o.orderedAt).toISOString().slice(0, 10),
      }));
    } else if (type === 'revenue') {
      const agg = await Order.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$orderedAt' } },
            ordersCount: { $sum: 1 },
            netRevenue: {
              $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$totalAmount', 0] },
            },
            cancelledOrders: {
              $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: -1 } },
      ]);
      headers = [
        { key: 'month', label: 'Month' },
        { key: 'ordersCount', label: 'Total Orders' },
        { key: 'cancelledOrders', label: 'Cancelled Orders' },
        { key: 'netRevenue', label: 'Net Revenue' },
      ];
      rows = agg.map((r) => ({
        month: r._id,
        ordersCount: r.ordersCount,
        cancelledOrders: r.cancelledOrders,
        netRevenue: r.netRevenue,
      }));
    } else {
      throw new AppError('Unsupported report type', 400);
    }

    await recordActivity({
      actor: req.user,
      action: 'export',
      resource: 'report',
      summary: `Exported ${type} report (${format.toUpperCase()}, ${rows.length} rows)`,
    });

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.json"`);
      return res.send(JSON.stringify(rows, null, 2));
    }

    const csv = buildCsv(headers, rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
    return res.send(csv);
  })
);

router.get(
  '/activity',
  asyncHandler(async (req, res) => {
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
    const logs = await ActivityLog.find().sort({ createdAt: -1 }).limit(limit);
    res.json({ items: logs });
  })
);

export default router;

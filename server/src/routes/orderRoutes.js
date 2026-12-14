import express from 'express';
import { Order, ORDER_STATUSES } from '../models/Order.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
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
      ['orderNumber', 'customerName', 'totalAmount', 'status', 'orderedAt', 'createdAt'],
      'orderedAt'
    );

    const filter = {};
    const searchRegex = buildSearchRegex(req.query.search);
    if (searchRegex) {
      filter.$or = [
        { orderNumber: searchRegex },
        { customerName: searchRegex },
        { customerEmail: searchRegex },
      ];
    }
    if (req.query.status && ORDER_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.paymentMethod) {
      filter.paymentMethod = req.query.paymentMethod;
    }

    const [items, total] = await Promise.all([
      Order.find(filter).sort(sort).skip(skip).limit(limit),
      Order.countDocuments(filter),
    ]);

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      sort: { sortBy, sortOrder },
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) {
      throw new AppError('Order not found', 404);
    }
    res.json({ order });
  })
);

router.post(
  '/',
  requireRole('admin', 'manager', 'editor'),
  asyncHandler(async (req, res) => {
    const { customerId, items, status, paymentMethod, notes } = req.body || {};

    if (!customerId || !Array.isArray(items) || items.length === 0) {
      throw new AppError('Customer and at least one product item are required', 400);
    }

    const customer = await User.findById(customerId);
    if (!customer) {
      throw new AppError('Selected customer does not exist', 404);
    }

    const productIds = items.map((i) => i.productId);
    const products = await Product.find({ _id: { $in: productIds } });
    const productMap = new Map(products.map((p) => [p._id.toString(), p]));

    const resolvedItems = [];
    for (const rawItem of items) {
      const prod = productMap.get(String(rawItem.productId));
      if (!prod) {
        throw new AppError(`Product ${rawItem.productId} not found`, 404);
      }
      const quantity = Math.max(1, Number.parseInt(rawItem.quantity, 10) || 1);
      resolvedItems.push({
        product: prod._id,
        productName: prod.name,
        category: prod.category,
        quantity,
        unitPrice: prod.price,
      });
    }

    const totalAmount = resolvedItems.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
    const orderNumber = `ORD-${Date.now().toString().slice(-6)}`;

    const created = await Order.create({
      orderNumber,
      customer: customer._id,
      customerName: customer.name,
      customerEmail: customer.email,
      items: resolvedItems,
      totalAmount,
      status: ORDER_STATUSES.includes(status) ? status : 'pending',
      paymentMethod: paymentMethod || 'card',
      notes: notes || '',
      orderedAt: new Date(),
    });

    await recordActivity({
      actor: req.user,
      action: 'create',
      resource: 'order',
      targetId: created._id,
      summary: `Created order ${created.orderNumber} for ${customer.name} ($${totalAmount.toLocaleString()})`,
    });

    res.status(201).json({ order: created });
  })
);

router.put(
  '/:id',
  requireRole('admin', 'manager', 'editor'),
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) {
      throw new AppError('Order not found', 404);
    }

    const { status, paymentMethod, notes } = req.body || {};
    if (status !== undefined) {
      if (!ORDER_STATUSES.includes(status)) {
        throw new AppError('Invalid order status', 400);
      }
      order.status = status;
    }
    if (paymentMethod !== undefined) order.paymentMethod = paymentMethod;
    if (notes !== undefined) order.notes = notes;

    await order.save();

    await recordActivity({
      actor: req.user,
      action: 'update',
      resource: 'order',
      targetId: order._id,
      summary: `Updated order ${order.orderNumber} to "${order.status}"`,
    });

    res.json({ order });
  })
);

router.delete(
  '/:id',
  requireRole('admin', 'manager'),
  asyncHandler(async (req, res) => {
    const deleted = await Order.findByIdAndDelete(req.params.id);
    if (!deleted) {
      throw new AppError('Order not found', 404);
    }

    await recordActivity({
      actor: req.user,
      action: 'delete',
      resource: 'order',
      targetId: deleted._id,
      summary: `Deleted order ${deleted.orderNumber}`,
    });

    res.json({ message: 'Order deleted', id: deleted._id });
  })
);

export default router;

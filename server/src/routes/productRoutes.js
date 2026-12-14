import express from 'express';
import { Product, PRODUCT_CATEGORIES, PRODUCT_STATUSES } from '../models/Product.js';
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
      ['sku', 'name', 'category', 'price', 'stock', 'status', 'createdAt'],
      'createdAt'
    );

    const filter = {};
    const searchRegex = buildSearchRegex(req.query.search);
    if (searchRegex) {
      filter.$or = [{ name: searchRegex }, { sku: searchRegex }, { description: searchRegex }];
    }
    if (req.query.category && PRODUCT_CATEGORIES.includes(req.query.category)) {
      filter.category = req.query.category;
    }
    if (req.query.status && PRODUCT_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.stockLevel === 'low') {
      filter.stock = { $gt: 0, $lte: 10 };
    } else if (req.query.stockLevel === 'out') {
      filter.stock = 0;
    } else if (req.query.stockLevel === 'in') {
      filter.stock = { $gt: 10 };
    }

    const [items, total, inventoryAgg] = await Promise.all([
      Product.find(filter).sort(sort).skip(skip).limit(limit),
      Product.countDocuments(filter),
      Product.aggregate([
        {
          $group: {
            _id: null,
            totalProducts: { $sum: 1 },
            activeCount: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } },
            lowStockCount: {
              $sum: {
                $cond: [{ $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', 10] }] }, 1, 0],
              },
            },
            inventoryValue: { $sum: { $multiply: ['$price', '$stock'] } },
          },
        },
      ]),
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
      summary: inventoryAgg[0] || {
        totalProducts: 0,
        activeCount: 0,
        lowStockCount: 0,
        inventoryValue: 0,
      },
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) {
      throw new AppError('Product not found', 404);
    }
    res.json({ product });
  })
);

router.post(
  '/',
  requireRole('admin', 'manager', 'editor'),
  asyncHandler(async (req, res) => {
    const { sku, name, category, price, stock, status, description } = req.body || {};
    if (!sku || !name || !category || price === undefined) {
      throw new AppError('SKU, name, category, and price are required', 400);
    }

    const created = await Product.create({
      sku,
      name,
      category,
      price: Number(price),
      stock: Number(stock ?? 0),
      status: PRODUCT_STATUSES.includes(status) ? status : 'active',
      description: description || '',
    });

    await recordActivity({
      actor: req.user,
      action: 'create',
      resource: 'product',
      targetId: created._id,
      summary: `Added product ${created.name} (${created.sku})`,
    });

    res.status(201).json({ product: created });
  })
);

router.put(
  '/:id',
  requireRole('admin', 'manager', 'editor'),
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) {
      throw new AppError('Product not found', 404);
    }

    const { sku, name, category, price, stock, status, description } = req.body || {};
    if (sku !== undefined) product.sku = sku;
    if (name !== undefined) product.name = name;
    if (category !== undefined) product.category = category;
    if (price !== undefined) product.price = Number(price);
    if (stock !== undefined) product.stock = Number(stock);
    if (status !== undefined && PRODUCT_STATUSES.includes(status)) product.status = status;
    if (description !== undefined) product.description = description;

    await product.save();

    await recordActivity({
      actor: req.user,
      action: 'update',
      resource: 'product',
      targetId: product._id,
      summary: `Updated product ${product.name} ($${product.price}, stock: ${product.stock})`,
    });

    res.json({ product });
  })
);

router.delete(
  '/:id',
  requireRole('admin', 'manager'),
  asyncHandler(async (req, res) => {
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) {
      throw new AppError('Product not found', 404);
    }

    await recordActivity({
      actor: req.user,
      action: 'delete',
      resource: 'product',
      targetId: deleted._id,
      summary: `Deleted product ${deleted.name} (${deleted.sku})`,
    });

    res.json({ message: 'Product deleted', id: deleted._id });
  })
);

export default router;

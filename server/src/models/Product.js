import mongoose from 'mongoose';

export const PRODUCT_CATEGORIES = [
  'Software',
  'Hardware',
  'Cloud Services',
  'Analytics',
  'Security',
  'Support',
];

export const PRODUCT_STATUSES = ['active', 'draft', 'archived'];

const productSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 32,
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: [2, 'Product name must be at least 2 characters'],
      maxlength: 120,
    },
    category: {
      type: String,
      enum: PRODUCT_CATEGORIES,
      required: [true, 'Category is required'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    stock: {
      type: Number,
      required: [true, 'Stock is required'],
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    status: {
      type: String,
      enum: PRODUCT_STATUSES,
      default: 'active',
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

productSchema.index({ name: 'text', sku: 'text', description: 'text' });
productSchema.index({ category: 1, status: 1 });

export const Product = mongoose.model('Product', productSchema);

import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { ActivityLog } from '../models/ActivityLog.js';

function monthsAgoDate(monthsAgo, day = 15) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, day, 11, 30, 0);
  return d > now ? new Date(now.getTime() - 3600 * 1000) : d;
}

export const DEMO_ADMIN_CREDENTIALS = {
  email: 'admin@adminhub.io',
  password: 'Password123!',
};

let activeSeedPromise = null;

export async function seedDatabase({ force = false } = {}) {
  if (activeSeedPromise && !force) {
    return activeSeedPromise;
  }

  const run = async () => {
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0 && !force) {
      return { seeded: false, reason: 'Database already populated' };
    }

    if (force) {
      await Promise.all([
        User.deleteMany({}),
        Product.deleteMany({}),
        Order.deleteMany({}),
        ActivityLog.deleteMany({}),
      ]);
    }

    try {
      return await performSeed();
    } catch (err) {
      if (!force && err?.code === 11000) {
        return { seeded: false, reason: 'Seeded concurrently by another instance' };
      }
      throw err;
    }
  };

  if (!force) {
    activeSeedPromise = run().finally(() => {
      activeSeedPromise = null;
    });
    return activeSeedPromise;
  }

  return run();
}

async function performSeed() {

  const defaultHash = await User.hashPassword(DEMO_ADMIN_CREDENTIALS.password);

  const userTemplates = [
    { name: 'Aarav Sharma', email: 'admin@adminhub.io', role: 'admin', status: 'active', department: 'Executive', phone: '+91 98201 10101', avatarColor: '#4f46e5', monthsAgo: 11 },
    { name: 'Rohan Deshmukh', email: 'rohan.deshmukh@adminhub.io', role: 'manager', status: 'active', department: 'Operations', phone: '+91 98201 10102', avatarColor: '#0891b2', monthsAgo: 10 },
    { name: 'Priya Patel', email: 'priya.patel@adminhub.io', role: 'manager', status: 'active', department: 'Finance', phone: '+91 98201 10103', avatarColor: '#059669', monthsAgo: 9 },
    { name: 'Vikram Nair', email: 'vikram.nair@adminhub.io', role: 'editor', status: 'active', department: 'Product', phone: '+91 98201 10104', avatarColor: '#7c3aed', monthsAgo: 9 },
    { name: 'Ananya Iyer', email: 'ananya.iyer@adminhub.io', role: 'editor', status: 'active', department: 'Engineering', phone: '+91 98201 10105', avatarColor: '#db2777', monthsAgo: 8 },
    { name: 'Siddharth Kulkarni', email: 'siddharth.kulkarni@adminhub.io', role: 'viewer', status: 'active', department: 'Sales', phone: '+91 98201 10106', avatarColor: '#d97706', monthsAgo: 7 },
    { name: 'Meera Krishnan', email: 'meera.krishnan@adminhub.io', role: 'editor', status: 'active', department: 'Marketing', phone: '+91 98201 10107', avatarColor: '#2563eb', monthsAgo: 6 },
    { name: 'Arjun Mehta', email: 'arjun.mehta@adminhub.io', role: 'viewer', status: 'pending', department: 'Support', phone: '+91 98201 10108', avatarColor: '#059669', monthsAgo: 5 },
    { name: 'Kavya Reddy', email: 'kavya.reddy@adminhub.io', role: 'manager', status: 'active', department: 'Sales', phone: '+91 98201 10109', avatarColor: '#4f46e5', monthsAgo: 4 },
    { name: 'Devansh Joshi', email: 'devansh.joshi@adminhub.io', role: 'viewer', status: 'suspended', department: 'Operations', phone: '+91 98201 10110', avatarColor: '#db2777', monthsAgo: 4 },
    { name: 'Neha Verma', email: 'neha.verma@adminhub.io', role: 'editor', status: 'active', department: 'Product', phone: '+91 98201 10111', avatarColor: '#0891b2', monthsAgo: 3 },
    { name: 'Aditya Rao', email: 'aditya.rao@adminhub.io', role: 'viewer', status: 'active', department: 'Engineering', phone: '+91 98201 10112', avatarColor: '#7c3aed', monthsAgo: 2 },
    { name: 'Sneha Chatterjee', email: 'sneha.chatterjee@adminhub.io', role: 'manager', status: 'active', department: 'Customer Success', phone: '+91 98201 10113', avatarColor: '#2563eb', monthsAgo: 1 },
    { name: 'Karan Kapoor', email: 'karan.kapoor@adminhub.io', role: 'viewer', status: 'pending', department: 'Finance', phone: '+91 98201 10114', avatarColor: '#d97706', monthsAgo: 0 },
    { name: 'Diya Sengupta', email: 'diya.sengupta@adminhub.io', role: 'editor', status: 'active', department: 'Marketing', phone: '+91 98201 10115', avatarColor: '#059669', monthsAgo: 0 },
  ];

  const users = await User.insertMany(
    userTemplates.map((u, idx) => ({
      name: u.name,
      email: u.email,
      passwordHash: defaultHash,
      role: u.role,
      status: u.status,
      department: u.department,
      phone: u.phone,
      avatarColor: u.avatarColor,
      lastActiveAt: monthsAgoDate(Math.min(u.monthsAgo, 1), Math.max(1, 28 - idx)),
      createdAt: monthsAgoDate(u.monthsAgo, Math.min(25, 4 + idx)),
      updatedAt: monthsAgoDate(u.monthsAgo, Math.min(25, 4 + idx)),
    }))
  );

  const products = await Product.insertMany([
    { sku: 'CLD-101', name: 'CloudCore Enterprise Node', category: 'Cloud Services', price: 1290, stock: 42, status: 'active', description: 'Dedicated multi-region compute cluster with 99.99% SLA.' },
    { sku: 'ANL-204', name: 'PulseBI Telemetry Suite', category: 'Analytics', price: 640, stock: 85, status: 'active', description: 'Real-time event ingestion, funnel modeling, and cohort reports.' },
    { sku: 'SEC-309', name: 'ZeroTrust IAM Gateway', category: 'Security', price: 890, stock: 27, status: 'active', description: 'Hardware-backed SSO, RBAC enforcement, and audit streaming.' },
    { sku: 'SFT-412', name: 'FlowOps Automation License', category: 'Software', price: 420, stock: 120, status: 'active', description: 'Workflow orchestration seats for engineering and ops teams.' },
    { sku: 'HRD-518', name: 'EdgeRack Smart Appliance', category: 'Hardware', price: 2150, stock: 9, status: 'active', description: 'On-premise gateway appliance with dual-NIC failover.' },
    { sku: 'SUP-601', name: '24/7 Priority SRE Retainer', category: 'Support', price: 1500, stock: 18, status: 'active', description: '15-minute response SLA with dedicated solutions architect.' },
    { sku: 'ANL-219', name: 'Warehouse Sync Connector', category: 'Analytics', price: 320, stock: 64, status: 'active', description: 'Automated CDC pipelines to Snowflake, BigQuery, and MongoDB.' },
    { sku: 'SEC-344', name: 'VaultGuard Key KMS', category: 'Security', price: 540, stock: 4, status: 'active', description: 'Managed envelope encryption and automated secret rotation.' },
    { sku: 'CLD-155', name: 'EdgeCDN Global Bandwidth Pack', category: 'Cloud Services', price: 480, stock: 0, status: 'draft', description: '10TB global edge caching and DDoS mitigation tier.' },
    { sku: 'SFT-480', name: 'Legacy Report Exporter', category: 'Software', price: 190, stock: 15, status: 'archived', description: 'Scheduled PDF and CSV batch export utility.' },
  ]);

  const paymentMethods = ['card', 'invoice', 'wire', 'paypal'];
  const orderRecords = [];
  let seq = 1001;

  // Generate 12 months of realistic orders with upward growth trend
  for (let m = 11; m >= 0; m--) {
    const ordersInMonth = 4 + Math.floor((11 - m) * 0.45);
    for (let j = 0; j < ordersInMonth; j++) {
      const customer = users[(m * 3 + j) % users.length];
      const p1 = products[(m + j) % 8];
      const p2 = products[(m + j + 3) % 8];
      const qty1 = 1 + ((m + j) % 3);
      const qty2 = j % 2 === 0 ? 1 : 0;

      const items = [
        {
          product: p1._id,
          productName: p1.name,
          category: p1.category,
          quantity: qty1,
          unitPrice: p1.price,
        },
      ];
      if (qty2 > 0 && p2._id.toString() !== p1._id.toString()) {
        items.push({
          product: p2._id,
          productName: p2.name,
          category: p2.category,
          quantity: qty2,
          unitPrice: p2.price,
        });
      }

      const totalAmount = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
      let status = 'completed';
      if (m === 0 && j === ordersInMonth - 1) status = 'pending';
      else if (m === 0 && j === ordersInMonth - 2) status = 'processing';
      else if (j === 1 && m % 3 === 0) status = 'cancelled';
      else if (m <= 1 && j === 0) status = 'processing';

      const day = Math.min(26, 2 + j * 4);
      const orderedAt = monthsAgoDate(m, day);

      orderRecords.push({
        orderNumber: `ORD-${seq++}`,
        customer: customer._id,
        customerName: customer.name,
        customerEmail: customer.email,
        items,
        totalAmount,
        status,
        paymentMethod: paymentMethods[(m + j) % paymentMethods.length],
        notes: status === 'cancelled' ? 'Cancelled by customer prior to provisioning' : 'Standard enterprise provisioning',
        orderedAt,
        createdAt: orderedAt,
        updatedAt: orderedAt,
      });
    }
  }

  await Order.insertMany(orderRecords);

  await ActivityLog.insertMany([
    {
      actorName: 'Aarav Sharma',
      actorEmail: 'admin@adminhub.io',
      action: 'create',
      resource: 'user',
      summary: 'Provisioned manager account for Sneha Chatterjee (Customer Success)',
      createdAt: monthsAgoDate(0, 12),
    },
    {
      actorName: 'Rohan Deshmukh',
      actorEmail: 'rohan.deshmukh@adminhub.io',
      action: 'update',
      resource: 'product',
      summary: 'Updated stock level on EdgeRack Smart Appliance (9 units)',
      createdAt: monthsAgoDate(0, 11),
    },
    {
      actorName: 'Priya Patel',
      actorEmail: 'priya.patel@adminhub.io',
      action: 'export',
      resource: 'report',
      summary: 'Exported monthly revenue & order reconciliation CSV',
      createdAt: monthsAgoDate(0, 10),
    },
    {
      actorName: 'Aarav Sharma',
      actorEmail: 'admin@adminhub.io',
      action: 'update',
      resource: 'order',
      summary: 'Marked enterprise order ORD-1058 as processing',
      createdAt: monthsAgoDate(0, 9),
    },
  ]);

  return {
    seeded: true,
    users: users.length,
    products: products.length,
    orders: orderRecords.length,
  };
}

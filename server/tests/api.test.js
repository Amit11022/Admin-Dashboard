import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { resolveMongoUri } from '../src/config/db.js';
import { seedDatabase, DEMO_ADMIN_CREDENTIALS } from '../src/seed/seedData.js';

let mongod;
let app;
let token;

describe('Admin Dashboard API', () => {
  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedDatabase({ force: true });
    app = createApp();

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send(DEMO_ADMIN_CREDENTIALS);
    assert.equal(loginRes.status, 200);
    token = loginRes.body.token;
    assert.ok(token);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/users');
    assert.equal(res.status, 401);
  });

  it('returns dashboard statistics and chart series', async () => {
    const res = await request(app)
      .get('/api/dashboard/stats?months=6')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    assert.ok(res.body.kpis.totalRevenue > 0);
    assert.equal(res.body.kpis.totalUsers, 15);
    assert.equal(res.body.monthlySeries.length, 6);
    assert.ok(res.body.revenueByCategory.length > 0);
    assert.ok(res.body.usersByRole.length > 0);
  });

  it('supports full User CRUD + search + bulk status', async () => {
    // Create
    const createRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Kabir Malhotra',
        email: 'kabir.malhotra@adminhub.io',
        role: 'editor',
        status: 'pending',
        department: 'Engineering',
      });
    assert.equal(createRes.status, 201);
    const createdId = createRes.body.user._id;

    // List & Search
    const listRes = await request(app)
      .get('/api/users?search=Kabir&role=editor')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.items.length, 1);

    // Update
    const updateRes = await request(app)
      .put(`/api/users/${createdId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'manager', status: 'active' });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.user.role, 'manager');
    assert.equal(updateRes.body.user.status, 'active');

    // Bulk status
    const bulkRes = await request(app)
      .patch('/api/users/bulk-status')
      .set('Authorization', `Bearer ${token}`)
      .send({ ids: [createdId], status: 'suspended' });
    assert.equal(bulkRes.status, 200);
    assert.equal(bulkRes.body.modifiedCount, 1);

    // Delete
    const delRes = await request(app)
      .delete(`/api/users/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(delRes.status, 200);
  });

  it('supports full Product CRUD', async () => {
    const createRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sku: 'TST-999',
        name: 'Test Telemetry Module',
        category: 'Analytics',
        price: 499,
        stock: 20,
        status: 'active',
      });
    assert.equal(createRes.status, 201);
    const productId = createRes.body.product._id;

    const updateRes = await request(app)
      .put(`/api/products/${productId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ price: 549, stock: 5 });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.product.price, 549);

    const delRes = await request(app)
      .delete(`/api/products/${productId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(delRes.status, 200);
  });

  it('supports Order creation, status update, and deletion', async () => {
    const usersRes = await request(app)
      .get('/api/users?limit=1')
      .set('Authorization', `Bearer ${token}`);
    const productsRes = await request(app)
      .get('/api/products?limit=1')
      .set('Authorization', `Bearer ${token}`);

    const customer = usersRes.body.items[0];
    const product = productsRes.body.items[0];

    const createRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId: customer._id,
        items: [{ productId: product._id, quantity: 2 }],
        paymentMethod: 'invoice',
      });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.order.totalAmount, product.price * 2);

    const orderId = createRes.body.order._id;
    const updRes = await request(app)
      .put(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed' });
    assert.equal(updRes.status, 200);
    assert.equal(updRes.body.order.status, 'completed');

    const delRes = await request(app)
      .delete(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(delRes.status, 200);
  });

  it('returns report summaries and exports CSV', async () => {
    const summaryRes = await request(app)
      .get('/api/reports/summary?months=12')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(summaryRes.status, 200);
    assert.ok(summaryRes.body.monthlyRevenue.length > 0);
    assert.ok(summaryRes.body.topProducts.length > 0);

    const csvRes = await request(app)
      .get('/api/reports/export?type=users&format=csv')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.match(csvRes.text, /Name,Email,Role,Status,Department,Joined/);
  });

  it('supports MONGO_URI and MONGODB_URI resolution and multi-origin CORS', async () => {
    const prevMongo = process.env.MONGO_URI;
    const prevMongodb = process.env.MONGODB_URI;
    const prevClient = process.env.CLIENT_URL;
    try {
      delete process.env.MONGO_URI;
      process.env.MONGODB_URI = 'mongodb://example.test/from_mongodb_uri';
      assert.equal(resolveMongoUri(), 'mongodb://example.test/from_mongodb_uri');

      process.env.MONGO_URI = 'mongodb://example.test/from_mongo_uri';
      assert.equal(resolveMongoUri(), 'mongodb://example.test/from_mongo_uri');

      process.env.CLIENT_URL = 'https://app.vercel.app/, http://localhost:5173';
      const corsApp = createApp();
      const allowedRes = await request(corsApp)
        .get('/api/health')
        .set('Origin', 'https://app.vercel.app');
      assert.equal(allowedRes.status, 200);
      assert.equal(allowedRes.headers['access-control-allow-origin'], 'https://app.vercel.app');
    } finally {
      if (prevMongo === undefined) delete process.env.MONGO_URI;
      else process.env.MONGO_URI = prevMongo;
      if (prevMongodb === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = prevMongodb;
      if (prevClient === undefined) delete process.env.CLIENT_URL;
      else process.env.CLIENT_URL = prevClient;
    }
  });
});

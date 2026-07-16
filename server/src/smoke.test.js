import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';

const BASE = 'http://localhost:3000';

describe('PanBiz API Health', () => {
  it('should return health status', async () => {
    const res = await fetch(`${BASE}/health`);
    const data = await res.json();
    assert.strictEqual(res.status, 200);
    assert.strictEqual(data.status, 'ok');
    assert(data.timestamp);
  });
});

describe('PanBiz API Auth', () => {
  let token;

  it('should reject invalid login', async () => {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staff_code: 'INVALID', pin: '0000' }),
    });
    assert.strictEqual(res.status, 401);
  });

  it('should login with valid credentials', async () => {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staff_code: 'ADMIN', pin: '0000' }),
    });
    const data = await res.json();
    assert.strictEqual(res.status, 200);
    assert(data.token);
    assert(data.user);
    assert.strictEqual(data.user.role, 'owner');
    token = data.token;
  });

  it('should get current user', async () => {
    const res = await fetch(`${BASE}/api/auth/me`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    const data = await res.json();
    assert.strictEqual(res.status, 200);
    assert(data.staff_code);
  });

  it('should reject without token', async () => {
    const res = await fetch(`${BASE}/api/auth/me`);
    assert.strictEqual(res.status, 401);
  });
});

describe('PanBiz API Products', () => {
  let token;

  before(async () => {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staff_code: 'ADMIN', pin: '0000' }),
    });
    const data = await res.json();
    token = data.token;
  });

  it('should list categories', async () => {
    const res = await fetch(`${BASE}/api/categories`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert(Array.isArray(data));
  });

  it('should list products with pagination', async () => {
    const res = await fetch(`${BASE}/api/products?limit=5`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    const data = await res.json();
    assert.strictEqual(res.status, 200);
    assert(data.data);
    assert(data.pagination);
  });

  it('should list ingredients', async () => {
    const res = await fetch(`${BASE}/api/ingredients`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert(Array.isArray(data));
  });

  it('should list tables', async () => {
    const res = await fetch(`${BASE}/api/tables`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert(Array.isArray(data));
  });

  it('should get today report', async () => {
    const res = await fetch(`${BASE}/api/reports/today`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert(data.summary);
  });

  it('should get settings', async () => {
    const res = await fetch(`${BASE}/api/settings`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert(data.store_id);
  });

  it('should validate request body', async () => {
    const res = await fetch(`${BASE}/api/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ name: '' }),
    });
    assert.strictEqual(res.status, 400);
  });
});

require('dotenv').config();
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const connectDB = require('../DB/connection');
const seedInitialData = require('../DB/seed');
const { createApp } = require('../index');
const users = require('../Model/userModel');
const awards = require('../Model/awardModel');
const nominations = require('../Model/nominationModel');

let server;
let baseUrl;
let userToken;
let adminToken;
let testUserId;
let createdAwardIds = [];
let activeAwardIds = [];
const uniqueSuffix = Date.now();
const testUserEmail = `testuser_${uniqueSuffix}@example.com`;

const request = async (path, { method = 'GET', body, token } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();
  return { status: res.status, data };
};

describe('OCAI Awards 2026 API & Business Logic', () => {
  before(async () => {
    await connectDB();
    await seedInitialData();

    const app = createApp();
    server = app.listen(0);
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api`;
  });

  after(async () => {
    if (testUserId) {
      await nominations.deleteMany({ userId: testUserId });
      await users.deleteOne({ _id: testUserId });
    }
    if (createdAwardIds.length > 0) {
      await awards.deleteMany({ _id: { $in: createdAwardIds } });
    }
    if (server) server.close();
    await mongoose.disconnect();
  });

  it('registers a customer user and logs in', async () => {
    const reg = await request('/auth/register', {
      method: 'POST',
      body: { name: 'Test Customer', email: testUserEmail, password: 'password123' },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.success, true);
    assert.ok(reg.data.token);
    testUserId = reg.data.user.id;

    const login = await request('/auth/login', {
      method: 'POST',
      body: { email: testUserEmail, password: 'password123' },
    });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.role, 'user');
    userToken = login.data.token;
  });

  it('fetches active awards with pagination', async () => {
    const res = await request('/awards?page=1&limit=5');
    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.ok(res.data.awards.length >= 3);
    activeAwardIds = res.data.awards.map((a) => a._id);
  });

  it('requires guardian information when ageGroup is 8-17', async () => {
    const res = await request('/nominations', {
      method: 'POST',
      token: userToken,
      body: {
        nominationType: 'Someone',
        nomineeName: 'Junior Nominee',
        awardId: activeAwardIds[0],
        ageGroup: '8-17',
        mobile: '9876543210',
        email: `junior_${uniqueSuffix}@example.com`,
        socialUrl: 'https://linkedin.com/in/junior',
        bio: 'Student creator building community science kits.',
      },
    });
    assert.equal(res.status, 400);
    assert.match(res.data.message, /guardian/i);
  });

  it('submits a valid nomination, generates Nomination ID, and blocks duplicate category', async () => {
    const first = await request('/nominations', {
      method: 'POST',
      token: userToken,
      body: {
        nominationType: 'Someone',
        nomineeName: 'Junior Nominee',
        awardId: activeAwardIds[0],
        ageGroup: '8-17',
        mobile: '9876543210',
        email: `junior_${uniqueSuffix}@example.com`,
        socialUrl: 'https://linkedin.com/in/junior',
        bio: 'Student creator building community science kits.',
        guardianName: 'Parent Name',
        guardianContact: '9876500000',
        guardianRelation: 'Mother',
      },
    });
    assert.equal(first.status, 201);
    assert.match(first.data.nomination.nominationId, /^OCAI-2026-/);

    const dup = await request('/nominations', {
      method: 'POST',
      token: userToken,
      body: {
        nominationType: 'Self',
        nomineeName: 'Another Name',
        awardId: activeAwardIds[0],
        ageGroup: '18-25',
        mobile: '9876543211',
        email: `second_${uniqueSuffix}@example.com`,
        socialUrl: 'https://linkedin.com/in/second',
        bio: 'Second attempt in the exact same category.',
      },
    });
    assert.equal(dup.status, 409);
  });

  it('enforces a maximum of 2 distinct award categories per user', async () => {
    const second = await request('/nominations', {
      method: 'POST',
      token: userToken,
      body: {
        nominationType: 'Self',
        nomineeName: 'Test Customer',
        awardId: activeAwardIds[1],
        ageGroup: '26-40',
        mobile: '9876543212',
        email: `cat2_${uniqueSuffix}@example.com`,
        socialUrl: 'https://linkedin.com/in/cat2',
        bio: 'Community volunteer leading local education drives.',
      },
    });
    assert.equal(second.status, 201);

    const third = await request('/nominations', {
      method: 'POST',
      token: userToken,
      body: {
        nominationType: 'Self',
        nomineeName: 'Test Customer',
        awardId: activeAwardIds[2],
        ageGroup: '26-40',
        mobile: '9876543213',
        email: `cat3_${uniqueSuffix}@example.com`,
        socialUrl: 'https://linkedin.com/in/cat3',
        bio: 'Third category should be rejected by business logic.',
      },
    });
    assert.equal(third.status, 400);
    assert.match(third.data.message, /maximum of 2/i);
  });

  it('blocks non-admin access to admin endpoints and allows admin management', async () => {
    const forbidden = await request('/admin/dashboard', { token: userToken });
    assert.equal(forbidden.status, 403);

    const adminLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: 'admin@ocaiawards.com', password: 'Admin@123' },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.data.token;

    const stats = await request('/admin/dashboard', { token: adminToken });
    assert.equal(stats.status, 200);
    assert.ok(stats.data.stats.totalNominations >= 2);

    const mine = await request('/nominations/me', { token: userToken });
    assert.equal(mine.status, 200);
    assert.equal(mine.data.nominations.length, 2);

    const nomId = mine.data.nominations[0]._id;
    const statusUpdate = await request(`/admin/nominations/${nomId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Accepted', adminRemarks: 'Verified eligibility.' },
    });
    assert.equal(statusUpdate.status, 200);
    assert.equal(statusUpdate.data.nomination.status, 'Accepted');

    const newAward = await request('/admin/awards', {
      method: 'POST',
      token: adminToken,
      body: {
        title: `Test Award ${uniqueSuffix}`,
        description: 'Temporary test award category.',
        eligibilityCriteria: 'Open to test users.',
        categoryGroup: 'Testing',
      },
    });
    assert.equal(newAward.status, 201);
    createdAwardIds.push(newAward.data.award._id);

    const updatedAward = await request(`/admin/awards/${newAward.data.award._id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(updatedAward.status, 200);
    assert.equal(updatedAward.data.award.isActive, false);

    const userDetail = await request(`/admin/users/${testUserId}`, { token: adminToken });
    assert.equal(userDetail.status, 200);
    assert.equal(userDetail.data.nominations.length, 2);
  });
});

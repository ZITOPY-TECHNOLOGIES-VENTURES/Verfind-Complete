'use strict';
const request = require('supertest');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { app } = require('../server');
const { __reset, __store } = require('@prisma/client');
const { registerAndLogin } = require('./helpers/auth');

async function createAdminAndLogin(email) {
  const password = 'AdminPassword123!';
  const hash = await bcrypt.hash(password, 4);
  const now = new Date();
  __store.user.push({
    id: crypto.randomUUID(),
    username: 'Admin',
    email,
    password: hash,
    role: 'admin',
    isEmailVerified: true,
    isKycVerified: true,
    createdAt: now,
    updatedAt: now,
  });
  const res = await request(app).post('/api/auth/login').send({ email, password }).expect(200);
  return { token: res.body.token, user: res.body.user };
}

beforeEach(() => __reset());

describe('Tenant Property Requests & Approval Workflow API', () => {
  it('routes a tenant property request to pending status for admin review', async () => {
    const { token, user } = await registerAndLogin(app, { username: 'Tenant1', email: 'tenant1@test.com', role: 'tenant' });
    const res = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        preferredLocation: 'Maitama',
        budget: 2500000,
        propertyType: 'Two_bedroom',
        notes: 'Needs reliable water supply',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.request.preferredLocation).toBe('Maitama');
    expect(res.body.request.budget).toBe(2500000);
    expect(res.body.request.tenantId).toBe(user.id);
    expect(res.body.request.status).toBe('pending');
  });

  it('rejects property request when missing mandatory fields', async () => {
    const { token } = await registerAndLogin(app, { username: 'Tenant2', email: 'tenant2@test.com', role: 'tenant' });
    const res = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${token}`)
      .send({ preferredLocation: '', budget: null });

    expect(res.status).toBe(400);
  });

  it('blocks unverified agents and hides pending requests from verified agents until approved', async () => {
    const { token: tenantToken } = await registerAndLogin(app, { username: 'Tenant3', email: 'tenant3@test.com', role: 'tenant' });
    const { token: agentToken, user: agent } = await registerAndLogin(app, { username: 'Agent1', email: 'agent1@test.com', role: 'agent' });
    const { token: adminToken } = await createAdminAndLogin('admin1@test.com');

    const created = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${tenantToken}`)
      .send({ preferredLocation: 'Gwarimpa', budget: 1200000, propertyType: 'Self_contain' });
    const reqId = created.body.request.id;

    // Unverified agent is blocked
    const unverifiedRes = await request(app)
      .get('/api/requests')
      .set('Authorization', `Bearer ${agentToken}`);
    expect(unverifiedRes.status).toBe(403);

    // Approve agent KYC
    const storeAgent = __store.user.find(u => u.id === agent.id);
    storeAgent.isKycVerified = true;

    // Pending request is not visible to verified agent yet
    const beforeApprove = await request(app)
      .get('/api/requests')
      .set('Authorization', `Bearer ${agentToken}`);
    expect(beforeApprove.status).toBe(200);
    expect(beforeApprove.body.requests).toHaveLength(0);

    // Non-admin cannot approve
    const forbiddenReview = await request(app)
      .put(`/api/admin/requests/${reqId}/review`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ action: 'approve' });
    expect(forbiddenReview.status).toBe(403);

    // Admin sees pending request including tenantEmail
    const adminList = await request(app)
      .get('/api/admin/requests?status=pending')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.requests).toHaveLength(1);
    expect(adminList.body.requests[0].tenantEmail).toBe('tenant3@test.com');

    // Admin approves request
    const approveRes = await request(app)
      .put(`/api/admin/requests/${reqId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'approve' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.request.status).toBe('approved');

    // Verified agent now sees approved request, with tenantEmail hidden
    const afterApprove = await request(app)
      .get('/api/requests')
      .set('Authorization', `Bearer ${agentToken}`);
    expect(afterApprove.status).toBe(200);
    expect(afterApprove.body.requests).toHaveLength(1);
    expect(afterApprove.body.requests[0].preferredLocation).toBe('Gwarimpa');
    expect(afterApprove.body.requests[0].tenantEmail).toBeUndefined();
  });

  it('keeps rejected requests hidden from agents', async () => {
    const { token: tenantToken } = await registerAndLogin(app, { username: 'Tenant4', email: 'tenant4@test.com', role: 'tenant' });
    const { token: agentToken, user: agent } = await registerAndLogin(app, { username: 'Agent2', email: 'agent2@test.com', role: 'agent' });
    const { token: adminToken } = await createAdminAndLogin('admin2@test.com');
    __store.user.find(u => u.id === agent.id).isKycVerified = true;

    const created = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${tenantToken}`)
      .send({ preferredLocation: 'Wuse', budget: 900000, propertyType: 'One_bedroom' });

    const rejectRes = await request(app)
      .put(`/api/admin/requests/${created.body.request.id}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'reject', adminNote: 'Unrealistic budget for Wuse' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.request.status).toBe('rejected');
    expect(rejectRes.body.request.adminNote).toBe('Unrealistic budget for Wuse');

    const agentRes = await request(app)
      .get('/api/requests')
      .set('Authorization', `Bearer ${agentToken}`);
    expect(agentRes.status).toBe(200);
    expect(agentRes.body.requests).toHaveLength(0);
  });
});

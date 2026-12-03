import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.js';
import { resetDbForTests } from '../server/db/database.js';

describe('TRIAGE Helpdesk CRM & Support Ticketing API', () => {
  const app = createApp();

  beforeEach(() => {
    resetDbForTests();
  });

  async function loginAs(email: string, password: string): Promise<string> {
    const res = await request(app).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    return res.body.token as string;
  }

  async function registerRequester(
    name = 'Raisha Nuha Aindy',
    email = 'raisha.aindy@student.president.ac.id',
    password = 'User123!',
    department = 'Information Systems'
  ): Promise<string> {
    const res = await request(app).post('/api/auth/register').send({
      name,
      email,
      password,
      department,
    });
    expect(res.status).toBe(201);
    return res.body.token as string;
  }

  it('returns system and SQLite health check at /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.database.connected).toBe(true);
    expect(res.body.database.ticketCount).toBeGreaterThanOrEqual(0);
  });

  it('enforces authentication, campus domain validation, and role-based access control', async () => {
    const unauth = await request(app).get('/api/tickets');
    expect(unauth.status).toBe(401);

    // Reject non-PresUniv domain
    const nonCampus = await request(app).post('/api/auth/register').send({
      name: 'External User',
      email: 'user@gmail.com',
      password: 'User123!',
    });
    expect(nonCampus.status).toBe(400);

    // Accept President University student registration
    const requesterToken = await registerRequester();
    const analyticsDenied = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${requesterToken}`);
    expect(analyticsDenied.status).toBe(403);
  });

  it('supports single-use forgot and reset password flow', async () => {
    const missingRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'unknown@president.ac.id' });
    expect(missingRes.status).toBe(404);

    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'naisya.dinata@president.ac.id' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.resetToken).toBeTruthy();
    const resetToken = forgotRes.body.resetToken as string;

    // Reject mismatched confirmation
    const mismatchRes = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      newPassword: 'NewStaffPassword123!',
      confirmPassword: 'DifferentPassword123!',
    });
    expect(mismatchRes.status).toBe(400);

    // Reject reusing current password
    const samePassRes = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      newPassword: 'Staff123!',
      confirmPassword: 'Staff123!',
    });
    expect(samePassRes.status).toBe(400);

    // Valid password reset succeeds
    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      newPassword: 'NewStaffPassword123!',
      confirmPassword: 'NewStaffPassword123!',
    });
    expect(resetRes.status).toBe(200);

    // Token cannot be reused
    const reuseRes = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      newPassword: 'AnotherPassword123!',
      confirmPassword: 'AnotherPassword123!',
    });
    expect(reuseRes.status).toBe(400);

    // Login works with new password
    const newToken = await loginAs('naisya.dinata@president.ac.id', 'NewStaffPassword123!');
    expect(newToken).toBeTruthy();
  });

  it('supports end-to-end ticketing, staff triage, internal notes, and CSAT', async () => {
    const requesterToken = await registerRequester();
    const staffToken = await loginAs('naisya.dinata@president.ac.id', 'Staff123!');

    // 1. Requester creates a new ticket
    const createRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({
        title: 'Monitor flickering in B.308 Classroom',
        description: 'Display blinks every 5 seconds on podium workstation.',
        category: 'Hardware & Lab',
        priority: 'High',
        location: 'B.308 Classroom',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.ticket.ticket_key).toMatch(/^TKT-2026-/);
    const ticketId = createRes.body.ticket.id as number;

    // 2. Requester cannot submit CSAT before ticket is Resolved
    const earlyCsat = await request(app)
      .post(`/api/tickets/${ticketId}/csat`)
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({ rating: 5 });
    expect(earlyCsat.status).toBe(400);

    // 3. Staff assigns self, adds internal note and public reply, and resolves ticket
    const patchRes = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'In Progress', assigned_to: 2 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.ticket.status).toBe('In Progress');

    await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ body: 'Internal check: swap DisplayPort cable', is_internal: true });

    await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ body: 'Cable replaced, please verify.', is_internal: false });

    // Requester must NOT see internal notes
    const reqDetail = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${requesterToken}`);
    expect(reqDetail.status).toBe(200);
    expect(reqDetail.body.comments).toHaveLength(1);
    expect(reqDetail.body.comments[0].body).toContain('Cable replaced');

    // Resolve ticket and submit CSAT rating
    await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'Resolved' });

    const csatRes = await request(app)
      .post(`/api/tickets/${ticketId}/csat`)
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({ rating: 5, comment: 'Fixed quickly!' });
    expect(csatRes.status).toBe(200);
    expect(csatRes.body.ticket.csat_rating).toBe(5);

    // Public ticket tracker returns sanitized public comments without internal notes
    const trackRes = await request(app).get(
      `/api/tickets/track?key=${createRes.body.ticket.ticket_key}&email=raisha.aindy@student.president.ac.id`
    );
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.ticket.status).toBe('Resolved');
    expect(trackRes.body.comments).toHaveLength(1);

    // Requester confirms resolution -> Closed, and can reopen if needed
    const confirmRes = await request(app)
      .post(`/api/tickets/${ticketId}/confirm`)
      .set('Authorization', `Bearer ${requesterToken}`);
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.ticket.status).toBe('Closed');

    const reopenRes = await request(app)
      .post(`/api/tickets/${ticketId}/reopen`)
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({ reason: 'Flickering returned after reboot.' });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.ticket.status).toBe('Open');
  });

  it('provides CRM directory, analytics overview, and incident RCA workflow', async () => {
    const adminToken = await loginAs('siti.habil@president.ac.id', 'Admin123!');

    const crmRes = await request(app)
      .get('/api/crm/requesters')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(crmRes.status).toBe(200);
    expect(crmRes.body.requesters.length).toBeGreaterThanOrEqual(0);

    const analyticsRes = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.kpis.totalTickets).toBeGreaterThanOrEqual(0);
    expect(analyticsRes.body.staffWorkload.length).toBeGreaterThanOrEqual(1);
    expect(analyticsRes.body.slaPolicies).toHaveLength(4);
    expect(analyticsRes.body.csatDistribution).toHaveLength(5);

    // Create & update CRM requester contact
    const crmCreate = await request(app)
      .post('/api/crm/requesters')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Nadia Kusuma',
        email: 'nadia@student.president.ac.id',
        department: 'Information Systems (IS 2026)',
        campus_id: '2026010991',
        notes: 'Student Council IT Liaison',
      });
    expect(crmCreate.status).toBe(201);
    const createdReqId = crmCreate.body.requester.id as number;

    const crmPatch = await request(app)
      .patch(`/api/crm/requesters/${createdReqId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ phone: '+62 812-1111-2222', notes: 'Updated liaison note' });
    expect(crmPatch.status).toBe(200);
    expect(crmPatch.body.requester.notes).toBe('Updated liaison note');

    // Create 2 tickets to verify bulk updates
    const t1 = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Projector HDMI in A.215 not detecting',
        description: 'Class is waiting for projector connection.',
        category: 'Hardware & Lab',
        priority: 'Critical',
      });
    expect(t1.status).toBe(201);

    const t2 = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Wi-Fi AP coverage drop in Adam Kurniawan Library',
        description: 'Signal keeps dropping near study carrels.',
        category: 'Network & Wi-Fi',
        priority: 'Medium',
      });
    expect(t2.status).toBe(201);

    // Bulk ticket update
    const bulkRes = await request(app)
      .post('/api/tickets/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketIds: [t1.body.ticket.id, t2.body.ticket.id], status: 'Triaged', assigned_to: 2 });
    expect(bulkRes.status).toBe(200);
    expect(bulkRes.body.updatedCount).toBe(2);

    // Publish KB article
    const kbRes = await request(app)
      .post('/api/kb')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'How to Clear Campus Browser Cache',
        category: 'LMS & Portal',
        summary: 'Quick steps to reset stale LMS session cookies.',
        content: '1. Open Settings -> Privacy -> Clear browsing data.',
      });
    expect(kbRes.status).toBe(201);

    // Simulate, transition, & resolve incident on Service #1 with RCA & CAPA
    const incRes = await request(app)
      .post('/api/services/1/incidents')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Simulated Wi-Fi RADIUS timeout',
        severity: 'Critical',
        service_status: 'Outage',
        description: 'Testing incident response workflow.',
      });
    expect(incRes.status).toBe(201);
    const incidentId = incRes.body.incident.id as number;

    const stepRes = await request(app)
      .patch(`/api/services/incidents/${incidentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Identified' });
    expect(stepRes.status).toBe(200);
    expect(stepRes.body.incident.status).toBe('Identified');

    const resolveRes = await request(app)
      .patch(`/api/services/incidents/${incidentId}/resolve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        rca_summary: 'Restarted secondary RADIUS daemon and verified failover.',
        capa_action: 'Enable automated RADIUS health alert.',
      });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.incident.status).toBe('Resolved');
    expect(resolveRes.body.incident.capa_action).toContain('RADIUS health alert');
  });
});

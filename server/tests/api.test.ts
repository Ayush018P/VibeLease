import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { OAuth2Client } from 'google-auth-library';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { AgreementModel } from '../src/modules/agreements/agreement.model.js';
import { NotificationModel } from '../src/modules/notifications/notification.model.js';

let mongod: MongoMemoryServer;
const app = createApp();

function makeOnboardingPayload(intent: 'looking_for_flatmate' | 'looking_for_room', firstName: string) {
  return {
    basic: {
      firstName,
      age: 26,
      occupation: 'Software Engineer',
      bio: 'Clean, quiet professional looking for a comfortable flat in Pune.',
      photoUrl: '',
    },
    accommodation: {
      intent,
      city: 'Pune',
      preferredLocalities: ['Baner', 'Balewadi'],
      budgetMin: 12000,
      budgetMax: 18000,
      moveInDate: '2026-05-01',
      expectedStayMonths: 11,
      roomAvailability: 'private_room',
      furnishing: 'semi_furnished',
    },
    lifestyle: {
      sleepSchedule: { self: 'moderate', accepted: ['early_bird', 'moderate'], importance: 'important' },
      workArrangement: { self: 'hybrid', accepted: ['hybrid', 'office_full'], importance: 'flexible' },
      cleanliness: { self: 'tidy', accepted: ['spotless', 'tidy'], importance: 'important' },
      cookingHabits: { self: 'occasional_cook', accepted: ['daily_home_cook', 'occasional_cook'], importance: 'flexible' },
      dietary: { self: 'veg_only', accepted: ['veg_only', 'eggetarian'], importance: 'important' },
      smoking: { self: 'no_smoking', accepted: ['no_smoking'], importance: 'non_negotiable' },
      alcohol: { self: 'occasional_private', accepted: ['no_alcohol', 'occasional_private'], importance: 'flexible' },
      guestFrequency: { self: 'weekends_only', accepted: ['rarely', 'weekends_only'], importance: 'important' },
      noiseSensitivity: { self: 'moderate', accepted: ['very_quiet', 'moderate'], importance: 'important' },
      pets: { self: 'no_pets', accepted: ['no_pets', 'pet_friendly'], importance: 'flexible' },
      socialPreference: { self: 'friendly_occasional', accepted: ['independent', 'friendly_occasional'], importance: 'flexible' },
      sharedExpenses: { self: 'strictly_split_all', accepted: ['strictly_split_all'], importance: 'important' },
    },
    scenarios: {
      delayed_rent: 'advance_notice_once',
      overnight_guests: 'heads_up_48h',
      shared_groceries: 'staples_splitwise',
      dirty_common_spaces: 'gentle_reminder',
      electricity_dispute: 'seasonal_discussion',
      work_from_home: 'shared_schedule',
      early_departure: 'one_month_notice',
      personal_boundaries: 'ask_for_non_consumables',
      late_night_noise: 'reasonable_11_30',
      conflict_resolution: 'direct_message_first',
    },
    onboardingCompleted: true,
  };
}

async function registerAgent(email: string, password = 'Password123!') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ email, password });
  return { agent, res, csrf: res.body.csrfToken as string };
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key]!.deleteMany({});
  }
});

describe('VibeLease API integration tests', () => {
  it('registers, logs in, rejects duplicate registration, and validates input', async () => {
    const { res: regRes } = await registerAgent('riya@example.com');
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.email).toBe('riya@example.com');
    expect(regRes.body.user.passwordHash).toBeUndefined();

    const dup = await request(app)
      .post('/api/auth/register')
      .send({ email: 'RIYA@example.com', password: 'Password123!' });
    expect(dup.status).toBe(409);

    const invalid = await request(app)
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: '123' });
    expect(invalid.status).toBe(400);

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'riya@example.com', password: 'WrongPassword!' });
    expect(badLogin.status).toBe(401);
  });

  it('updates onboarding profile, bumps profileVersion, and hides private scenario answers in discovery', async () => {
    const a = await registerAgent('a@example.com');
    const b = await registerAgent('b@example.com');

    const updA = await a.agent
      .put('/api/users/me/onboarding')
      .set('x-csrf-token', a.csrf)
      .send(makeOnboardingPayload('looking_for_flatmate', 'Aarav'));
    expect(updA.status).toBe(200);
    expect(updA.body.user.profileVersion).toBe(2);

    const updB = await b.agent
      .put('/api/users/me/onboarding')
      .set('x-csrf-token', b.csrf)
      .send(makeOnboardingPayload('looking_for_room', 'Neha'));
    expect(updB.status).toBe(200);

    const disc = await a.agent.get('/api/discovery');
    expect(disc.status).toBe(200);
    expect(disc.body.items).toHaveLength(1);
    const candidate = disc.body.items[0];
    expect(candidate.profile.basic.firstName).toBe('Neha');
    expect(candidate.profile.email).toBeUndefined();
    expect(candidate.profile.scenarios).toBeUndefined();
    expect(candidate.compatibility.overallScore).toBe(100);
  });

  it('enforces mutual matching, blocks unauthorized chat, and revokes access on block', async () => {
    const a = await registerAgent('a2@example.com');
    const b = await registerAgent('b2@example.com');
    const c = await registerAgent('c2@example.com');

    await a.agent
      .put('/api/users/me/onboarding')
      .set('x-csrf-token', a.csrf)
      .send(makeOnboardingPayload('looking_for_flatmate', 'Aarav'));
    await b.agent
      .put('/api/users/me/onboarding')
      .set('x-csrf-token', b.csrf)
      .send(makeOnboardingPayload('looking_for_room', 'Neha'));
    await c.agent
      .put('/api/users/me/onboarding')
      .set('x-csrf-token', c.csrf)
      .send(makeOnboardingPayload('looking_for_room', 'Vikram'));

    const idA = a.res.body.user.id as string;
    const idB = b.res.body.user.id as string;

    // One-sided connect must NOT create a match
    const oneSided = await a.agent
      .post('/api/matches/interact')
      .set('x-csrf-token', a.csrf)
      .send({ targetUserId: idB, action: 'connect' });
    expect(oneSided.status).toBe(200);
    expect(oneSided.body.matched).toBe(false);

    // Reciprocal connect creates a single match
    const reciprocal = await b.agent
      .post('/api/matches/interact')
      .set('x-csrf-token', b.csrf)
      .send({ targetUserId: idA, action: 'connect' });
    expect(reciprocal.status).toBe(200);
    expect(reciprocal.body.matched).toBe(true);
    const matchId = reciprocal.body.matchId as string;

    // Duplicate connect does not create a second match
    const dupConnect = await b.agent
      .post('/api/matches/interact')
      .set('x-csrf-token', b.csrf)
      .send({ targetUserId: idA, action: 'connect' });
    expect(dupConnect.body.matchId).toBe(matchId);

    // Matched users can message
    const msgRes = await a.agent
      .post(`/api/messages/${matchId}`)
      .set('x-csrf-token', a.csrf)
      .send({ body: 'Hi Neha, would love to discuss the Baner flat!' });
    expect(msgRes.status).toBe(201);

    // Unauthorized third user C cannot access match messages
    const unauth = await c.agent.get(`/api/messages/${matchId}`);
    expect(unauth.status).toBe(403);

    // Blocking revokes messaging access
    const blockRes = await a.agent
      .post('/api/matches/block')
      .set('x-csrf-token', a.csrf)
      .send({ targetUserId: idB });
    expect(blockRes.status).toBe(200);

    const afterBlock = await b.agent.get(`/api/messages/${matchId}`);
    expect(afterBlock.status).toBe(403);
  });

  it('enforces optimistic concurrency and mutual version acceptance on living agreements', async () => {
    const a = await registerAgent('a3@example.com');
    const b = await registerAgent('b3@example.com');

    await a.agent
      .put('/api/users/me/onboarding')
      .set('x-csrf-token', a.csrf)
      .send(makeOnboardingPayload('looking_for_flatmate', 'Aarav'));
    await b.agent
      .put('/api/users/me/onboarding')
      .set('x-csrf-token', b.csrf)
      .send(makeOnboardingPayload('looking_for_room', 'Neha'));

    const idA = a.res.body.user.id as string;
    const idB = b.res.body.user.id as string;

    await a.agent
      .post('/api/matches/interact')
      .set('x-csrf-token', a.csrf)
      .send({ targetUserId: idB, action: 'connect' });
    const matchRes = await b.agent
      .post('/api/matches/interact')
      .set('x-csrf-token', b.csrf)
      .send({ targetUserId: idA, action: 'connect' });
    const matchId = matchRes.body.matchId as string;

    const fields = {
      rentPaymentDate: '5th of every month',
      utilityBillSplit: '50/50 on electricity, Wi-Fi, and water',
      cleaningSchedule: 'Maid daily + Sunday kitchen reset',
      guestExpectations: '48h heads-up for overnight guests',
      quietHours: '11:30 PM to 7:00 AM on weekdays',
      sharedGroceries: 'Staples split via Splitwise',
      noticePeriod: '1 full calendar month notice',
      securityDepositTerms: 'Split 50/50; refunded on replacement',
      additionalNotes: '',
    };

    // User A proposes v1
    const prop = await a.agent
      .put(`/api/agreements/${matchId}`)
      .set('x-csrf-token', a.csrf)
      .send({ submitProposal: true, fields });
    expect(prop.status).toBe(201);
    expect(prop.body.agreement.version).toBe(1);
    expect(prop.body.agreement.status).toBe('proposed');

    // User B tries to edit with stale expectedVersion 0 -> 409 conflict
    const staleEdit = await b.agent
      .put(`/api/agreements/${matchId}`)
      .set('x-csrf-token', b.csrf)
      .send({ expectedVersion: 0, submitProposal: true, fields });
    expect(staleEdit.status).toBe(409);

    // User B counter-proposes v2 with updated quietHours (invalidates A's v1 approval)
    const counter = await b.agent
      .put(`/api/agreements/${matchId}`)
      .set('x-csrf-token', b.csrf)
      .send({
        expectedVersion: 1,
        submitProposal: true,
        fields: { ...fields, quietHours: '11:00 PM to 7:00 AM' },
      });
    expect(counter.status).toBe(200);
    expect(counter.body.agreement.version).toBe(2);
    expect(counter.body.agreement.status).toBe('counter_proposed');
    expect(counter.body.agreement.approvals).toHaveLength(1);

    // User A accepts v2 -> both approved -> status becomes accepted
    const accept = await a.agent
      .post(`/api/agreements/${matchId}/accept`)
      .set('x-csrf-token', a.csrf)
      .send({ expectedVersion: 2 });
    expect(accept.status).toBe(200);
    expect(accept.body.agreement.status).toBe('accepted');
    expect(accept.body.agreement.approvals).toHaveLength(2);
  });

  it('handles concurrent agreement acceptances, duplicate retries, race with counter-proposal, and unauthorized approval', async () => {
    const a = await registerAgent('a4@example.com');
    const b = await registerAgent('b4@example.com');
    const c = await registerAgent('c4@example.com');

    await a.agent
      .put('/api/users/me/onboarding')
      .set('x-csrf-token', a.csrf)
      .send(makeOnboardingPayload('looking_for_flatmate', 'Aarav'));
    await b.agent
      .put('/api/users/me/onboarding')
      .set('x-csrf-token', b.csrf)
      .send(makeOnboardingPayload('looking_for_room', 'Neha'));
    await c.agent
      .put('/api/users/me/onboarding')
      .set('x-csrf-token', c.csrf)
      .send(makeOnboardingPayload('looking_for_room', 'Vikram'));

    const idA = a.res.body.user.id as string;
    const idB = b.res.body.user.id as string;

    await a.agent
      .post('/api/matches/interact')
      .set('x-csrf-token', a.csrf)
      .send({ targetUserId: idB, action: 'connect' });
    const matchRes = await b.agent
      .post('/api/matches/interact')
      .set('x-csrf-token', b.csrf)
      .send({ targetUserId: idA, action: 'connect' });
    const matchId = matchRes.body.matchId as string;

    const fields = {
      rentPaymentDate: '5th of every month',
      utilityBillSplit: '50/50 on electricity, Wi-Fi, and water',
      cleaningSchedule: 'Maid daily + Sunday kitchen reset',
      guestExpectations: '48h heads-up for overnight guests',
      quietHours: '11:30 PM to 7:00 AM on weekdays',
      sharedGroceries: 'Staples split via Splitwise',
      noticePeriod: '1 full calendar month notice',
      securityDepositTerms: 'Split 50/50; refunded on replacement',
      additionalNotes: '',
    };

    // Propose v1
    const prop = await a.agent
      .put(`/api/agreements/${matchId}`)
      .set('x-csrf-token', a.csrf)
      .send({ submitProposal: true, fields });
    expect(prop.status).toBe(201);

    // Unauthorized third-party C cannot accept
    const unauthAccept = await c.agent
      .post(`/api/agreements/${matchId}/accept`)
      .set('x-csrf-token', c.csrf)
      .send({ expectedVersion: 1 });
    expect(unauthAccept.status).toBe(403);
    const endpoint = `/api/agreements/${matchId}`;
    const acceptanceCount = () =>
      NotificationModel.countDocuments({ matchId, type: 'agreement_accepted' });
    const retry = (member: typeof a, expectedVersion: number) =>
      member.agent.post(`${endpoint}/accept`).set('x-csrf-token', member.csrf).send({ expectedVersion });
    expect((await a.agent.get(endpoint)).body.agreement).toEqual(prop.body.agreement);
    expect((await retry(a, 1)).body.agreement).toEqual(prop.body.agreement);
    expect(await acceptanceCount()).toBe(0);

    // Simultaneous duplicate acceptance by B + acceptance by A on v1
    const [b1, b2, a1] = await Promise.all([
      b.agent.post(`/api/agreements/${matchId}/accept`).set('x-csrf-token', b.csrf).send({ expectedVersion: 1 }),
      b.agent.post(`/api/agreements/${matchId}/accept`).set('x-csrf-token', b.csrf).send({ expectedVersion: 1 }),
      a.agent.post(`/api/agreements/${matchId}/accept`).set('x-csrf-token', a.csrf).send({ expectedVersion: 1 }),
    ]);
    expect(b1.status).toBe(200);
    expect(b2.status).toBe(200);
    expect(a1.status).toBe(200);

    const afterSimultaneous = await a.agent.get(`/api/agreements/${matchId}`);
    expect(afterSimultaneous.body.agreement.status).toBe('accepted');
    expect(afterSimultaneous.body.agreement.approvals).toHaveLength(2);
    const accepted = afterSimultaneous.body.agreement;
    expect(accepted.approvals).toEqual([
      expect.objectContaining({ userId: idA, version: 1 }),
      expect.objectContaining({ userId: idB, version: 1 }),
    ]);
    expect(b1.body.agreement).toEqual(accepted);
    expect(b2.body.agreement).toEqual(accepted);
    expect((await retry(b, 1)).body.agreement).toEqual(accepted);
    expect(await acceptanceCount()).toBe(1);

    // Counter-propose v2, then race B's acceptance of v2 against A's counter-proposal of v2 -> v3
    const v2 = await a.agent
      .put(`/api/agreements/${matchId}`)
      .set('x-csrf-token', a.csrf)
      .send({ expectedVersion: 1, submitProposal: true, fields: { ...fields, quietHours: '11:00 PM' } });
    expect(v2.status).toBe(200);
    expect(v2.body.agreement.version).toBe(2);

    const [raceAccept, raceCounter] = await Promise.all([
      b.agent.post(`/api/agreements/${matchId}/accept`).set('x-csrf-token', b.csrf).send({ expectedVersion: 2 }),
      a.agent
        .put(`/api/agreements/${matchId}`)
        .set('x-csrf-token', a.csrf)
        .send({ expectedVersion: 2, submitProposal: true, fields: { ...fields, quietHours: '10:30 PM' } }),
    ]);

    // Either accept won first (200) and counter bumped to v3 (200), OR counter won first (200) and accept got 409
    expect([200, 409]).toContain(raceAccept.status);
    expect(raceCounter.status).toBe(200);

    const finalState = await a.agent.get(`/api/agreements/${matchId}`);
    expect(finalState.body.agreement.version).toBe(3);
    expect(finalState.body.agreement.status).toBe('counter_proposed');
    expect(finalState.body.agreement.approvals).toHaveLength(1);
    expect(finalState.body.agreement.approvals[0].version).toBe(3);

    // Stale accept on v2 must always return 409
    const staleAccept = await b.agent
      .post(`/api/agreements/${matchId}/accept`)
      .set('x-csrf-token', b.csrf)
      .send({ expectedVersion: 2 });
    expect(staleAccept.status).toBe(409);
    expect((await a.agent.get(endpoint)).body.agreement).toEqual(finalState.body.agreement);
    const countAfterRace = raceAccept.status === 200 ? 2 : 1;
    expect(await acceptanceCount()).toBe(countAfterRace);
    if (raceAccept.status === 200) {
      expect(raceAccept.body.agreement).toMatchObject({ status: 'accepted', version: 2 });
    }

    // Simulate an interruption between the legacy approval and finalization writes.
    const pending = await AgreementModel.findOneAndUpdate(
      { matchId, version: 3 },
      { $push: { approvals: { userId: idB, version: 3, acceptedAt: new Date() } } },
      { new: true }
    ).orFail();
    const repaired = await Promise.all([retry(a, 3), retry(b, 3)]);
    for (const response of repaired) {
      expect(response.status).toBe(200);
      expect(response.body.agreement).toMatchObject({ version: 3, status: 'accepted' });
      expect(response.body.agreement.approvals).toEqual(JSON.parse(JSON.stringify(pending.approvals)));
    }
    expect(await acceptanceCount()).toBe(countAfterRace + 1);
  });

  it('supports multi-city discovery, radius filtering, ideal neighbourhoods, and hides private workplaceLocality', async () => {
    const blrA = await registerAgent('blr_a@example.com');
    const blrB = await registerAgent('blr_b@example.com');
    const hydC = await registerAgent('hyd_c@example.com');

    const payloadA = makeOnboardingPayload('looking_for_flatmate', 'Ananya');
    payloadA.accommodation.city = 'Bengaluru';
    payloadA.accommodation.preferredLocalities = ['Koramangala'];
    (payloadA.accommodation as Record<string, unknown>).workplaceLocality = 'Indiranagar';

    const payloadB = makeOnboardingPayload('looking_for_room', 'Karthik');
    payloadB.accommodation.city = 'Bengaluru';
    payloadB.accommodation.preferredLocalities = ['HSR Layout'];
    (payloadB.accommodation as Record<string, unknown>).workplaceLocality = 'Bellandur';

    const payloadC = makeOnboardingPayload('looking_for_room', 'Sneha');
    payloadC.accommodation.city = 'Hyderabad';
    payloadC.accommodation.preferredLocalities = ['Gachibowli'];

    await blrA.agent.put('/api/users/me/onboarding').set('x-csrf-token', blrA.csrf).send(payloadA);
    await blrB.agent.put('/api/users/me/onboarding').set('x-csrf-token', blrB.csrf).send(payloadB);
    await hydC.agent.put('/api/users/me/onboarding').set('x-csrf-token', hydC.csrf).send(payloadC);

    // Same-city discovery excludes Hyderabad user C, includes Bengaluru user B within 10km
    const disc10 = await blrA.agent.get('/api/discovery?radiusKm=10');
    expect(disc10.status).toBe(200);
    expect(disc10.body.items).toHaveLength(1);
    expect(disc10.body.items[0].profile.basic.firstName).toBe('Karthik');
    // Private workplaceLocality must never be exposed
    expect(disc10.body.items[0].profile.accommodation.workplaceLocality).toBeUndefined();

    // Tight 2km radius from Koramangala excludes HSR Layout (~3.4km aerial)
    const disc2 = await blrA.agent.get('/api/discovery?radiusKm=2');
    expect(disc2.status).toBe(200);
    expect(disc2.body.items).toHaveLength(0);

    // Mutual match & Ideal Neighbourhood endpoint
    await blrA.agent
      .post('/api/matches/interact')
      .set('x-csrf-token', blrA.csrf)
      .send({ targetUserId: blrB.res.body.user.id, action: 'connect' });
    const mRes = await blrB.agent
      .post('/api/matches/interact')
      .set('x-csrf-token', blrB.csrf)
      .send({ targetUserId: blrA.res.body.user.id, action: 'connect' });

    const ideal = await blrA.agent.get(`/api/matches/${mRes.body.matchId}/ideal-neighbourhoods`);
    expect(ideal.status).toBe(200);
    expect(ideal.body.city).toBe('Bengaluru');
    expect(ideal.body.recommendations.length).toBeGreaterThanOrEqual(3);
  });

  it('verifies Google ID tokens, prevents duplicate accounts, and links existing email accounts', async () => {
    env.GOOGLE_CLIENT_ID = 'test-google-client-id';

    // Invalid token -> 401
    const spy = vi
      .spyOn(OAuth2Client.prototype, 'verifyIdToken')
      .mockRejectedValueOnce(new Error('Invalid token'));

    const invalidRes = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'bad-token' });
    expect(invalidRes.status).toBe(401);

    // Valid token for new user -> 200, creates user with onboardingCompleted: false
    spy.mockResolvedValueOnce({
      getPayload: () => ({
        sub: 'google-sub-123',
        email: 'googleuser@example.com',
        email_verified: true,
        given_name: 'Priya',
        picture: 'https://example.com/priya.jpg',
      }),
    } as never);

    const newRes = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'valid-token-1' });
    expect(newRes.status).toBe(200);
    expect(newRes.body.user.email).toBe('googleuser@example.com');
    expect(newRes.body.user.basic.firstName).toBe('Priya');
    expect(newRes.body.user.onboardingCompleted).toBe(false);

    // Existing local account with same email -> links googleSub without creating duplicate
    await registerAgent('linked@example.com');
    spy.mockResolvedValueOnce({
      getPayload: () => ({
        sub: 'google-sub-456',
        email: 'linked@example.com',
        email_verified: true,
        given_name: 'Rohan',
      }),
    } as never);

    const linkRes = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'valid-token-2' });
    expect(linkRes.status).toBe(200);
    expect(linkRes.body.user.email).toBe('linked@example.com');

    spy.mockRestore();
  });
});


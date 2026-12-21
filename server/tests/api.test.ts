import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { OAuth2Client } from 'google-auth-library';
import * as shared from '@vibelease/shared';
import { UserModel } from '../src/modules/users/user.model.js';
import { InteractionModel } from '../src/modules/matches/interaction.model.js';
import { MatchModel } from '../src/modules/matches/match.model.js';
import { createApp } from '../src/app.js';
import { env, envSchema } from '../src/config/env.js';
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
  const uri = mongod.getUri();
  if (!uri.startsWith('mongodb://127.0.0.1:')) throw new Error('Expected isolated MongoMemoryServer');
  await mongoose.connect(uri);
  await Promise.all([UserModel.init(), InteractionModel.init(), MatchModel.init()]);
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

async function discoveryFixture(size: number) {
  const viewer = await registerAgent('viewer@example.com');
  const self = shared.onboardingUpdateSchema.parse(makeOnboardingPayload('looking_for_flatmate', 'Viewer'));
  await viewer.agent.put('/api/users/me/onboarding').set('x-csrf-token', viewer.csrf)
    .send(self).expect(200);
  const rows = Array.from({ length: size }, (_, i) => {
    const profile = makeOnboardingPayload('looking_for_room', 'Candidate');
    if (i !== size - 1) profile.lifestyle.sleepSchedule.self = 'night_owl';
    return {
      ...profile,
      _id: new mongoose.Types.ObjectId((i + 1).toString(16).padStart(24, '0')),
      email: `candidate${i}@example.com`, isActive: true, isDemo: false,
      accommodation: { ...profile.accommodation, occupancy: i % 5 + 1, workplaceLocality: 'Wakad' },
    };
  });
  await UserModel.collection.insertMany(rows);
  const ranked = rows.map(row => ({
    id: row._id.toString(),
    score: shared.calculateCompatibility(self, shared.onboardingUpdateSchema.parse(row)).overallScore,
  })).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  expect(ranked[0]!.score).toBeGreaterThan(ranked[1]!.score);
  const get = (params = '') => viewer.agent.get('/api/discovery?' + params);
  return { get, rows, ranked, viewerId: new mongoose.Types.ObjectId(viewer.res.body.user.id) };
}

function pageIds(body: { items: { profile: { id: string } }[] }) {
  return body.items.map(item => item.profile.id);
}

it.runIf(process.env.DISCOVERY_BENCH === '1').each([100, 500, 1000])(
  'discovery benchmark %i', async size => {
    const { get, ranked } = await discoveryFixture(size);
    const times: number[] = [];
    for (let i = -3; i < 10; i++) {
      const start = performance.now();
      await get().expect(200);
      if (i >= 0) times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    const db = mongoose.connection.db!;
    const spy = vi.spyOn(shared, 'calculateCompatibility');
    const since = new Date();
    await db.command({ profile: 2 });
    let first;
    let calls;
    try {
      first = (await get().expect(200)).body;
      calls = spy.mock.calls.length;
    } finally {
      spy.mockRestore();
      await db.command({ profile: 0 });
    }
    const ops = await db.collection('system.profile').find({
      ts: { $gte: since }, op: { $in: ['query', 'getmore'] },
    }).toArray();
    const stats = ['query', 'getmore'].map(op => {
      const group = ops.filter(entry => entry.op === op);
      return { op, count: group.length,
        ms: group.reduce((n, entry) => n + entry.millis, 0),
        examined: group.reduce((n, entry) => n + entry.docsExamined, 0),
        candidates: group.filter(entry => entry.ns.endsWith('.users') &&
          (op === 'getmore' || entry.command.filter?._id?.$nin))
          .reduce((n, entry) => n + entry.nreturned, 0),
      };
    });
    const second = (await get('page=2').expect(200)).body;
    const ids = [...pageIds(first), ...pageIds(second)];
    const expected = ranked.slice(0, 20).map(r => r.id);
    console.log(JSON.stringify({ size, median: (times[4]! + times[5]!) / 2, p95: times[9],
      stats, calls, total: first.pagination.total, counts: first.neighbourhoodCounts,
      ordered: JSON.stringify(ids) === JSON.stringify(expected) }));
    expect.soft(first.pagination.total).toBe(size);
    expect.soft(first.neighbourhoodCounts).toEqual({ Baner: size, Balewadi: size });
    expect(ids).toEqual(expected);
  }, 60000
);

it('ranks every eligible profile with stable ties and deep page boundaries', async () => {
  const { get, ranked } = await discoveryFixture(213);
  for (const page of [1, 2, 1, 21, 22, 23]) {
    const { body } = await get('page=' + page).expect(200);
    expect(body.pagination).toEqual({ page, limit: 10, total: 213, totalPages: 22 });
    expect(pageIds(body)).toEqual(ranked.slice(10 * (page - 1), 10 * page).map(r => r.id));
    expect(body.neighbourhoodCounts).toEqual({ Baner: 213, Balewadi: 213 });
    for (const { profile } of body.items) {
      expect(profile.accommodation).not.toHaveProperty('workplaceLocality');
      for (const key of ['email', 'passwordHash', 'scenarios', 'locationPoint']) {
        expect(profile).not.toHaveProperty(key);
      }
    }
  }
});

it('rejects invalid filters and repeated scalars', async () => {
  const { get, viewerId } = await discoveryFixture(2);
  for (const query of [
    'page=0', 'page=1.2', 'page=9007199254740991', 'limit=21', 'limit=0', 'limit=NaN',
    'page=1&page=2', 'city=Pune&city=Pune', 'radiusKm=1&radiusKm=2', 'radiusKm=0',
    'radiusKm=-1', 'radiusKm=Infinity', 'radiusKm=', 'centerLat=1', 'centerLng=2',
    'centerLat=91&centerLng=0', 'centerLat=0&centerLng=-181', 'city=unknown',
    'locality=unknown', 'occupancy=1.5', 'budgetMax=NaN', 'moveInBefore=invalid',
  ]) {
    expect((await get(query)).status, query).toBe(400);
  }
  await UserModel.updateOne({ _id: viewerId }, { $unset: { accommodation: 1 } });
  await get('radiusKm=5').expect(400);
});

it('distinguishes exact and minimum occupancy and resolves locality aliases', async () => {
  const { get, rows } = await discoveryFixture(5);
  await UserModel.updateOne({ _id: rows[0]!._id }, {
    'accommodation.preferredLocalities': ['Unknown', 'Hinjewadi'],
  });
  const alias = (await get('locality=Hinjawadi').expect(200)).body;
  expect(pageIds(alias)).toEqual([rows[0]!._id.toString()]);
  expect(alias.items[0].profile.publicLocalityCenter.name).toBe('Hinjawadi');
  expect((await get('occupancy=4')).body.pagination.total).toBe(1);
  expect((await get('occupancyMin=4')).body.pagination.total).toBe(2);
});

it('checks raw distance before rounding and falls back to the selected city center', async () => {
  const { get, rows } = await discoveryFixture(3);
  await UserModel.updateOne({ _id: rows[0]!._id }, { 'accommodation.preferredLocalities': [] });
  await UserModel.updateOne({ _id: rows[1]!._id }, {
    'accommodation.city': 'Bengaluru', 'accommodation.preferredLocalities': ['Koramangala'],
    locationPoint: { type: 'Point', coordinates: [73.7868, 18.559] },
  });
  expect((await get()).body.pagination.total).toBe(2);
  const center = 'centerLat=18.5591&centerLng=73.7868';
  expect((await get(center + '&radiusKm=0.01')).body.pagination.total).toBe(0);
  const near = (await get(center + '&radiusKm=0.012')).body;
  expect(pageIds(near)).toEqual([rows[2]!._id.toString()]);
  expect(near.items[0].approximateDistanceKm).toBe(0);
  expect((await get('city=Bangalore&radiusKm=0.1')).body.pagination.total).toBe(0);
  expect((await get('city=Bangalore&radiusKm=20')).body.pagination.total).toBe(1);
});

it('preserves exclusions, mutual constraints and flexible or missing intent', async () => {
  const { get, rows, viewerId } = await discoveryFixture(13);
  const ids = rows.map(row => row._id);
  await InteractionModel.create([
    { fromUserId: viewerId, toUserId: ids[0], type: 'pass', pairId: 'pass' },
    { fromUserId: viewerId, toUserId: ids[1], type: 'block', pairId: 'out' },
    { fromUserId: ids[2], toUserId: viewerId, type: 'block', pairId: 'in' },
    { fromUserId: ids[12], toUserId: viewerId, type: 'connect', pairId: 'pending' },
  ]);
  await MatchModel.create({ users: [viewerId, ids[3]], pairId: 'existing', initiatedBy: viewerId });
  const changes = [
    { availabilityStatus: 'paused' }, { isDemo: true }, { isActive: false },
    { onboardingCompleted: false }, { 'lifestyle.smoking.self': 'outside_only' },
    { 'lifestyle.smoking.accepted': ['outside_only'] },
    { 'accommodation.intent': 'looking_for_flatmate' },
    { 'accommodation.intent': 'search_together' },
  ];
  await Promise.all(changes.map((change, i) => UserModel.updateOne({ _id: ids[i + 4] }, change)));
  await UserModel.updateOne({ _id: ids[12] }, { $unset: { 'accommodation.intent': 1 } });
  expect(pageIds((await get().expect(200)).body).sort()).toEqual(ids.slice(11).map(String));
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

  it('restricts uploaded photos and blocked profile actions', async () => {
    const a = await registerAgent('photo@example.com');
    const b = await registerAgent('viewer@example.com');
    const profile = makeOnboardingPayload('looking_for_room', 'Owner');
    await a.agent.put('/api/users/me/onboarding').set('x-csrf-token', a.csrf).send(profile).expect(200);
    const upload = await a.agent.post('/api/users/me/photo').set('x-csrf-token', a.csrf)
      .attach('photo', Buffer.from('test'), 'photo.png').expect(200);
    const url = upload.body.photoUrl as string;
    try {
      await request(app).get(url).expect(401);
      await a.agent.get(url).expect(200);
      await b.agent.get(url).expect('Cache-Control', /no-store/).expect(200);
      profile.basic.photoUrl = url;
      await b.agent.put('/api/users/me/onboarding').set('x-csrf-token', b.csrf).send(profile).expect(403);
      await a.agent.post('/api/matches/block').set('x-csrf-token', a.csrf)
        .send({ targetUserId: b.res.body.user.id }).expect(200);
      await b.agent.get(url).expect(403);
      for (const action of ['save-profile', 'recently-viewed']) {
        for (const [viewer, target] of [[a, b], [b, a]] as const) {
          await viewer.agent.post('/api/users/me/' + action).set('x-csrf-token', viewer.csrf)
            .send({ targetUserId: target.res.body.user.id }).expect(403);
        }
      }
    } finally {
      await unlink(path.join('uploads', path.basename(url)));
    }
  });

  it('keeps routines per match and requires reciprocal, revocable sharing', async () => {
    const a = await registerAgent('routine-a@example.com');
    const b = await registerAgent('routine-b@example.com');
    const c = await registerAgent('routine-c@example.com');
    const id = a.res.body.user.id as string;
    const createMatch = async (other: string) => {
      const match = await MatchModel.create({
        pairId: [id, other].sort().join(':'), users: [id, other], initiatedBy: id, status: 'active',
      });
      return `/api/matches/${match._id}/routines`;
    };
    const url = await createMatch(b.res.body.user.id);
    const otherUrl = await createMatch(c.res.body.user.id);
    const put = (actor: typeof a, body: object) =>
      actor.agent.put(url).set('x-csrf-token', actor.csrf).send(body);
    const routine = {
      weekday: { sleep: { start: '23:40', end: '06:20' } },
      weekend: { guestPolicy: 'ask' },
      shared: false,
    };
    await request(app).get(url).expect(401);
    await c.agent.get(url).expect(403);
    await put(c, routine).expect(403);
    await put(a, { ...routine, userId: b.res.body.user.id }).expect(400);
    await put(a, { shared: true, weekday: { work: { start: '25:00' } } }).expect(400);
    await put(a, routine).expect(200);
    await put(b, { shared: true, weekend: { guestPolicy: 'none' } }).expect(200);
    expect((await a.agent.get(url).expect(200)).body).toEqual({ mine: routine, theirs: null });
    expect((await b.agent.get(url).expect(200)).body.theirs).toBeNull();
    const sharedRoutine = { ...routine, shared: true };
    await put(a, sharedRoutine).expect(200);
    expect((await b.agent.get(url).expect(200)).body.theirs).toEqual(sharedRoutine);
    expect((await a.agent.get(otherUrl).expect(200)).body.mine).toEqual({ shared: false });
    await put(a, routine).expect(200);
    expect((await b.agent.get(url).expect(200)).body.theirs).toBeNull();
    await MatchModel.updateOne({ users: b.res.body.user.id }, { status: 'blocked' });
    await b.agent.get(url).expect(403);
    await put(a, sharedRoutine).expect(403);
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

    // A stale active match cannot override a block.
    await MatchModel.updateOne({ _id: matchId }, { status: 'active' });
    await b.agent.get(`/api/messages/${matchId}`).expect(403);
    expect((await a.agent.get('/api/matches').expect(200)).body.matches).toEqual([]);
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
    expect(ideal.body.recommendations).toEqual(shared.recommendSharedNeighbourhoods(
      'Bengaluru',
      { preferredLocalities: ['Koramangala'], workplaceLocality: 'Indiranagar' },
      { preferredLocalities: ['HSR Layout'] },
      5
    ));

    const changed = await UserModel.updateOne(
      { _id: blrB.res.body.user.id },
      { $set: {
        'accommodation.workplaceLocality': 'Koramangala',
        'accommodation.maxPreferredDistanceKm': 1,
      } }
    );
    expect(changed.modifiedCount).toBe(1);
    const again = await blrA.agent.get(`/api/matches/${mRes.body.matchId}/ideal-neighbourhoods`).expect(200);
    expect(again.body).toEqual(ideal.body);
  });

  it('requires a dedicated JWT secret in production', () => {
    const dev = envSchema.parse({});
    for (const JWT_SECRET of [undefined, dev.JWT_SECRET, ' '.repeat(32)]) {
      expect(envSchema.safeParse({ NODE_ENV: 'production', JWT_SECRET }).success).toBe(false);
    }
    expect(envSchema.safeParse({ NODE_ENV: 'production', JWT_SECRET: 'test-only-production-value' }).success).toBe(true);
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

    for (const sub of ['different-sub', 'google-sub-123']) {
      spy.mockResolvedValueOnce({
        getPayload: () => ({ sub, email: 'linked@example.com', email_verified: true }),
      } as never);
      const rejected = await request(app).post('/api/auth/google')
        .send({ credential: 'conflicting-token' }).expect(409);
      expect(rejected.headers['set-cookie']).toBeUndefined();
    }
    expect((await UserModel.findOne({ email: 'linked@example.com' }))?.googleSub).toBe('google-sub-456');

    spy.mockRestore();
  });
});


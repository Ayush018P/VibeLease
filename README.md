# VibeLease

A flatmate discovery and compatibility platform for students and working professionals in urban India (starting with Pune) who want to align on daily habits, financial expectations, and household boundaries before signing an 11-month rental agreement.

## Problem Statement

People frequently sign 11-month Leave & License agreements in cities like Pune without knowing how prospective flatmates handle cleanliness, overnight guests, electricity bill disputes, late-night noise, or early lease departures. VibeLease structures that pre-lease alignment through explainable compatibility scoring, private household scenario assessments, mutual living agreements, and a shared rental exposure calculator.

## Key Features

- **4-Step Onboarding & Profile Editing**: Basic profile (18+ age check, photo upload), Pune accommodation preferences, bidirectional lifestyle preferences (`self` habit vs `accepted` in a flatmate + `Flexible` / `Important` / `Non-negotiable` markers), and 10 private household scenarios.
- **Deterministic Compatibility Engine**: Pure TypeScript scoring across 5 transparent heuristics (Lifestyle 35%, Scenarios 30%, Budget 15%, Location 10%, Move-in & Tenure 10%) with hard constraint filtering and separate completeness tracking.
- **Discovery & Mutual Matching**: Server-side filtered and paginated Pune discovery (with mobile swipe gestures and desktop breakdown cards). One-sided interest never creates a match; canonical `pairId` unique indexes prevent duplicate matches.
- **Compatibility Review & Living Agreement**: Post-match workspace for independent rule check-ins and versioned living agreements (`Draft` → `Proposed` → `Counter-proposed` → `Accepted`) with optimistic concurrency control and print/PDF export.
- **Authenticated Messaging**: Private real-time chat via Socket.IO and MongoDB persistence, restricted to active matches (revoked immediately on unmatch or block).
- **Financial Exposure Calculator**: Calculates uncovered rent and per-flatmate additional burden when an occupant exits mid-lease, capped at remaining agreement duration.
- **Isolated Pune Demo Environment**: Recruiter-ready sandbox (`isDemo: true`) across Baner, Balewadi, Bavdhan, Wakad, Hinjawadi, Kharadi, Viman Nagar, and Kothrud that never mixes with real user accounts.

## Technology Stack

- **Frontend**: React 18, TypeScript (strict), Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Lucide React
- **Backend**: Node.js, Express.js, TypeScript, MongoDB, Mongoose, Zod, bcrypt, HTTP-only JWT cookies, CSRF double-submit protection, Socket.IO, Multer
- **Testing**: Vitest, Supertest, MongoDB Memory Server, React Testing Library

## Architecture

Modular monolith organized as an npm workspace:

- `shared/`: Pure TypeScript domain constants, Zod validation schemas, deterministic compatibility engine (`calculateCompatibility`), and financial exposure calculator (`calculateFinancialExposure`).
- `server/`: Express REST API + Socket.IO server (`auth`, `users`, `discovery`, `matches`, `agreements`, `messages`, `demo`).
- `client/`: React SPA consuming `@vibelease/shared` directly for shared types, validation, and live calculator math.

## Compatibility Algorithm

1. **Hard Constraints**: Excludes incompatible accommodation intents (e.g., two users both looking for an existing room), completely non-overlapping budgets, and any bidirectional violation of a `non_negotiable` lifestyle preference.
2. **Weighted Scoring**: Evaluates lifestyle acceptance in both directions (`A -> B` and `B -> A`), scenario stance alignment, budget overlap ratio, shared Pune localities, and move-in/tenure proximity.
3. **Completeness**: Tracked separately (`0–100%`). Missing answers receive `0` and are never rewarded. Scores are transparent product heuristics and never claim to predict trustworthiness or psychological suitability.

## Database Design

- `users`: Unique normalized `email`, `isDemo`, `onboardingCompleted`, `profileVersion`, embedded `basic`, `accommodation`, `lifestyle`, and `scenarios` documents, with compound discovery index.
- `interactions`: Unique `{ fromUserId, toUserId }` for `connect`, `pass`, and `block`.
- `matches`: Unique canonical `pairId` (`minId:maxId`), `users`, `status`, `ruleResponses`, `unreadBy`.
- `messages`: Indexed by `{ matchId, createdAt: -1 }` for cursor pagination.
- `agreements`: Unique `matchId`, monotonic `version`, `status`, `fields`, and version-scoped `approvals`.
- `reports`: Abuse/misrepresentation reports.

## Setup & Installation

1. Ensure Node.js 20+ and MongoDB 7+ are installed locally.
2. Copy environment defaults:
   ```bash
   cp .env.example .env
   ```
3. Install dependencies from the repository root:
   ```bash
   npm install
   ```
4. Build the shared workspace package:
   ```bash
   npm run build --workspace=shared
   ```

## Environment Variables

See `.env.example`:

- `PORT` (default `4000`)
- `NODE_ENV` (`development` | `test` | `production`)
- `MONGODB_URI` (default `mongodb://127.0.0.1:27017/vibelease`)
- `JWT_SECRET` (32+ char secret in production)
- `CLIENT_ORIGIN` (default `http://localhost:5173`)
- `COOKIE_SECURE` (`false` for local HTTP, `true` behind HTTPS)

## Run Commands

```bash
# Run both server (port 4000) and client (port 5173)
npm run dev

# Type-check all workspaces
npm run typecheck

# Lint all workspaces
npm run lint

# Production build
npm run build
```

## Testing Commands

```bash
# Run all unit, integration, and frontend tests
npm test
```

## Known Limitations

- Uploaded profile photos are stored on local disk (`uploads/`) rather than object storage (S3/R2).
- Demo environment profiles use clean typographic avatars by default when offline.
- Production deployments behind a reverse proxy should set `COOKIE_SECURE=true` and `trust proxy`.

## Code0 Review & AI-Assisted Development Experience

- **AI-Assisted Development**: Used to scaffold the npm workspace, shared compatibility/financial modules, Express/Mongoose endpoints, and React UI flows, followed by local type-checking, linting, integration tests, and browser verification.
- **Independent Code0 Review**: _Pending independent Code0 review. Suggested focus areas: CSRF and Socket.IO cookie auth boundaries, optimistic concurrency on `agreements`, and `pairId` race-condition handling in `matches.service.ts`._


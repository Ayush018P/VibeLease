# VibeLease-Tinder for flatmates, where you match, chat, and find a place together if the vibe feels right.

VibeLease is a flatmate discovery and pre-lease alignment web application built for students and working professionals in urban India. People often sign 11-month rental agreements without knowing how prospective flatmates handle quiet hours, guests, shared expenses, or early lease exits. VibeLease helps two people surface practical differences early, compare daily routines, and agree on informal household expectations before moving in.

- **Live Application**: https://vibelease.vercel.app/auth
- **GitHub Repository**: https://github.com/Ayush018P/VibeLease
- **Demo Mode**: Available directly on the sign-in page via **Explore Isolated Pune Demo** (uses isolated fictional profiles so demo actions never mix with registered accounts).

<p align="center">
  <img src="./assets/home.png" alt="VibeLease landing and sign-in page" width="100%" />
</p>

## Features and Functionality

- **4-Step Onboarding & Profile Prompts**: Collects basic details (18+ age check, optional photo upload, up to 3 living prompts), city and housing intent (`looking_for_flatmate`, `looking_for_room`, `search_together`), 12 bidirectional lifestyle habits (`self` vs `accepted` + `Flexible` / `Important` / `Non-negotiable`), and 10 private household scenarios.
- **Multi-City Discovery & Local Fuzzy Search**: Supports 10 Indian cities (Pune, Bengaluru, Hyderabad, Noida, Mumbai, Gurugram, Chennai, Delhi, Ahmedabad, Surat) with alias resolution (`Bangalore`, `Gurgaon`, `Bombay`) and local `Fuse.js` autocomplete—no paid map or geocoding APIs required.
- **Explainable Compatibility Engine**: Pure TypeScript scoring across Lifestyle (35%), Household Scenarios (30%), Budget Overlap (15%), Location (10%), and Move-in & Tenure (10%), with hard-constraint exclusion (cross-city, incompatible intents, non-overlapping budgets, mutual non-negotiables) and separate completeness tracking.
- **Interactive Maps & Aerial Radius Filtering**: Leaflet + OpenStreetMap neighbourhood maps with result counts, "Search this area", approximate straight-line Haversine distances, and external Google Maps direction links to public neighbourhood centroids.
- **Saved Profiles, Comparison & Explore Rooms**: Bookmark profiles, compare up to 3 saved flatmates side by side, browse available rooms hosted by existing tenants, and manage incoming connection requests.
- **Match Workspace, A Day Together & Messaging**: Mutual matches unlock compatibility review, side-by-side daily routine overlap checks (`A Day Together` with opt-in/revocable sharing), "Find Our Ideal Neighbourhood" recommendations, and private messaging (Socket.IO locally with REST fallback).
- **Versioned Household Agreements**: Draft, propose, counter-propose, and mutually accept informal living terms with optimistic concurrency (`expectedVersion`) and print/PDF export.
- **Rental & Move-In Calculator**: Estimates upfront move-in cash requirements (rent, deposit, brokerage, maintenance, setup) and mid-lease early-departure exposure in INR.
- **Authentication & Privacy**: Email/password (`bcrypt` + HTTP-only JWT cookies + CSRF protection) and optional Google Sign-In (`@react-oauth/google` + `google-auth-library`). Private scenario answers, emails, and workplace localities are stripped from candidate responses.

## Technologies Used

- **Frontend**: React 18, TypeScript (strict), Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Lucide React, Leaflet, React Leaflet, `@react-oauth/google`
- **Backend**: Node.js, Express.js, TypeScript, MongoDB, Mongoose, Zod, `bcrypt`, `jsonwebtoken`, `cookie-parser`, `helmet`, `express-rate-limit`, `multer`, Socket.IO, `google-auth-library`
- **Shared & Geo**: `fuse.js`, pure TypeScript Haversine & compatibility modules
- **Testing & Tooling**: Vitest, Supertest, MongoDB Memory Server, React Testing Library, ESLint, Prettier, npm workspaces

## Application Architecture

The repository is structured as an npm workspace modular monolith:

```mermaid
flowchart TD
    UI["React + TypeScript (client)"] -->|HTTP / Cookies| API["Express API (server)"]
    UI <-->|Real-time chat| WS["Socket.IO (server)"]
    API --> DB[("MongoDB")]
    WS --> DB
    UI --> MAP["Leaflet + OpenStreetMap"]
    UI --> SH["@vibelease/shared"]
    API --> SH
```

| Workspace | Responsibilities |
|---|---|
| `shared/` | Zod validation schemas, 10-city locality dataset, Fuse.js search, Haversine & ideal-neighbourhood math, compatibility engine, routine overlap logic, and financial calculators |
| `server/` | Express REST API (`auth`, `users`, `discovery`, `matches`, `messages`, `agreements`, `notifications`, `demo`), Mongoose schemas/indexes, and Socket.IO server |
| `client/` | React SPA with desktop sidebar shell, mobile bottom navigation, onboarding, discovery, maps, comparison, chat, and calculators |
| `api/` | Vercel serverless entrypoint (`api/index.ts`) wrapping the compiled Express app |

```mermaid
erDiagram
    USER ||--o{ INTERACTION : initiates
    USER }|--o{ MATCH : participates
    MATCH ||--o{ MESSAGE : contains
    MATCH ||--o| AGREEMENT : negotiates
    MATCH ||--o{ MATCH_ROUTINE : scopes
    USER ||--o{ MATCH_ROUTINE : owns
```

## Setup and Installation

**Prerequisites**: Node.js 22.12+, npm 10+, and a running MongoDB instance (local `mongod` or MongoDB Atlas).

1. Clone the repository:
   ```powershell
   git clone https://github.com/Ayush018P/VibeLease.git
   Set-Location VibeLease
   ```
2. Configure environment variables:
   ```powershell
   Copy-Item .env.example .env
   ```
   Key variables in `.env`:
   - `MONGODB_URI`: MongoDB connection string (default `mongodb://127.0.0.1:27017/vibelease`)
   - `JWT_SECRET`: Random 32+ character secret (required in production)
   - `CLIENT_ORIGIN`: Frontend origin (default `http://localhost:5173`)
   - `COOKIE_SECURE`: `false` for local HTTP, `true` behind HTTPS
   - `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID` (in `client/.env`): Optional Google OAuth web client ID
3. Install dependencies and build the shared workspace:
   ```powershell
   npm install
   npm run build --workspace=shared
   ```

## Instructions to Run

Start both the Express API (`http://localhost:4000`) and Vite dev server (`http://localhost:5173`):

```powershell
npm run dev
```

Open http://localhost:5173/auth and either register a new account, sign in with Google (if configured), or click **Explore Isolated Pune Demo**.

### Verification Commands

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

To run the opt-in discovery ranking benchmark (100 / 500 / 1,000 profiles):

```powershell
Push-Location server
try {
    $env:DISCOVERY_BENCH = "1"
    node ../node_modules/vitest/vitest.mjs run tests/api.test.ts -t "discovery benchmark" --reporter=verbose
} finally {
    Remove-Item Env:DISCOVERY_BENCH -ErrorAction SilentlyContinue
    Pop-Location
}
```

## Screenshots

### Authentication & Onboarding

<table>
  <tr>
    <td align="center"><img src="./assets/desktop-01-landing-login.png" alt="Landing & Login" width="100%" /><br /><sub>Landing &amp; Sign In</sub></td>
    <td align="center"><img src="./assets/desktop-02-auth-register.png" alt="Create Account" width="100%" /><br /><sub>Account Registration</sub></td>
    <td align="center"><img src="./assets/google-auth-login.png" alt="Google Sign-In" width="100%" /><br /><sub>Google Sign-In</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="./assets/desktop-03-onboarding-step1.png" alt="Onboarding Step 1" width="100%" /><br /><sub>Step 1: Basic Profile</sub></td>
    <td align="center"><img src="./assets/desktop-03-onboarding-step2.png" alt="Onboarding Step 2" width="100%" /><br /><sub>Step 2: City &amp; Housing</sub></td>
    <td align="center"><img src="./assets/desktop-03-onboarding-step3.png" alt="Onboarding Step 3" width="100%" /><br /><sub>Step 3: Lifestyle &amp; Boundaries</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="./assets/desktop-03-onboarding-step4.png" alt="Onboarding Step 4" width="100%" /><br /><sub>Step 4: Household Scenarios</sub></td>
    <td align="center"><img src="./assets/desktop-11-profile-settings.png" alt="Profile Settings" width="100%" /><br /><sub>Profile &amp; Discovery Controls</sub></td>
    <td></td>
  </tr>
</table>

### Discovery, Maps & Matching

<table>
  <tr>
    <td align="center"><img src="./assets/desktop-04-discovery.png" alt="Discovery" width="100%" /><br /><sub>Flatmate Discovery</sub></td>
    <td align="center"><img src="./assets/desktop-05-discovery-filters-details.png" alt="Discovery Filters" width="100%" /><br /><sub>Locality &amp; Lifestyle Filters</sub></td>
    <td align="center"><img src="./assets/multicity-desktop-split-map.png" alt="Split Map View" width="100%" /><br /><sub>Interactive Leaflet &amp; OpenStreetMap</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="./assets/desktop-06-matches.png" alt="Matches" width="100%" /><br /><sub>Matches &amp; Connections</sub></td>
    <td align="center"><img src="./assets/desktop-07-compatibility-review.png" alt="Compatibility Review" width="100%" /><br /><sub>Compatibility Review</sub></td>
    <td align="center"><img src="./assets/desktop-08-messaging.png" alt="Messaging" width="100%" /><br /><sub>Private Messaging</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="./assets/desktop-09-household-agreements.png" alt="Living Agreement" width="100%" /><br /><sub>Shared Living Agreement</sub></td>
    <td align="center"><img src="./assets/desktop-10-financial-calculator.png" alt="Financial Calculator" width="100%" /><br /><sub>Rental Exposure Calculator</sub></td>
    <td></td>
  </tr>
</table>

### Mobile Views

<table>
  <tr>
    <td align="center"><img src="./assets/mobile-01-landing-login.png" alt="Mobile Landing" width="220" /><br /><sub>Mobile Landing</sub></td>
    <td align="center"><img src="./assets/mobile-02-auth-register.png" alt="Mobile Register" width="220" /><br /><sub>Mobile Register</sub></td>
    <td align="center"><img src="./assets/mobile-03-onboarding-step1.png" alt="Mobile Onboarding" width="220" /><br /><sub>Mobile Onboarding</sub></td>
    <td align="center"><img src="./assets/multicity-mobile-map.png" alt="Mobile Map" width="220" /><br /><sub>Mobile Map View</sub></td>
  </tr>
</table>

## AI Development Experience (Code0)

Code0 was used during the engineering hardening phase for targeted code investigation, surgical refactoring, and writing regression tests. Rather than accepting changes blindly, each task was reviewed against the existing architecture and verified locally in PowerShell (`npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`).

Five specific tasks completed with Code0:

1. **Atomic Agreement Acceptance** ([commit `727e027`](https://github.com/Ayush018P/VibeLease/commit/727e027)): Replaced a non-atomic read-modify-write in `POST /api/agreements/:matchId/accept` with conditional MongoDB `findOneAndUpdate` operations and added concurrent accept/counter-proposal integration tests.
2. **Discovery Ranking & Batch Scanning** ([commit `af8d207`](https://github.com/Ayush018P/VibeLease/commit/af8d207)): Removed a 200-candidate pre-sort cutoff in `discovery.routes.ts` so eligible profiles are scored across the full candidate pool and verified against exhaustive ranking benchmarks (100 / 500 / 1,000 profiles).
3. **Authentication & Privacy Hardening** ([commit `d3a27c0`](https://github.com/Ayush018P/VibeLease/commit/d3a27c0)): Enforced a dedicated `JWT_SECRET` in production, gated uploaded photo access, and added tests covering Google ID token linking, blocked users, and private `workplaceLocality` exclusion.
4. **A Day Together Routine Comparison** ([commit `48971c2`](https://github.com/Ayush018P/VibeLease/commit/48971c2)): Implemented overnight interval splitting at midnight in `shared/src/routines.ts` and scoped per-match routine sharing with reciprocal opt-in and revocation.
5. **Frontend Route Splitting & Lazy Maps** ([commit `95a6a04`](https://github.com/Ayush018P/VibeLease/commit/95a6a04)): Split page routes and deferred Leaflet loading, reducing the largest emitted client JS bundle chunk from `738.16 kB` (`216.45 kB` gzip) to `400.64 kB` (`127.38 kB` gzip).

## Known Limitations

- Local uploaded photos are stored on disk (`server/uploads/`); serverless deployments on Vercel store uploads (< 1 MB) as base64 data URLs in MongoDB and use REST polling instead of WebSockets for chat.
- Map tiles depend on network access to OpenStreetMap; aerial distances do not reflect road routes or traffic.
- Household agreements record informal shared expectations and are not legally enforceable rental contracts.

# VibeLease

Find a flatmate, compare daily routines and agree on household expectations before moving in.

Two people can agree on rent and still disagree about a 10 pm work call. VibeLease helps them find that overlap, discuss a compromise and add it to an informal household agreement.

<p align="center">
  <img src="./assets/home.png" alt="VibeLease Homepage" width="100%">
</p>

## Run locally

Use Node.js 22.12+ with npm and a running local MongoDB instance. Run these commands in PowerShell from a directory where you want the checkout.

```powershell
git clone https://github.com/Ayush018P/VibeLease.git
Set-Location VibeLease
Copy-Item .env.example .env
npm install
npm run build --workspace=shared
npm run dev
```

Open [the sign-in page](http://localhost:5173/auth) and select **Explore Isolated Pune Demo**. The demo uses a separate pool of profiles. You can also register with email and password. Google sign-in is optional.

| Setting | Local configuration |
|---|---|
| Frontend | Vite runs on port 5173 and proxies API, upload and Socket.IO requests to port 4000. |
| Database | Set `MONGODB_URI` in the root `.env`. The default is `mongodb://127.0.0.1:27017/vibelease`. |
| Google sign-in | Set `GOOGLE_CLIENT_ID` in the root `.env` and the same web client ID as `VITE_GOOGLE_CLIENT_ID` in `client/.env.local`. Register the frontend origin and restart the dev servers. |
| Sessions | For production, set a dedicated, randomly generated `JWT_SECRET`, configure `CLIENT_ORIGIN` and enable `COOKIE_SECURE` over HTTPS. Keep secrets out of client variables and Git. |

## Try the matching workflow

1. **Discover** people by city, budget, move-in date and preferred localities. Save profiles and compare them side by side. Map distances are straight-line estimates between locality points.
2. **Connect** from two separate browser sessions using compatible accounts in the same city. Each person must express interest before a match opens.
3. **Compare routines** in the match workspace. Set one person's quiet hours to 22:00–07:00 and the other's work hours to 21:30–23:00. After both opt in, look for the 60-minute overlap. Switch between weekdays and weekends, then revoke sharing and check the other session.
4. **Negotiate** a household rule. Add a suggestion to the draft, edit it and send a proposal. A counter-proposal replaces earlier approvals. Both people must approve the same version.
5. **Check costs** in the calculator. Change the deposit, occupancy or early departure date to see how the individual contribution changes.

The locality catalogue covers Pune, Bengaluru, Hyderabad, Noida, Mumbai, Gurugram, Chennai, Delhi, Ahmedabad and Surat. The Pune demo is a starting point for exploration.

## Architecture

```mermaid
flowchart TD
    UI["React and TypeScript"] -->|HTTP| API["Express API"]
    UI <-->|Live messages| WS["Socket.IO"]
    API --> DB[("MongoDB")]
    WS --> DB
    UI --> MAP["Leaflet map loaded on demand"]
    UI --> SH["Shared schemas and calculations"]
    API --> SH
```

| Workspace | Responsibilities |
|---|---|
| [client](client/src) | React Router, TanStack Query, onboarding, discovery, messaging, routine timelines and agreement drafts |
| [server](server/src) | Express routes, authenticated sessions, match permissions, Socket.IO and Mongoose persistence |
| [shared](shared/src) | Zod schemas, city catalogue, geographic calculations, compatibility scoring, interval comparisons and financial calculations |

### How discovery ranks profiles

The [discovery route](server/src/modules/discovery/discovery.routes.ts) limits the fields fetched from MongoDB and reads candidates in batches of 100. It applies eligibility rules and evaluates preferences in both directions. The [compatibility engine](shared/src/compatibility.ts) uses lifestyle, private scenario responses, budget, location and move-in preferences. A score helps users identify discussion topics. It cannot establish trustworthiness.

Score buckets preserve deterministic ordering by profile ID within ties. Discovery counts eligible profiles and neighbourhoods across the full scan. Deep pages can require another scan, so request time still grows with the candidate pool.

### How a match stores shared decisions

```mermaid
erDiagram
    USER ||--o{ INTERACTION : initiates
    USER }|--o{ MATCH : participates
    MATCH ||--o{ MESSAGE : contains
    MATCH ||--o| AGREEMENT : negotiates
    MATCH ||--o{ MATCH_ROUTINE : scopes
    USER ||--o{ MATCH_ROUTINE : owns
```

This diagram shows the main logical relationships. A match has two participants. Each can save an optional routine for that match. The [routine comparison](shared/src/routines.ts) splits overnight intervals at midnight and checks work or guest visits against the other person's sleep and quiet hours. Missing intervals stay unknown.

## Engineering work with CodeZero

CodeZero assisted with source investigation, implementation and regression tests. The developer ran verification locally in PowerShell when the extension could not start builds or tests.

| Change | Decision and evidence |
|---|---|
| [Agreement acceptance](https://github.com/Ayush018P/VibeLease/commit/727e027) | Combine approval and finalization in one MongoDB update. Exercise duplicate retries, stale versions and concurrent counter-proposals. Notification delivery remains a separate write. |
| [Discovery ranking](https://github.com/Ayush018P/VibeLease/commit/af8d207) | Remove the 200-candidate cutoff and compare the first page against an exhaustive ranking. Verify locality counts and later pages. |
| [Authentication and privacy](https://github.com/Ayush018P/VibeLease/commit/d3a27c0) | Check Google identity conflicts, production JWT configuration, photo access, blocked users and workplace disclosure. |
| [A Day Together](https://github.com/Ayush018P/VibeLease/commit/48971c2) | Compare overnight intervals and require reciprocal, revocable sharing per match. |
| [Frontend loading](https://github.com/Ayush018P/VibeLease/commit/95a6a04) | Split routes and defer Leaflet. The largest emitted JS chunk fell from 738.16 to 400.64 kB, or 216.45 to 127.38 kB gzipped. Browser load time was not measured. |

## Discovery benchmark

The isolated fixture places a strong match beyond the old cutoff in the larger datasets. Each run uses three warm-ups and ten measured requests. Times below are local measurements in milliseconds. With ten samples, P95 is sensitive to individual slow requests.

| Eligible profiles | Reported total before → after | Median before → after | P95 before → after | First page matched reference before → after |
|---:|---:|---:|---:|---|
| 100 | 100 → 100 | 255.29 → 74.87 | 396.38 → 103.84 | Yes → Yes |
| 500 | 200 → 500 | 303.70 → 186.00 | 449.91 → 228.87 | No → Yes |
| 1,000 | 200 → 1,000 | 296.21 → 348.77 | 311.28 → 369.52 | No → Yes |

At 1,000 profiles the corrected route scored five times as many candidates. Median latency rose by 52.56 ms. The earlier result omitted the highest-ranked profile.

## Verification

Run from the repository root after building the shared workspace.

```powershell
npm test
npm run typecheck
npm run lint
npm run build
```

The recorded standard run passed 40 tests across shared logic (23), server integration (15) and client components (2). The three opt-in discovery benchmarks passed in a separate run during the discovery change. The integration suite uses MongoDB Memory Server and may download a MongoDB binary on first use.

To repeat the benchmark against the current implementation, use PowerShell.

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

## Operational limits

- Uploaded photos use local disk. A deployment needs persistent storage for those files.
- Maps require network access. Locality distances do not account for roads or traffic.
- The household agreement records shared expectations. The calculator uses the amounts entered by participants.

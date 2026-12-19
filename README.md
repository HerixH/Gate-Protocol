<p align="center">
  <img src="docs/brand/svg/mark-dark.svg" width="96" height="96" alt="Gate Protocol mark" />
</p>

<h1 align="center">Gate Protocol</h1>

<p align="center">
  Event tickets, registration, and door check-in.<br />
  Guests join with email or a Stellar wallet. Hosts scan a QR code at the gate.
</p>

<p align="center">
  <a href="https://www.gateprotocol.xyz">gateprotocol.xyz</a>
  ·
  <a href="https://gatefy.vercel.app">gatefy.vercel.app</a>
  ·
  <a href="docs/brand/README.md">Logos</a>
</p>

---

## What this is

Gate Protocol is a Next.js website plus an Expo mobile app on the same database.

- Hosts create free or paid events, set capacity, and share a verification code.
- Guests register, receive a ticket, and check in at the door.
- Email-only events can register without a wallet.
- Blockchain events require a Stellar wallet.
- Each email locks to one Stellar wallet. Changing that wallet needs a code sent to the email.
- Paid tickets can settle with USDC on Stellar or Mobile money.

The website and the phone app share Home, Scan, Host, Mine, and Menu.

## Logos

The current mark is in [`docs/brand/`](docs/brand/README.md).

| Dark mark | Light mark | Share image |
| --- | --- | --- |
| <img src="docs/brand/png/mark-512.png" width="96" alt="Dark mark" /> | <img src="docs/brand/svg/mark-light.svg" width="96" alt="Light mark" /> | <img src="docs/brand/png/share-1200x630.png" width="240" alt="Share image" /> |

Use the SVG files for UI and print. Use the PNG and ICO files for stores, favicons, and social cards.

## System map

```mermaid
flowchart LR
  Guest[Guest]
  Host[Host]
  Web[Website<br/>Next.js]
  App[Mobile app<br/>Expo]
  API[Next.js API]
  DB[(Supabase)]
  Mail[Email OTP]
  Wallet[Stellar wallet]
  Pay[Stellar USDC<br/>or Mobile money]
  Mint[Attendance proof]

  Guest --> Web
  Guest --> App
  Host --> Web
  Host --> App
  Web --> API
  App --> API
  API --> DB
  API --> Mail
  Guest --> Wallet
  Wallet --> API
  API --> Pay
  API --> Mint
```

| Layer | Location | Role |
| --- | --- | --- |
| Website | `src/app` | Landing, scan, host, mine, menu |
| Mobile app | `mobile/` | Same flows, native camera and tabs |
| HTTP API | `src/app/api` | Register, verify, profile, host auth, payments |
| Protocol helpers | `src/protocol` | Events, tickets, payments, access, attendance |
| Public API | `src/app/api/v1` | Third-party event and check-in endpoints |
| Database | `supabase/` | Events, registrations, attendance, sessions |
| Contracts | `contracts/` | Optional attendance mint |

Phone builds talk to production. Expo web on a laptop talks to `http://localhost:3000`.

## Product flows

### Guest registration

```mermaid
flowchart TD
  A[Open event] --> B{Event type}
  B -->|Email signup| C[Enter name and email]
  B -->|Wallet signup| D[Connect Stellar wallet]
  D --> E[Enter name and email]
  C --> F{Paid event?}
  E --> F
  F -->|Free| G[Create registration]
  F -->|Paid| H{Payment rail}
  H -->|Stellar USDC| I[Pay treasury and submit tx hash]
  H -->|Mobile money| J[Pay and submit reference]
  I --> G
  J --> G
  G --> K[Ticket and QR on Mine]
```

Rules:

1. Email-only events (`isBlockchain: false`) do not require a wallet.
2. Wallet events require a Stellar address that starts with `G`.
3. If the email is already locked to a wallet, registration must use that wallet.
4. A wallet already locked to another email cannot be reused.

### Email and wallet lock

```mermaid
flowchart TD
  A[Email + wallet] --> B{Wallet owned by another email?}
  B -->|Yes| C[Reject]
  B -->|No| D{Email already locked to this wallet?}
  D -->|Yes or first bind| E[Save profile]
  D -->|Locked to a different wallet| F[Send 6-digit email code]
  F --> G[Verify code]
  G --> H{Lock still valid?}
  H -->|No| I[Keep the code and show the error]
  H -->|Yes| J[Save new wallet and consume the code]
```

The email code stays valid if the wallet change fails. A failed lock does not burn the PIN.

### Host creates an event

```mermaid
flowchart TD
  A[Host opens Host] --> B{Sign in}
  B -->|Email| C[Request OTP]
  C --> D[Verify OTP]
  B -->|Wallet| E[Sign challenge]
  D --> F[Create event]
  E --> F
  F --> G[Choose email or wallet signup]
  G --> H[Set price, rails, capacity, place]
  H --> I[Event goes live]
  I --> J[Share verification code]
```

Hosts manage roster, payments, and door scan from the same Host screen.

### Door check-in

```mermaid
flowchart TD
  A[Guest shows QR or code] --> B[Scan or type code]
  B --> C{Code valid for a live event?}
  C -->|No| D[Reject]
  C -->|Yes| E{Ticket locked to a wallet?}
  E -->|Yes| F{Connected wallet matches?}
  F -->|No| D
  F -->|Yes| G[Write attendance]
  E -->|Email-only ticket| G
  G --> H[Mint attendance proof when configured]
  H --> I[Guest is checked in]
```

Check-in uses the registered wallet. A different connected wallet cannot take that ticket.

### Paid ticket

```mermaid
flowchart LR
  A[Paid event] --> B{Enabled rails}
  B --> C[USDC on Stellar]
  B --> D[Mobile money]
  C --> E[Horizon verifies treasury payment]
  D --> F[Checkout or payment reference]
  E --> G[Registration marked paid]
  F --> G
```

Visible copy says **Mobile money**. The internal checkout rail is still named `stepay` in code and env vars.

## Surfaces

| Surface | Path | Who uses it |
| --- | --- | --- |
| Home | `/` | Nearby events, register, scan overlay |
| Scan | `/?scan=1` on web, Scan tab in the app | Door check-in |
| Host | `/organizer` | Create and manage events |
| Mine | `/mine` | Tickets, wallet lock, chats |
| Menu | `/menu` | About, leaderboard, developer, terms, privacy |
| Admin | `/admin` | Platform review |

On a phone browser, the site uses the same bottom bar as the app: Home, Scan, Host, Mine, Menu.

## Repository layout

```text
src/app/                 Website pages and API routes
src/components/          Wallet, scanner, host, and layout UI
src/lib/                 Sessions, profiles, payments, email, Stellar
src/protocol/            Event, ticket, payment, access, attendance helpers
src/sdk/                 Client helper for the public API
mobile/                  Expo app
supabase/schema.sql      Fresh database
supabase/patches/        Numbered upgrades for an existing database
docs/brand/              Logos and share images
contracts/               Attendance mint contracts
```

## Local setup

Requirements: Node.js 20+, npm, and a Supabase project.

```bash
npm install
npm --prefix mobile install
```

Create `.env.local` in the repo root. Do not commit it.

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SITE_URL=http://localhost:3000

NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=

NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=
NEXT_PUBLIC_STELLAR_NETWORK=testnet
NEXT_PUBLIC_STELLAR_TREASURY=

RESEND_API_KEY=
EMAIL_FROM=

ORGANIZER_SESSION_SECRET=
```

Optional, depending on the rails and mint you turn on:

```env
NEXT_PUBLIC_STELLAR_HORIZON_URL=
NEXT_PUBLIC_STELLAR_USDC_ISSUER=
STEPAY_API_KEY=
STEPAY_WEBHOOK_SECRET=
ATTENDANCE_MINT_CHAIN=soroban
SOROBAN_RPC_URL=
SOROBAN_CONTRACT_ID=
STELLAR_MINTER_SECRET=
```

Start the website:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Start the mobile app in a second terminal:

```bash
npm run mobile
```

Expo web uses the local Next server. A physical phone uses production unless `EXPO_PUBLIC_API_URL` is set.

Restart Next after changing `.env.local` or `next.config.ts`.

## Database

Fresh project: run [`supabase/schema.sql`](supabase/schema.sql).

Existing project: apply [`supabase/patches/`](supabase/patches/README.md) in numeric order.

Current patches run through `15_event_notifications.sql`. Wallet lock needs `13_attendee_profiles.sql`. Event chat needs `14_event_chats.sql`. Notifications need `15_event_notifications.sql`.

## Public API

`GET /api/v1` lists the live third-party surface:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/events` | List events |
| `GET` | `/api/v1/events/:id` | Event detail |
| `GET` | `/api/v1/discover?q=` | Search |
| `GET` | `/api/v1/insights` | Host insights |
| `GET` | `/api/v1/access?eventId=&medium=qr\|nfc` | Access credential |
| `POST` | `/api/v1/registrations` | Register |
| `POST` | `/api/v1/payments/verify` | Verify payment |
| `POST` | `/api/v1/attendance` | Attendance preview |
| `POST` | `/api/v1/verify` | Check-in |

The first-party door scan still completes at `POST /api/verify`.

## Deploy

Production is the `main` branch of this repo, deployed on Vercel.

1. Push `main`.
2. Vercel builds the Next.js app.
3. Confirm [https://www.gateprotocol.xyz](https://www.gateprotocol.xyz) and [https://gatefy.vercel.app](https://gatefy.vercel.app).

The Expo app is a separate client. Store builds need their own release after the API is live.

## Further reading

- [Logo pack](docs/brand/README.md)
- [Database patches](supabase/patches/README.md)
- [Stellar architecture notes](docs/scf-build/ARCHITECTURE.md)
- [Soroban contracts](contracts/soroban/README.md)

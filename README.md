# Gate Protocol

<p align="center">
  <img src="docs/brand/png/banner.png" alt="Gate Protocol" width="720" />
</p>

Gate Protocol is an event ticketing and attendance system. Hosts create events, guests register, and door staff check people in with a QR code or verification code.

The product has two clients on one database:

- Website: [https://www.gateprotocol.xyz](https://www.gateprotocol.xyz)
- Mobile app: Expo client in `mobile/`

Guests can join with email or a Stellar wallet. Paid tickets can settle with USDC on Stellar or Mobile money.

## What the product does

- Hosts create free or paid events, set capacity, and share a verification code.
- Guests register, keep a ticket on Mine, and check in at the door.
- Email-only events can register without a wallet.
- Wallet events require a Stellar address that starts with `G`.
- Each email locks to one Stellar wallet. Changing that wallet needs a 6-digit code sent to the email.
- Check-in uses the wallet on the ticket. A different connected wallet cannot take that ticket.

The website and the phone app share the same five surfaces: Home, Scan, Host, Mine, and Menu.

## How the pieces fit

```mermaid
flowchart LR
  Guest[Guest]
  Host[Host]
  Web[Website]
  App[Mobile app]
  API[Next.js API]
  DB[(Supabase)]
  Mail[Email code]
  Wallet[Stellar wallet]
  Pay[Stellar USDC or Mobile money]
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
| Mobile app | `mobile/` | Same flows, with native camera and tabs |
| HTTP API | `src/app/api` | Register, verify, profile, host auth, payments |
| Protocol helpers | `src/protocol` | Events, tickets, payments, access, attendance |
| Public API | `src/app/api/v1` | Third-party event and check-in endpoints |
| Database | `supabase/` | Events, registrations, attendance, sessions |
| Contracts | `contracts/` | Optional attendance mint |

A phone build talks to production. Expo web on a laptop talks to `http://localhost:3000`.

## Guest registration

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
  H -->|Stellar USDC| I[Pay treasury and submit transaction hash]
  H -->|Mobile money| J[Pay and submit reference]
  I --> G
  J --> G
  G --> K[Ticket appears on Mine]
```

Registration rules:

1. Email-only events do not require a wallet.
2. Wallet events require a connected Stellar wallet.
3. If the email is already locked to a wallet, registration must use that wallet.
4. A wallet already locked to another email cannot be reused.

## Email and wallet lock

```mermaid
flowchart TD
  A[Email and wallet] --> B{Wallet owned by another email?}
  B -->|Yes| C[Reject]
  B -->|No| D{Email already locked to this wallet?}
  D -->|Yes, or first bind| E[Save profile]
  D -->|Locked to a different wallet| F[Send 6-digit email code]
  F --> G[Verify code]
  G --> H{Lock still valid?}
  H -->|No| I[Keep the code and show the error]
  H -->|Yes| J[Save the new wallet and consume the code]
```

The email code stays valid if the wallet change fails. A failed lock does not burn the code.

## Wallet connect

On a computer, Connect Wallet opens the Stellar wallet picker for installed browser wallets.

On a phone browser, Connect Wallet opens a short list of wallets that can connect on that phone:

- WalletConnect, for LOBSTR, Freighter, and other wallet apps
- Albedo
- xBull

Desktop extension wallets are left off the phone list. Those rows only open the wallet website, and the phone cannot finish the connection.

## Host creates an event

```mermaid
flowchart TD
  A[Host opens Host] --> B{Sign in}
  B -->|Email| C[Request code]
  C --> D[Verify code]
  B -->|Wallet| E[Sign challenge]
  D --> F[Create event]
  E --> F
  F --> G[Choose email or wallet signup]
  G --> H[Set price, rails, capacity, and place]
  H --> I[Event goes live]
  I --> J[Share verification code]
```

Hosts manage the roster, payments, and door scan from the same Host screen.

## Door check-in

```mermaid
flowchart TD
  A[Guest shows QR or code] --> B[Scan or type the code]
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

## Paid ticket

```mermaid
flowchart LR
  A[Paid event] --> B{Enabled rails}
  B --> C[USDC on Stellar]
  B --> D[Mobile money]
  C --> E[Horizon verifies the treasury payment]
  D --> F[Checkout or payment reference]
  E --> G[Registration marked paid]
  F --> G
```

The site copy says Mobile money. The internal checkout rail is still named `stepay` in code and environment variables.

## Surfaces

| Surface | Path | Use |
| --- | --- | --- |
| Home | `/` | Nearby events, register, scan overlay |
| Scan | `/?scan=1` on the website, Scan tab in the app | Door check-in |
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
docs/brand/              Logo files and share images
contracts/               Attendance mint contracts
```

## Logos

The official mark is a white gate inside scanner corners, with a cyan presence dot.

<p>
  <img src="docs/brand/png/mark-512.png" alt="Dark mark" width="128" height="128" />
  <img src="docs/brand/png/mark-light-512.png" alt="Light mark" width="128" height="128" />
</p>

<p>
  <img src="docs/brand/png/wordmark-dark.png" alt="Dark wordmark" width="420" />
</p>
<p>
  <img src="docs/brand/png/wordmark-light.png" alt="Light wordmark" width="420" />
</p>

<p>
  <img src="docs/brand/png/share-1200x630.png" alt="Share card" width="640" />
</p>

Full logo files, colors, and usage notes are in [`docs/brand/`](docs/brand/README.md). The website copies are in `public/` and `src/app/`. The app copies are in `mobile/assets/`.

## Local setup

Requirements: Node.js 20 or newer, npm, and a Supabase project.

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

Optional values, depending on the rails and mint you turn on:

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

For a fresh project, run [`supabase/schema.sql`](supabase/schema.sql).

For an existing project, apply [`supabase/patches/`](supabase/patches/README.md) in numeric order.

Current patches run through `15_event_notifications.sql`.

| Need | Patch |
| --- | --- |
| Wallet lock and saved attendee profile | `13_attendee_profiles.sql` |
| Event chat | `14_event_chats.sql` |
| In-app notifications | `15_event_notifications.sql` |

## Public API

`GET /api/v1` lists the live third-party surface.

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

The first-party door scan completes at `POST /api/verify`.

## Deploy

Production is the `main` branch of this repo, deployed on Vercel.

1. Push `main`.
2. Vercel builds the Next.js app.
3. Confirm [https://www.gateprotocol.xyz](https://www.gateprotocol.xyz) and [https://gatefy.vercel.app](https://gatefy.vercel.app).

The Expo app is a separate client. Store builds need their own release after the API is live.

## Further reading

- [Logo files](docs/brand/README.md)
- [Database patches](supabase/patches/README.md)
- [Stellar architecture notes](docs/scf-build/ARCHITECTURE.md)
- [Soroban contracts](contracts/soroban/README.md)

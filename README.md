# SOS Online

Subscription video app. Users sign in with Firebase (phone OTP or Google), subscribe through Razorpay Subscriptions, and watch videos hosted as unlisted YouTube uploads inside an in-app player.

```
server/   Node.js + Express + MongoDB API (Firebase Admin, Razorpay)
web/      Next.js web app (Firebase Auth client, Razorpay Checkout)
```

## How one subscription is kept to one person

| Layer | What it does |
| --- | --- |
| Firebase Authentication | Every API call carries a Firebase ID token. The server verifies it (with revocation check) and takes the user id only from the token, never from the request body. |
| Verified phone number | Subscribing requires a phone number verified by Firebase OTP (`REQUIRE_PHONE`). A phone number can belong to only one account. |
| One active session | `POST /auth/session` starts a session and replaces any other. Every request must send that `X-Session-Id`; the old device gets `SESSION_REPLACED` and is signed out. |
| New-device limit | An account can add at most `MAX_NEW_DEVICES_PER_30_DAYS` new devices in a rolling 30 days, so one login can't be passed around many phones. |
| One-time player link | `GET /videos/:id/access` returns a single-use player URL that expires in 60 seconds. The YouTube id is never in any API response. |
| Player heartbeat | The player checks in every 30 seconds and stops as soon as the account signs in elsewhere or the subscription ends. |
| Embed lock | The player page can only be framed by `WEB_ORIGIN` (`frame-ancestors`) and refuses to open as a normal page. A shield covers the YouTube frame so its title/logo links can't be clicked. |

### Limits to be aware of

- The YouTube id is scrambled in the player page, not encrypted. Someone with browser dev tools can still find it and open the unlisted video on YouTube, where we can't check subscriptions. Paid content that must stay private needs private hosting with signed URLs (see the brief and the earlier review).
- YouTube's developer policies restrict charging users to watch embedded YouTube content. Check this before launch.
- Nothing stops screen recording.

## Setup

The Express server serves both the API (under `/api`) and the static web build (`web/out`), so the whole app is one Node.js process on one domain.

### 1. Firebase (project `sosonline-f76c8`)
1. **Authentication > Sign-in method**: Google is on. Turn on **Phone** too (SMS needs the Blaze plan).
2. **Authentication > Settings > Authorized domains**: add the site's domain.
3. The public web config is in `web/lib/firebaseConfig.js`.
4. **Project settings > Service accounts > Generate new private key**: put the JSON (base64 is easiest) in the server env as `FIREBASE_SERVICE_ACCOUNT_BASE64`.

### 2. Razorpay
1. Put the API keys in the server env.
2. Add a webhook to `https://<domain>/api/webhooks/payment` with a secret, and enable these events:
   `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`,
   `subscription.cancelled`, `subscription.completed`, `subscription.paused`, `subscription.resumed`.

### 3. Deploy on Hostinger (Node.js web app from GitHub)
| Setting | Value |
| --- | --- |
| Framework preset | Other |
| Node version | 22.x |
| Root directory | `./` |
| Build command | `npm run build` |
| Output directory | `web/out` |
| Entry file | `server/start.cjs` |

Environment variables: `MONGODB_URI`, `FIREBASE_SERVICE_ACCOUNT_BASE64`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `CORS_ORIGINS=https://<domain>`, and optionally the anti-sharing settings from `server/.env.example`.

### 4. Run locally
```bash
npm run build && npm start          # site + API on :4000
```
For live reload, run `npm run dev --prefix server` and `npm run dev --prefix web` with `web/.env.local` from `web/.env.example`.

### 5. First admin
Sign in once, then (with the server env set):
```bash
cd server && npm run set-admin -- you@example.com
```
Sign out and back in. The **Admin** tab lets you create plans (creates the Razorpay plan too) and register videos by pasting the unlisted YouTube link.

## API

All paths below are under `/api`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/session` | Start the single active session after Firebase sign-in |
| GET | `/auth/me` | Current user |
| DELETE | `/auth/session` | Sign out |
| GET | `/videos` | List published videos with a `locked` flag |
| GET | `/videos/:id/access` | Check access, return a one-time player URL |
| GET | `/plans` | Active plans |
| POST | `/subscriptions/create` | Create a Razorpay subscription |
| POST | `/subscriptions/verify` | Verify checkout signature and start access |
| GET | `/subscriptions/me` | Subscription details |
| POST | `/subscriptions/cancel` | Cancel at period end |
| POST | `/webhooks/payment` | Razorpay webhook (signature verified) |
| GET/POST/PATCH/DELETE | `/admin/videos` | Manage videos |
| POST/PATCH | `/admin/plans` | Manage plans |
| GET | `/player/:token` | One-time player page (iframe) |
| POST | `/player/heartbeat` | Player check-in |

## Tests
```bash
cd server && npm test
```

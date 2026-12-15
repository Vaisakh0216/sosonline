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

### 1. Firebase
1. Create a Firebase project. In **Authentication > Sign-in method** enable **Phone** and **Google**.
2. In **Authentication > Settings > Authorized domains** add your web app domain.
3. **Project settings > Your apps**: add a Web app and copy its config into `web/.env.local`.
4. **Project settings > Service accounts**: generate a private key and put the JSON (one line, or base64) in `server/.env`.

### 2. Razorpay
1. Get API keys (test mode first) and put them in `server/.env`.
2. Add a webhook to `https://<api>/webhooks/payment` with a secret, and enable these events:
   `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`,
   `subscription.cancelled`, `subscription.completed`, `subscription.paused`, `subscription.resumed`.

### 3. Run locally
```bash
cd server && cp .env.example .env   # fill it in
npm install && npm run dev          # API on :4000

cd ../web && cp .env.example .env.local
npm install && npm run dev          # web on :3000
```

### 4. First admin
Sign in once, then:
```bash
cd server && npm run set-admin -- you@example.com
```
Sign out and back in. The **Admin** tab lets you create plans (creates the Razorpay plan too) and register videos by pasting the unlisted YouTube link.

## API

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

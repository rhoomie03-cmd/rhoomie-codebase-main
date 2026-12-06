# Rhoomie website

The Rhoomie web app: sign up, log in and live **city chatrooms** (Bangalore, Hyderabad, Pune and Delhi NCR; Mumbai and Chennai are ready to switch on).
Built from the Rhoomie Figma file (Design system + Website Functioning pages) and the
"Rhoomie MVP Tech Architecture" plan.

| Part | Tool |
| --- | --- |
| Website | Next.js 16 + Tailwind CSS 4 (design tokens in `src/app/globals.css`) |
| Hosting | Cloudflare Workers via OpenNext (`wrangler.jsonc`, `open-next.config.ts`) |
| Login, database, live chat | Supabase (Mumbai region), schema in `supabase/migrations/` |
| SMS codes | MSG91 through Supabase's Send SMS hook (`supabase/functions/send-sms/`) |
| Analytics | PostHog (optional; off until `NEXT_PUBLIC_POSTHOG_KEY` is set) |

## What's in the MVP

- `/signup`: name, mobile number, password, terms; or **Continue with Google**. (Apple comes later.)
- `/verify`: 6-digit SMS code, resend after 30 s, success screen.
- `/login`: mobile number or email + password, "Keep me logged in", Google.
- `/forgot-password` → SMS code → `/reset-password`.
- `/choose-city`: pick the city you're moving to (only open cities are shown).
- `/rooms/[city]`: live chatroom. Everyone logged in can **read** every open city;
  you can **post** only in the city on your profile. Phone numbers in messages are
  hidden automatically, spam is limited to 5 messages per 10 seconds, and any message can be reported.

## Adding a city later

Cities are rows in the `cities` table. To open Mumbai, run in Supabase → SQL Editor:

```sql
update public.cities set active = true where slug = 'mumbai';
```

No code change or redeploy needed. To add a brand-new city, insert a row with `active = true`.

## Moderation (for admins)

- **See reports:** Supabase → Table Editor → `reports`.
- **Hide a message:** Table Editor → `chat_messages` → set `hidden` to `true`. It disappears for everyone on their next load.

## Running it on your computer

1. Install Node.js 20 or newer.
2. `npm install`
3. Copy `.env.example` to `.env.local` and fill in the two Supabase values
   (Supabase → Project settings → API). **Never commit `.env.local`.**
4. `npm run dev` and open http://localhost:3000

Other commands: `npm run lint`, `npm run typecheck`, `npm run build`,
`npm run preview` (runs the Cloudflare build locally), `npm run deploy`.

## Setting up Supabase (one time)

1. Create a project in the **Mumbai (ap-south-1)** region on the free plan.
2. SQL Editor → paste and run `supabase/migrations/20261206000000_mvp_auth_and_city_rooms.sql`.
3. Authentication → Sign In / Providers → **Phone**: turn on. Until MSG91 is ready, add test
   numbers with fixed codes under "Test phone numbers and OTPs" so you can sign up without real SMS.
4. Authentication → URL Configuration: set Site URL to the live site and add
   `http://localhost:3000/**` and the Cloudflare URL to Redirect URLs.
5. (Optional now) Authentication → Providers → **Google**: paste the Client ID/secret from Google Cloud.

### Turning on real SMS (MSG91)

1. Finish DLT registration and create an OTP template in MSG91 containing `##otp##`.
2. `supabase functions deploy send-sms --no-verify-jwt`
3. `supabase secrets set MSG91_AUTH_KEY=... MSG91_TEMPLATE_ID=... SEND_SMS_HOOK_SECRET=...`
4. Authentication → Hooks → **Send SMS hook** → HTTPS → the function URL; copy the generated secret into step 3.

## Deploying to Cloudflare

Connect this GitHub repo in Cloudflare → Workers & Pages → Create → Import a repository.
Leave the build command empty and set the deploy command to `npm run deploy` (it builds, then deploys).
The Cloudflare project name must be `rhoomie-codebase-main`, matching `name` in `wrangler.jsonc`.
The public Supabase URL and publishable key live in `.env.production` (safe to commit). Never commit secret keys.

## Not in this version yet

Figma landing page sections, profile steps 1–4, Discover/Matches/1:1 chat (phase 2),
block user, delete my account, Cloudflare Turnstile bot check on sign-up
(needed before public launch to stop SMS abuse), GA4 + cookie consent banner.

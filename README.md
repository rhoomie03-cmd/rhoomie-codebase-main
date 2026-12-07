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

## After login: two paths (`/home`)

Logging in now lands on **Home**, which offers two ways to use Rhoomie. The top bar switches between them at any time
(Home · City rooms · Find a roommate · Messages).

1. **City chatrooms** (`/rooms`): unchanged.
2. **Find a roommate** (matches the Figma *Website Functioning* page):
   - `/profile/1–4`: Basics (photo, name, age, I am, work, city, "a room / a roommate for my flat") → Lifestyle
     (Figma's 7 questions) → Budget & area (rent slider ₹5k–₹35k+, neighbourhood chips, move-in date, and "Your place"
     for people offering a room) → Photos & bio (at least 2 photos, bio, things you love) → **Publish profile**.
   - `/profile/live`: "You're live!" with how many people match.
   - `/roommates`: Discover with the filter sidebar (neighbourhood, gender, drinking, lifestyle), Sort (best match,
     newest, lowest rent, nearest), save (heart), Say hi. Only people whose budget overlaps yours are shown.
   - `/roommates/[id]`: profile with **Why you match** bars, Save, Report, Block, and "Her/His place".
   - `/matches`: All / New / Unread / Saved, new-and-recent row; matches expire after 14 days without a message.
   - `/messages/[id]`: private chat with unread badges, "Seen", quick replies, phone numbers hidden.
   - Home shows **Welcome back** stats (new matches, unread messages, new people near you).

Privacy: lifestyle answers and preferences are readable only by their owner; others only see the score and a few
tags, computed inside the database. Blocking hides both people from each other's Discover and closes their chat.

### One-time setup for "Find a roommate"

Supabase → SQL Editor → New query → paste all of `supabase/migrations/20261207120000_roommate_matching.sql` → Run.
Run it after the MVP and admin files. It is safe to run again. It also creates the `profile-photos` storage bucket.

## Admin dashboard (`/admin`)

Only people listed in the `admins` table can use it. The database itself checks this on
every action, so hiding the page is not what keeps others out.

- **Overview:** members, sign-ups today / 7 / 30 days, a sign-ups-per-day chart, and members
  and messages for each city.
- **Reports:** every "Report this message". Remove the message (it disappears for everyone but
  is kept privately as evidence, and can be put back), dismiss the report, or ban the sender.
- **Users:** search by name, phone or email. Ban (stops posting, reporting and logging in;
  optionally removes all their messages) and unban.
- **Cities:** switch each city's chatroom on or off. Nothing is deleted when a city is off.

Logged-in admins also see an "Admin" link in the top bar of the city rooms.

### One-time setup

1. Supabase → SQL Editor → paste and run
   `supabase/migrations/20261206120000_admin_dashboard.sql` (after the MVP file). It is safe to run again.
2. Make yourself an admin. Log in to the site once, then run this in the SQL Editor with your own
   number (country code, no `+` or spaces):

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where phone = '919999900001'
   on conflict do nothing;
   ```

   If you log in with email/Google instead, use `where email = 'you@example.com'`.
   It should say "1 row". Then open `/admin`.
3. To remove an admin: `delete from public.admins where user_id = (select id from auth.users where phone = '91…');`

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
block user, delete my account, an admin action history (who banned whom), Cloudflare Turnstile bot check on sign-up
(needed before public launch to stop SMS abuse), GA4 + cookie consent banner.

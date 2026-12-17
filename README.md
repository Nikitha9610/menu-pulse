# Menu Pulse

Menu Pulse is a responsive restaurant menu builder with an original plate-and-heartbeat logo. It uses Supabase for owner accounts, persistent restaurant menus, dish photos, and customer feedback.

## Connect Supabase

1. Create a Supabase project.
2. In the Supabase SQL Editor, run [`supabase-schema.sql`](./supabase-schema.sql). This creates the tables, row-level security policies, and public `menu-photos` Storage bucket.
3. In Supabase Project Settings → API, copy the Project URL and **publishable key** (or legacy anon key) into [`supabase-config.js`](./supabase-config.js).
4. In Supabase Authentication → URL Configuration, set the Site URL to `https://menu-pulse-l27j.onrender.com` and allow that URL for redirects.
5. Push the updated `supabase-config.js` to GitHub. Render automatically redeploys from `main`.

The browser app requires only a Supabase publishable/anon key. Never put a secret or service-role key in this repository or a browser.

## Run locally

Open the project through a local web server (not `file://`) so the JavaScript modules and authentication redirects work as expected. Google Fonts, Supabase JS, and QRCode.js load from CDNs, so an internet connection is required.

## Behavior and limitations

- Restaurant owners sign up and sign in with Supabase Auth. Hosted Supabase projects may require email confirmation before the first sign-in.
- Each account owns one restaurant menu. Menus and dishes are stored in Postgres; dish photos are uploaded to the public `menu-photos` bucket.
- Guest QR links load the public menu from Supabase. Guests can submit feedback, which is stored in Postgres and shown to the restaurant owner.
- The publishable key is intentionally public. Row-level security in `supabase-schema.sql` limits owner changes and guest access.
- Feedback can be submitted without an account, so public forms can receive spam. Add server-side rate limiting before using this for a large public launch.

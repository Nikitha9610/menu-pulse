# Menu Pulse

Menu Pulse is an animated restaurant menu builder with Supabase Auth for owner sign-in. It does not use a menu database: menu details are encoded in the public QR link so guests can scan and view them without signing in.

## Features

- Owner sign-in, account creation, and password reset with Supabase Auth.
- Two-step builder for restaurant details and up to eight dishes.
- Search matching dish photos and paste public image URLs.
- Generate and download a QR code or copy its public menu link.
- Guest rating and comment form that opens an email addressed to the restaurant.
- Pink, cyan, and lavender animated interface with reduced-motion support.

## Supabase Auth setup

`supabase-config.js` contains the project's public publishable key, which is intended for browser use. Never put a service-role or secret key in this repository. The app calls Supabase Auth only; it does not query Supabase tables.

If email confirmation is enabled in Supabase, new account confirmations and password reset messages use Supabase's configured email provider and may be subject to its email limits. Normal sign-in does not send an email.

## Static menu behavior

- Menu details live in the QR link. Editing a menu requires generating and sharing a new QR code.
- Dish images must use public image URLs. Local uploads are not available without a storage service.
- Feedback opens the guest's email app; Menu Pulse does not store ratings or comments online.

## Run locally

Serve this folder over HTTP rather than opening `index.html` as a `file://` URL. Supabase JS, Google Fonts, and QRCode.js load from CDNs.
